import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import type { PoolClient } from "pg";
import { getJwtConfiguration } from "../auth/config";
import { getPool } from "../db/pool";
import { authenticateOfficer } from "../middleware/authenticateOfficer";

const router = Router();
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many login attempts. Please try again later.",
  },
});
const dummyPasswordHash = bcrypt.hash(randomBytes(32).toString("base64"), 12);

type LoginOfficer = {
  id: string;
  password_hash: string;
  is_active: boolean;
};

type LoginValidationResult =
  | {
      data: { employeeId: string; password: string };
      errors?: never;
    }
  | { data?: never; errors: Record<string, string> };

type ComplaintListItem = {
  public_reference: string;
  category: string;
  description: string;
  original_language: string;
  location_details: string;
  photo_url: string | null;
  status: string;
  created_at: Date;
  project_reference: string | null;
  project_name: string | null;
};

type AssignedOfficerProject = {
  public_reference: string;
  project_name: string;
  village_names: string[];
};

type PaginationValidationResult =
  | {
      data: { limit: number; offset: number };
      errors?: never;
    }
  | { data?: never; errors: Record<string, string> };

const allowedComplaintStatuses = [
  "submitted",
  "under_review",
  "in_progress",
  "resolved",
  "rejected",
] as const;
type AllowedComplaintStatus = (typeof allowedComplaintStatuses)[number];

type StatusUpdateInput = {
  reference: string;
  status: AllowedComplaintStatus;
  updateNote: string;
};

type StatusUpdateValidationResult =
  | { data: StatusUpdateInput; errors?: never }
  | { data?: never; errors: Record<string, string> };

router.post("/login", loginRateLimit, async (request, response) => {
  const validation = validateLoginRequest(request.body);

  if (validation.errors) {
    return response.status(400).json({
      error: "Validation failed",
      details: validation.errors,
    });
  }

  const configuration = getJwtConfiguration();

  if (!configuration) {
    console.error("Officer login configuration is missing or invalid.");
    return response.status(503).json({
      error: "Officer authentication is temporarily unavailable.",
    });
  }

  try {
    const result = await getPool().query<LoginOfficer>(
      `SELECT id, password_hash, is_active
      FROM officers
      WHERE employee_id = $1`,
      [validation.data.employeeId],
    );
    const officer = result.rows[0];
    const passwordHash = officer?.password_hash ?? (await dummyPasswordHash);
    const passwordMatches = await bcrypt.compare(
      validation.data.password,
      passwordHash,
    );

    if (!officer || !officer.is_active || !passwordMatches) {
      return response.status(401).json({
        error: "Invalid employee ID or password.",
      });
    }

    const accessToken = jwt.sign({}, configuration.secret, {
      algorithm: "HS256",
      subject: officer.id,
      expiresIn: configuration.expiresInSeconds,
    });

    return response.json({
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: configuration.expiresInSeconds,
    });
  } catch {
    console.error("Officer login failed.");
    return response.status(503).json({
      error: "Officer authentication is temporarily unavailable.",
    });
  }
});

router.get("/me", authenticateOfficer, (request, response) => {
  if (!request.officer) {
    return response.status(401).json({
      error: "Invalid or expired access token.",
    });
  }

  return response.json({ authenticated: true });
});

router.get(
  "/projects",
  authenticateOfficer,
  createOfficerProjectsHandler(),
);

router.get(
  "/complaints",
  authenticateOfficer,
  createOfficerComplaintsHandler(),
);

