import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import type { RequestHandler } from "express";
import type { Pool } from "pg";
import { describe, it } from "node:test";
import officersRouter, {
  createOfficerProjectsHandler,
} from "../src/routes/officers";

const authenticatedOfficerId = "17";

type ProjectOption = {
  public_reference: string;
  project_name: string;
  village_names: string[];
};

function createMockPool(rows: ProjectOption[]) {
  const calls: Array<{ text: string; values: unknown[] | undefined }> = [];
  const pool = {
    query: async (text: string, values?: unknown[]) => {
      calls.push({ text, values });
      return { rows };
    },
  } as unknown as Pool;

  return { pool, calls };
}

const authorizedTestOfficer: RequestHandler = (request, _response, next) => {
  request.officer = { id: authenticatedOfficerId };
  return next();
};

async function withServer(
  app: express.Express,
  run: (request: (path: string, init?: RequestInit) => Promise<Response>) => Promise<void>,
): Promise<void> {
  const server = createServer(app);

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(0, "127.0.0.1", resolveListen);
  });

  const address = server.address() as AddressInfo;
  const request = (path: string, init?: RequestInit) =>
    fetch(`http://127.0.0.1:${address.port}${path}`, init);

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

function appWithInjectedProjectHandler(pool: Pool): express.Express {
  const app = express();
  app.get(
    "/api/officers/projects",
    authorizedTestOfficer,
    createOfficerProjectsHandler(() => pool),
  );
  return app;
}

describe("GET /api/officers/projects", () => {
  it("rejects unauthenticated access using the existing officer router", async () => {
    const previousSecret = process.env.JWT_SECRET;
    const previousExpiresIn = process.env.JWT_EXPIRES_IN;
    process.env.JWT_SECRET = "test-only-officer-token-secret-value-32";
    process.env.JWT_EXPIRES_IN = "15m";
    const app = express();
    app.use("/api/officers", officersRouter);

    try {
      await withServer(app, async (request) => {
        const response = await request("/api/officers/projects");
        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), {
          error: "Invalid or expired access token.",
        });
      });
    } finally {
      restoreEnvironmentVariable("JWT_SECRET", previousSecret);
      restoreEnvironmentVariable("JWT_EXPIRES_IN", previousExpiresIn);
    }
  });

  it("returns projects associated with the authenticated officer's assignments", async () => {
    const assignedProjects = [
      {
        public_reference: "GW-PROJ-001",
        project_name: "Village road resurfacing",
        village_names: ["Lakshmi Nagar", "Rampur"],
      },
    ];
    const mock = createMockPool(assignedProjects);
    const app = appWithInjectedProjectHandler(mock.pool);

    await withServer(app, async (request) => {
      const response = await request("/api/officers/projects");
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), assignedProjects);
    });

    assert.deepEqual(mock.calls[0]?.values, [authenticatedOfficerId]);
    assert.match(mock.calls[0]?.text ?? "", /project_villages/);
    assert.match(mock.calls[0]?.text ?? "", /JOIN villages/);
    assert.match(
      mock.calls[0]?.text ?? "",
      /officer_gram_panchayat_assignments/,
    );
    assert.match(mock.calls[0]?.text ?? "", /WHERE assignment\.officer_id = \$1/);
  });

  it("excludes projects outside the authenticated officer's assignments", async () => {
    const mock = createMockPool([]);
    const app = appWithInjectedProjectHandler(mock.pool);

    await withServer(app, async (request) => {
      const response = await request("/api/officers/projects");
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), []);
    });

    assert.deepEqual(mock.calls[0]?.values, [authenticatedOfficerId]);
    assert.match(mock.calls[0]?.text ?? "", /WHERE assignment\.officer_id = \$1/);
  });

  it("returns one project with its villages when it spans multiple assigned villages", async () => {
    const project = {
      public_reference: "GW-PROJ-002",
      project_name: "Community water line",
      village_names: ["East Hamlet", "West Hamlet"],
    };
    const mock = createMockPool([project]);
    const app = appWithInjectedProjectHandler(mock.pool);

    await withServer(app, async (request) => {
      const response = await request("/api/officers/projects");
      const result = await response.json();
      assert.equal(result.length, 1);
      assert.deepEqual(result[0], project);
    });

    assert.match(
      mock.calls[0]?.text ?? "",
      /ARRAY_AGG\(DISTINCT v\.name ORDER BY v\.name\)/,
    );
    assert.match(mock.calls[0]?.text ?? "", /GROUP BY p\.id/);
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
