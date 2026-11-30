import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import type { Pool } from "pg";
import { describe, it } from "node:test";
import { createOfficerComplaintsHandler } from "../src/routes/officers";

const authenticatedOfficerId = "17";

const authorizedTestOfficer: express.RequestHandler = (
  request,
  _response,
  next,
) => {
  request.officer = { id: authenticatedOfficerId };
  return next();
};

async function withServer(
  app: express.Express,
  run: (request: (path: string) => Promise<Response>) => Promise<void>,
): Promise<void> {
  const server = createServer(app);

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(0, "127.0.0.1", resolveListen);
  });

  const address = server.address() as AddressInfo;
  const request = (path: string) =>
    fetch(`http://127.0.0.1:${address.port}${path}`);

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

describe("GET /api/officers/complaints", () => {
  it("returns original language and photo URL without private mobile numbers", async () => {
    const createdAt = new Date("2026-11-30T10:00:00.000Z");
    const complaint = {
      public_reference: "GW-COMPLAINT-001",
      category: "Drainage",
      description: "Village drainage work has not started.",
      original_language: "te",
      location_details: "Near the village school",
      photo_url: "https://example.test/complaint.jpg",
      status: "submitted",
      created_at: createdAt,
      project_reference: null,
      project_name: null,
    };
    const calls: Array<{ text: string; values: unknown[] | undefined }> = [];
    const pool = {
      query: async (text: string, values?: unknown[]) => {
        calls.push({ text, values });
        return { rows: [complaint] };
      },
    } as unknown as Pool;
    const app = express();
    app.get(
      "/api/officers/complaints",
      authorizedTestOfficer,
      createOfficerComplaintsHandler(() => pool),
    );

    await withServer(app, async (request) => {
      const response = await request("/api/officers/complaints");
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), [
        {
          ...complaint,
          created_at: createdAt.toISOString(),
        },
      ]);
    });

    assert.deepEqual(calls[0]?.values, [20, 0]);
    assert.match(calls[0]?.text ?? "", /c\.original_language/);
    assert.match(calls[0]?.text ?? "", /c\.photo_url/);
    assert.doesNotMatch(calls[0]?.text ?? "", /citizen_mobile_number/);
  });
});