export function createOfficerComplaintsHandler(
  poolProvider: typeof getPool = getPool,
): RequestHandler {
  return async (request, response) => {
    if (!request.officer) {
      return response.status(401).json({
        error: "Invalid or expired access token.",
      });
    }

    const validation = validatePagination(request.query);

    if (validation.errors) {
      return response.status(400).json({
        error: "Validation failed",
        details: validation.errors,
      });
    }

    try {
      const result = await poolProvider().query<ComplaintListItem>(
        `SELECT
          c.public_reference,
          c.category,
          c.description,
          c.original_language,
          c.location_details,
          c.photo_url,
          c.status,
          c.created_at,
          p.public_reference AS project_reference,
          p.project_name
        FROM complaints AS c
        LEFT JOIN public_works_projects AS p
          ON p.id = c.project_id
        ORDER BY c.created_at DESC, c.id DESC
        LIMIT $1
        OFFSET $2`,
        [validation.data.limit, validation.data.offset],
      );

      return response.json(result.rows);
    } catch {
      console.error("Officer complaint listing failed.");
      return response.status(503).json({
        error: "Officer complaints are temporarily unavailable.",
      });
    }
  };
}

export function createOfficerProjectsHandler(
  poolProvider: typeof getPool = getPool,
): RequestHandler {
  return async (request, response) => {
    if (!request.officer) {
      return response.status(401).json({
        error: "Invalid or expired access token.",
      });
    }

    try {
      const result = await poolProvider().query<AssignedOfficerProject>(
        `SELECT
          p.public_reference,
          p.project_name,
          ARRAY_AGG(DISTINCT v.name ORDER BY v.name) AS village_names
        FROM public_works_projects AS p
        JOIN project_villages AS pv ON pv.project_id = p.id
        JOIN villages AS v ON v.id = pv.village_id
        JOIN officer_gram_panchayat_assignments AS assignment
          ON assignment.gram_panchayat_id = v.gram_panchayat_id
        WHERE assignment.officer_id = $1
        GROUP BY p.id, p.public_reference, p.project_name
        ORDER BY p.project_name, p.public_reference`,
        [request.officer.id],
      );

      return response.json(result.rows);
    } catch {
      console.error("Officer project listing failed.");
      return response.status(503).json({
        error: "Officer projects are temporarily unavailable.",
      });
    }
  };
}

router.patch(
  "/complaints/:reference/status",
  authenticateOfficer,
  async (request, response) => {
    const validation = validateStatusUpdate(
      request.params.reference,
      request.body,
    );

    if (validation.errors) {
      return response.status(400).json({
        error: "Validation failed",
        details: validation.errors,
      });
    }

    if (!request.officer) {
      return response.status(401).json({
        error: "Invalid or expired access token.",
      });
    }

    let client: PoolClient | undefined;
    let transactionStarted = false;
    let discardClient = false;

    try {
      client = await getPool().connect();
      await client.query("BEGIN");
      transactionStarted = true;

      const currentResult = await client.query<{ status: string }>(
        "SELECT status FROM complaints WHERE public_reference = $1 FOR UPDATE",
        [validation.data.reference],
      );
      const currentComplaint = currentResult.rows[0];

      if (!currentComplaint) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return response.status(404).json({
          error: "Complaint not found.",
        });
      }

      const updatedResult = await client.query<{
        public_reference: string;
        status: string;
      }>(
        `UPDATE complaints
        SET status = $1
        WHERE public_reference = $2
        RETURNING public_reference, status`,
        [validation.data.status, validation.data.reference],
      );
      const updatedComplaint = updatedResult.rows[0];

      if (!updatedComplaint) {
        throw new Error("Complaint status update returned no row.");
      }

      await client.query(
        `INSERT INTO complaint_status_history (
          complaint_reference,
          previous_status,
          new_status,
          update_note,
          officer_id
        ) VALUES ($1, $2, $3, $4, $5)`,
        [
          updatedComplaint.public_reference,
          currentComplaint.status,
          updatedComplaint.status,
          validation.data.updateNote,
          request.officer.id,
        ],
      );

      await client.query("COMMIT");
      transactionStarted = false;

      return response.json({
        public_reference: updatedComplaint.public_reference,
        status: updatedComplaint.status,
      });
    } catch {
      if (client && transactionStarted) {
        try {
          await client.query("ROLLBACK");
          transactionStarted = false;
        } catch {
          discardClient = true;
          console.error("Officer status update rollback failed.");
        }
      }

      console.error("Officer complaint status update failed.");
      return response.status(503).json({
        error: "Complaint status update is temporarily unavailable.",
      });
    } finally {
      client?.release(discardClient);
    }
  },
);

