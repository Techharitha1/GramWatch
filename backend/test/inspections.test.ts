import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { AddressInfo } from "node:net";
import type { RequestHandler } from "express";
import express from "express";
import type { Pool } from "pg";
import { describe, it } from "node:test";
import { authenticateOfficer } from "../src/middleware/authenticateOfficer";
import { createInspectionsRouter } from "../src/routes/inspections";

const employeeId = "11";
const projectReference = "GW-PROJ-001";
const inspectionDate = new Date().toISOString().slice(0, 10);
const expectedInspectionReference =
  "4e2e2670-99a7-42c4-ae57-8ced714821e0";

type MockQuery = {
  text: string;
  values: unknown[] | undefined;
};

type MockPoolOptions = {
  projectAuthorized?: boolean;
  failActivityInsert?: boolean;
  listedInspections?: Array<Record<string, unknown>>;
};

function createMockPool(options: MockPoolOptions = {}) {
  const calls: MockQuery[] = [];

  const query = async (text: string, values?: unknown[]) => {
    calls.push({ text, values });

    if (text.includes("FROM public_works_projects AS p")) {
      return {
        rows: options.projectAuthorized === false
          ? []
          : [
              {
                id: "42",
                public_reference: projectReference,
                project_name: "Village road resurfacing",
                employee_id: "OFFICER-11",
              },
            ],
      };
    }

    if (text.includes("INSERT INTO project_inspections")) {
      return {
        rows: [
          {
            inspection_reference: values?.[0],
            inspection_date: values?.[3],
            field_observations: values?.[4],
            discrepancy_found: values?.[5],
            discrepancy_details: values?.[6],
            recommended_corrective_action: values?.[7],
            follow_up_required: values?.[8],
            created_at: new Date("2026-01-02T03:04:05.000Z"),
          },
        ],
      };
    }

    if (text.includes("INSERT INTO project_activity_events")) {
      if (options.failActivityInsert) {
        throw new Error("Injected activity-event insert failure.");
      }
      return { rows: [] };
    }

    if (text.includes("FROM project_inspections AS inspection")) {
      return { rows: options.listedInspections ?? [] };
    }

    return { rows: [] };
  };

  const client = {
    query,
    release: (_discard?: boolean) => undefined,
  };
  const pool = {
    connect: async () => client,
    query,
  } as unknown as Pool;

  return { pool, calls };
}

const authorizedTestOfficer: RequestHandler = (request, response, next) => {
  if (request.get("authorization") !== "Bearer test-officer-token") {
    return response.status(401).json({
      error: "Invalid or expired access token.",
    });
  }

  request.officer = { id: employeeId };
  return next();
};

function validInspection(): Record<string, unknown> {
  return {
    project_reference: projectReference,
    inspection_date: inspectionDate,
    field_observations: "Road surface work observed at the project site.",
    discrepancy_found: true,
    discrepancy_details: "A section of the road remains unfinished.",
    recommended_corrective_action: "Complete the unfinished road section.",
    follow_up_required: true,
  };
}

async function withInspectionServer(
  options: {
    pool: Pool;
    authenticate?: RequestHandler;
  },
  run: (request: (path: string, init?: RequestInit) => Promise<Response>) => Promise<void>,
): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(
    "/api/officers/inspections",
    createInspectionsRouter({
      poolProvider: () => options.pool,
      authenticateOfficer: options.authenticate,
    }),
  );
  const server = createServer(app);

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(0, "127.0.0.1", resolveListen);
  });

  const address = server.address() as AddressInfo;
  const request = (path: string, init?: RequestInit) =>
    fetch(`http://127.0.0.1:${address.port}/api/officers/inspections${path}`, init);

  try {
    await run(request);
  } finally {
    await new Promise<void>((resolveClose, rejectClose) => {
      server.close((error) => {
        if (error) {
          rejectClose(error);
          return;
        }
        resolveClose();
      });
    });
  }
}

function officerHeaders(): HeadersInit {
  return {
    authorization: "Bearer test-officer-token",
    "content-type": "application/json",
  };
}