function validateLoginRequest(input: unknown): LoginValidationResult {
  if (!isRecord(input)) {
    return { errors: { body: "Must be a JSON object." } };
  }

  const errors: Record<string, string> = {};

  if (
    Object.keys(input).some(
      (field) => field !== "employee_id" && field !== "password",
    )
  ) {
    errors.body = "Contains unsupported fields.";
  }

  const employeeId = readText(input.employee_id);
  if (!employeeId || employeeId.length > 64) {
    errors.employee_id = "Must contain between 1 and 64 characters.";
  }

  const password = input.password;
  if (typeof password !== "string" || password.length === 0) {
    errors.password = "Must be a non-empty string.";
  } else if (Buffer.byteLength(password, "utf8") > 72) {
    errors.password = "Must not exceed 72 UTF-8 bytes.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  if (typeof password !== "string") {
    return { errors: { password: "Must be a non-empty string." } };
  }

  return {
    data: {
      employeeId,
      password,
    },
  };
}

function validatePagination(
  query: Record<string, unknown>,
): PaginationValidationResult {
  const errors: Record<string, string> = {};

  if (Object.keys(query).some((key) => key !== "limit" && key !== "offset")) {
    errors.query = "Contains unsupported parameters.";
  }

  const limit = parseIntegerQuery(query.limit, 20, 1, 50);
  if (limit === null) {
    errors.limit = "Must be an integer between 1 and 50.";
  }

  const offset = parseIntegerQuery(query.offset, 0, 0);
  if (offset === null) {
    errors.offset = "Must be a non-negative safe integer.";
  }

  if (Object.keys(errors).length > 0 || limit === null || offset === null) {
    return { errors };
  }

  return {
    data: {
      limit,
      offset,
    },
  };
}

function validateStatusUpdate(
  reference: unknown,
  body: unknown,
): StatusUpdateValidationResult {
  const errors: Record<string, string> = {};
  const trimmedReference =
    typeof reference === "string" ? reference.trim() : "";

  if (trimmedReference.length < 8 || trimmedReference.length > 64) {
    errors.reference = "Must contain between 8 and 64 characters.";
  }

  if (!isRecord(body)) {
    return { errors: { ...errors, body: "Must be a JSON object." } };
  }

  if (
    Object.keys(body).some(
      (field) => field !== "status" && field !== "update_note",
    )
  ) {
    errors.body = "Contains unsupported fields.";
  }

  const rawStatus =
    typeof body.status === "string" ? body.status.trim() : "";
  const status = isAllowedComplaintStatus(rawStatus) ? rawStatus : undefined;

  if (!status) {
    errors.status =
      "Must be submitted, under_review, in_progress, resolved, or rejected.";
  }

  let updateNote = "Status updated by officer.";
  if (body.update_note !== undefined) {
    if (typeof body.update_note !== "string") {
      errors.update_note = "Must be a string.";
    } else {
      updateNote = body.update_note.trim();
      if (updateNote.length < 1 || updateNote.length > 2000) {
        errors.update_note = "Must contain between 1 and 2000 characters.";
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  if (!status) {
    return {
      errors: {
        status:
          "Must be submitted, under_review, in_progress, resolved, or rejected.",
      },
    };
  }

  return {
    data: {
      reference: trimmedReference,
      status,
      updateNote,
    },
  };
}

function isAllowedComplaintStatus(
  status: string,
): status is AllowedComplaintStatus {
  return allowedComplaintStatuses.some((allowedStatus) => allowedStatus === status);
}

function parseIntegerQuery(
  value: unknown,
  defaultValue: number,
  minimum: number,
  maximum?: number,
): number | null {
  if (value === undefined) {
    return defaultValue;
  }

  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    return null;
  }

  const parsedValue = Number(value);
  if (
    !Number.isSafeInteger(parsedValue) ||
    parsedValue < minimum ||
    (maximum !== undefined && parsedValue > maximum)
  ) {
    return null;
  }

  return parsedValue;
}

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default router;