describe("officer inspections API", () => {
  it("rejects unauthenticated access through the existing officer middleware", async () => {
    const previousSecret = process.env.JWT_SECRET;
    const previousExpiresIn = process.env.JWT_EXPIRES_IN;
    process.env.JWT_SECRET = "test-only-officer-token-secret-value-32";
    process.env.JWT_EXPIRES_IN = "15m";
    const mock = createMockPool();

    try {
      await withInspectionServer(
        {
          pool: mock.pool,
          authenticate: authenticateOfficer,
        },
        async (request) => {
          const response = await request("/", { method: "GET" });
          assert.equal(response.status, 401);
          assert.deepEqual(await response.json(), {
            error: "Invalid or expired access token.",
          });
        },
      );
      assert.equal(mock.calls.length, 0);
    } finally {
      restoreEnvironmentVariable("JWT_SECRET", previousSecret);
      restoreEnvironmentVariable("JWT_EXPIRES_IN", previousExpiresIn);
    }
  });

  it("creates an authorized inspection with the authenticated officer and activity event", async () => {
    const mock = createMockPool();
    let createdInspectionReference = "";

    await withInspectionServer(
      { pool: mock.pool, authenticate: authorizedTestOfficer },
      async (request) => {
        const response = await request("/", {
          method: "POST",
          headers: officerHeaders(),
          body: JSON.stringify(validInspection()),
        });

        assert.equal(response.status, 201);
        const body = await response.json();
        createdInspectionReference = body.inspection_reference;
        assert.match(
          createdInspectionReference,
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
        );
        assert.deepEqual(body.project, {
          public_reference: projectReference,
          project_name: "Village road resurfacing",
        });
        assert.deepEqual(body.inspecting_officer, {
          employee_id: "OFFICER-11",
        });
        assert.equal("project_id" in body, false);
        assert.equal("inspecting_officer_id" in body, false);
      },
    );

    const projectLookup = mock.calls.find((call) =>
      call.text.includes("FROM public_works_projects AS p"),
    );
    assert.deepEqual(projectLookup?.values, [projectReference, employeeId]);
    const inspectionInsert = mock.calls.find((call) =>
      call.text.includes("INSERT INTO project_inspections"),
    );
    assert.equal(inspectionInsert?.values?.[2], employeeId);
    const activityInsert = mock.calls.find((call) =>
      call.text.includes("INSERT INTO project_activity_events"),
    );
    assert.equal(activityInsert?.values?.[1], "officer_inspection_recorded");
    assert.equal(activityInsert?.values?.[4], employeeId);
    assert.equal(
      (activityInsert?.values?.[3] as Record<string, unknown>)
        .inspection_reference,
      createdInspectionReference,
    );
    assert.match(activityInsert?.text ?? "", /'officer'/);
  });

  it("rejects projects outside the officer's Gram Panchayat assignments", async () => {
    const mock = createMockPool({ projectAuthorized: false });

    await withInspectionServer(
      { pool: mock.pool, authenticate: authorizedTestOfficer },
      async (request) => {
        const response = await request("/", {
          method: "POST",
          headers: officerHeaders(),
          body: JSON.stringify(validInspection()),
        });

        assert.equal(response.status, 404);
        assert.deepEqual(await response.json(), {
          error: "Project not found or not assigned to this officer.",
        });
      },
    );

    assert.equal(
      mock.calls.some((call) => call.text.includes("INSERT INTO project_inspections")),
      false,
    );
    assert.equal(
      mock.calls.some((call) => call.text.includes("INSERT INTO project_activity_events")),
      false,
    );
  });

  it("rejects submissions missing required fields", async () => {
    const mock = createMockPool();
    const submission = validInspection();
    delete submission.field_observations;

    await withInspectionServer(
      { pool: mock.pool, authenticate: authorizedTestOfficer },
      async (request) => {
        const response = await request("/", {
          method: "POST",
          headers: officerHeaders(),
          body: JSON.stringify(submission),
        });

        assert.equal(response.status, 400);
        const body = await response.json();
        assert.equal(body.error, "Validation failed");
        assert.ok(body.details.field_observations);
      },
    );

    assert.equal(mock.calls.length, 0);
  });

  it("requires discrepancy details when a discrepancy is reported", async () => {
    const mock = createMockPool();
    const submission = validInspection();
    delete submission.discrepancy_details;

    await withInspectionServer(
      { pool: mock.pool, authenticate: authorizedTestOfficer },
      async (request) => {
        const response = await request("/", {
          method: "POST",
          headers: officerHeaders(),
          body: JSON.stringify(submission),
        });

        assert.equal(response.status, 400);
        const body = await response.json();
        assert.equal(
          body.details.discrepancy_details,
          "Required when a discrepancy is reported.",
        );
      },
    );

    assert.equal(mock.calls.length, 0);
  });

  it("rejects invalid and future inspection dates", async () => {
    const mock = createMockPool();
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const futureDate = tomorrow.toISOString().slice(0, 10);

    await withInspectionServer(
      { pool: mock.pool, authenticate: authorizedTestOfficer },
      async (request) => {
        for (const date of ["2026-02-30", futureDate]) {
          const submission = {
            ...validInspection(),
            inspection_date: date,
          };
          const response = await request("/", {
            method: "POST",
            headers: officerHeaders(),
            body: JSON.stringify(submission),
          });
          assert.equal(response.status, 400);
          const body = await response.json();
          assert.ok(body.details.inspection_date);
        }
      },
    );

    assert.equal(mock.calls.length, 0);
  });

  it("retrieves authorized inspection details without exposing internal IDs", async () => {
    const mock = createMockPool({
      listedInspections: [
        {
          inspection_reference: expectedInspectionReference,
          project_reference: projectReference,
          project_name: "Village road resurfacing",
          inspecting_officer_employee_id: "OFFICER-11",
          inspection_date: inspectionDate,
          field_observations: "Road surface work observed at the project site.",
          discrepancy_found: true,
          discrepancy_details: "A section of the road remains unfinished.",
          recommended_corrective_action: "Complete the unfinished road section.",
          follow_up_required: true,
          created_at: "2026-01-02T03:04:05.000Z",
        },
      ],
    });

    await withInspectionServer(
      { pool: mock.pool, authenticate: authorizedTestOfficer },
      async (request) => {
        const response = await request("/", {
          headers: officerHeaders(),
        });

        assert.equal(response.status, 200);
        const [inspection] = await response.json();
        assert.deepEqual(inspection.project, {
          public_reference: projectReference,
          project_name: "Village road resurfacing",
        });
        assert.deepEqual(inspection.inspecting_officer, {
          employee_id: "OFFICER-11",
        });
        assert.equal(inspection.inspection_reference, expectedInspectionReference);
        assert.equal("id" in inspection, false);
        assert.equal("project_id" in inspection, false);
        assert.equal("inspecting_officer_id" in inspection, false);
      },
    );
  });

  it("applies project-reference filtering and pagination in SQL", async () => {
    const mock = createMockPool();

    await withInspectionServer(
      { pool: mock.pool, authenticate: authorizedTestOfficer },
      async (request) => {
        const response = await request(
          `/?project_reference=${projectReference}&limit=7&offset=14`,
          { headers: officerHeaders() },
        );

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), []);
      },
    );

    const listQuery = mock.calls.find((call) =>
      call.text.includes("FROM project_inspections AS inspection"),
    );
    assert.deepEqual(listQuery?.values, [
      employeeId,
      projectReference,
      7,
      14,
    ]);
  });

  it("keeps inspection records immutable through the API and database trigger", async () => {
    const mock = createMockPool();

    await withInspectionServer(
      { pool: mock.pool, authenticate: authorizedTestOfficer },
      async (request) => {
        for (const method of ["PUT", "DELETE"]) {
          const response = await request("/", {
            method,
            headers: officerHeaders(),
          });
          assert.equal(response.status, 404);
        }
      },
    );

    const migration = await readFile(
      resolve(process.cwd(), "migrations", "007_project_inspections.sql"),
      "utf8",
    );
    assert.match(migration, /BEFORE UPDATE OR DELETE/);
    assert.match(migration, /project_inspections_immutable/);
  });

  it("rolls back the inspection if the activity event cannot be created", async () => {
    const mock = createMockPool({ failActivityInsert: true });

    await withInspectionServer(
      { pool: mock.pool, authenticate: authorizedTestOfficer },
      async (request) => {
        const response = await request("/", {
          method: "POST",
          headers: officerHeaders(),
          body: JSON.stringify(validInspection()),
        });

        assert.equal(response.status, 503);
        assert.deepEqual(await response.json(), {
          error: "Officer inspections are temporarily unavailable.",
        });
      },
    );

    assert.equal(
      mock.calls.some((call) => call.text === "ROLLBACK"),
      true,
    );
    assert.equal(
      mock.calls.some((call) => call.text === "COMMIT"),
      false,
    );
  });
});

function restoreEnvironmentVariable(
  name: string,
  previousValue: string | undefined,
): void {
  if (previousValue === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = previousValue;
  }
}
