import { randomUUID } from "node:crypto";
import { Router } from "express";
import type { RequestHandler } from "express";
import type { PoolClient } from "pg";
import { getPool } from "../db/pool";
import { authenticateOfficer } from "../middleware/authenticateOfficer";

type InspectionSubmission = {
  projectReference: string;
  inspectionDate: string;
  fieldObservations: string;
  discrepancyFound: boolean;
  discrepancyDetails: string | null;
  recommendedCorrectiveAction: string;
  followUpRequired: boolean;
};

type InspectionValidation =
  | { data: InspectionSubmission; errors?: never }
  | { data?: never; errors: Record<string, string> };

type InspectionProject = {
  id: string;
  public_reference: string;
  project_name: string;
  employee_id: string;
};

type CreatedInspection = {
  inspection_reference: string;
  inspection_date: string;
  field_observations: string;
  discrepancy_found: boolean;
  discrepancy_details: string | null;
  recommended_corrective_action: string;
  follow_up_required: boolean;
  created_at: Date;
};

type InspectionListItem = CreatedInspection & {
  project_reference: string;
  project_name: string;
  inspecting_officer_employee_id: string;
};

type InspectionRouterDependencies = {
  authenticateOfficer?: RequestHandler;
  poolProvider?: typeof getPool;
};

const allowedSubmissionFields = new Set([
  "project_reference",
  "inspection_date",
  "field_observations",
  "discrepancy_found",
  "discrepancy_details",
  "recommended_corrective_action",
  "follow_up_required",
]);

export function createInspectionsRouter(
  dependencies: InspectionRouterDependencies = {},
): Router {
  const inspectionsRouter = Router();
  const authenticate = dependencies.authenticateOfficer ?? authenticateOfficer;
  const poolProvider = dependencies.poolProvider ?? getPool;

  inspectionsRouter.post("/", authenticate, async (request, response) => {
    const validation = validateInspectionSubmission(request.body);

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
      client = await poolProvider().connect();
      await client.query("BEGIN");
      transactionStarted = true;

      const projectResult = await client.query<InspectionProject>(
        `SELECT
          p.id,
          p.public_reference,
          p.project_name,
          o.employee_id
        FROM public_works_projects AS p
        JOIN officers AS o ON o.id = $2
        WHERE p.public_reference = $1
          AND EXISTS (
            SELECT 1
            FROM project_villages AS pv
            JOIN villages AS v ON v.id = pv.village_id
            JOIN officer_gram_panchayat_assignments AS assignment
              ON assignment.gram_panchayat_id = v.gram_panchayat_id
            WHERE pv.project_id = p.id
              AND assignment.officer_id = o.id
          )
        FOR SHARE OF p`,
        [validation.data.projectReference, request.officer.id],
      );
      const project = projectResult.rows[0];

      if (!project) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return response.status(404).json({
          error: "Project not found or not assigned to this officer.",
        });
      }

      const inspectionReference = randomUUID();
      const inspectionResult = await client.query<CreatedInspection>(
        `INSERT INTO project_inspections (
          inspection_reference,
          project_id,
          inspecting_officer_id,
          inspection_date,
          field_observations,
          discrepancy_found,
          discrepancy_details,
          recommended_corrective_action,
          follow_up_required
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING
          inspection_reference,
          inspection_date,
          field_observations,
          discrepancy_found,
          discrepancy_details,
          recommended_corrective_action,
          follow_up_required,
          created_at`,
        [
          inspectionReference,
          project.id,
          request.officer.id,
          validation.data.inspectionDate,
          validation.data.fieldObservations,
          validation.data.discrepancyFound,
          validation.data.discrepancyDetails,
          validation.data.recommendedCorrectiveAction,
          validation.data.followUpRequired,
        ],
      );
      const inspection = inspectionResult.rows[0];

      if (!inspection) {
        throw new Error("Inspection insert returned no row.");
      }

      await client.query(
        `INSERT INTO project_activity_events (
          project_reference,
          event_type,
          event_description,
          event_details,
          actor_type,
          officer_id
        ) VALUES ($1, $2, $3, $4, 'officer', $5)`,
        [
          project.public_reference,
          "officer_inspection_recorded",
          "An official officer inspection was recorded for this project.",
          {
            inspection_reference: inspection.inspection_reference,
            discrepancy_found: inspection.discrepancy_found,
            follow_up_required: inspection.follow_up_required,
          },
          request.officer.id,
        ],
      );

      await client.query("COMMIT");
      transactionStarted = false;

      return response.status(201).json({
        ...toInspectionResponse(inspection),
        project: {
          public_reference: project.public_reference,
          project_name: project.project_name,
        },
        inspecting_officer: {
          employee_id: project.employee_id,
        },
      });
    } catch {
      if (client && transactionStarted) {
        try {
          await client.query("ROLLBACK");
          transactionStarted = false;
        } catch {
          discardClient = true;
          console.error("Officer inspection rollback failed.");
        }
      }

      console.error("Officer inspection creation failed.");
      return response.status(503).json({
        error: "Officer inspections are temporarily unavailable.",
      });
    } finally {
      client?.release(discardClient);
    }
  });

  inspectionsRouter.get("/", authenticate, async (request, response) => {
    const validation = validateInspectionListQuery(request.query);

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

    try {
      const result = await poolProvider().query<InspectionListItem>(
        `SELECT
          inspection.inspection_reference,
          project.public_reference AS project_reference,
          project.project_name,
          inspecting_officer.employee_id
            AS inspecting_officer_employee_id,
          inspection.inspection_date,
          inspection.field_observations,
          inspection.discrepancy_found,
          inspection.discrepancy_details,
          inspection.recommended_corrective_action,
          inspection.follow_up_required,
          inspection.created_at
        FROM project_inspections AS inspection
        JOIN public_works_projects AS project
          ON project.id = inspection.project_id
        JOIN officers AS inspecting_officer
          ON inspecting_officer.id = inspection.inspecting_officer_id
        WHERE EXISTS (
          SELECT 1
          FROM project_villages AS pv
          JOIN villages AS v ON v.id = pv.village_id
          JOIN officer_gram_panchayat_assignments AS assignment
            ON assignment.gram_panchayat_id = v.gram_panchayat_id
          WHERE pv.project_id = project.id
            AND assignment.officer_id = $1
        )
          AND ($2::text IS NULL OR project.public_reference = $2)
        ORDER BY
          inspection.inspection_date DESC,
          inspection.created_at DESC,
          inspection.inspection_reference DESC
        LIMIT $3
        OFFSET $4`,
        [
          request.officer.id,
          validation.data.projectReference,
          validation.data.limit,
          validation.data.offset,
        ],
      );

      return response.json(
        result.rows.map((inspection) => ({
          ...toInspectionResponse(inspection),
          project: {
            public_reference: inspection.project_reference,
            project_name: inspection.project_name,
          },
          inspecting_officer: {
            employee_id: inspection.inspecting_officer_employee_id,
          },
        })),
      );
    } catch {
      console.error("Officer inspection listing failed.");
      return response.status(503).json({
        error: "Officer inspections are temporarily unavailable.",
      });
    }
  });

  return inspectionsRouter;
}

export function validateInspectionSubmission(
  input: unknown,
): InspectionValidation {
  if (!isRecord(input)) {
    return { errors: { body: "Must be a JSON object." } };
  }

  const errors: Record<string, string> = {};

  if (Object.keys(input).some((field) => !allowedSubmissionFields.has(field))) {
    errors.body = "Contains unsupported fields.";
  }

  const projectReference = readRequiredText(
    input,
    "project_reference",
    64,
    errors,
  );
  if (projectReference.length < 8) {
    errors.project_reference = "Must contain between 8 and 64 characters.";
  }

  const inspectionDate = readRequiredText(
    input,
    "inspection_date",
    10,
    errors,
  );
  if (!isValidInspectionDate(inspectionDate)) {
    errors.inspection_date =
      "Must be a valid date in YYYY-MM-DD format and not in the future.";
  }

  const fieldObservations = readRequiredText(
    input,
    "field_observations",
    5000,
    errors,
  );
  const recommendedCorrectiveAction = readRequiredText(
    input,
    "recommended_corrective_action",
    2000,
    errors,
  );
  const discrepancyFound = readRequiredBoolean(
    input,
    "discrepancy_found",
    errors,
  );
  const followUpRequired = readRequiredBoolean(
    input,
    "follow_up_required",
    errors,
  );
  const discrepancyDetails = readDiscrepancyDetails(
    input,
    discrepancyFound,
    errors,
  );

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  return {
    data: {
      projectReference,
      inspectionDate,
      fieldObservations,
      discrepancyFound,
      discrepancyDetails,
      recommendedCorrectiveAction,
      followUpRequired,
    },
  };
}

type InspectionListQuery = {
  limit: number;
  offset: number;
  projectReference: string | null;
};

type InspectionListValidation =
  | { data: InspectionListQuery; errors?: never }
  | { data?: never; errors: Record<string, string> };

export function validateInspectionListQuery(
  query: Record<string, unknown>,
): InspectionListValidation {
  const errors: Record<string, string> = {};

  if (
    Object.keys(query).some(
      (key) =>
        key !== "limit" && key !== "offset" && key !== "project_reference",
    )
  ) {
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

  let projectReference: string | null = null;
  if (query.project_reference !== undefined) {
    if (typeof query.project_reference !== "string") {
      errors.project_reference = "Must be a string.";
    } else {
      projectReference = query.project_reference.trim();
      if (projectReference.length < 8 || projectReference.length > 64) {
        errors.project_reference =
          "Must contain between 8 and 64 characters.";
      }
    }
  }

  if (Object.keys(errors).length > 0 || limit === null || offset === null) {
    return { errors };
  }

  return {
    data: {
      limit,
      offset,
      projectReference,
    },
  };
}

function toInspectionResponse(inspection: CreatedInspection) {
  return {
    inspection_reference: inspection.inspection_reference,
    inspection_date: inspection.inspection_date,
    field_observations: inspection.field_observations,
    discrepancy_found: inspection.discrepancy_found,
    discrepancy_details: inspection.discrepancy_details,
    recommended_corrective_action:
      inspection.recommended_corrective_action,
    follow_up_required: inspection.follow_up_required,
    created_at: inspection.created_at,
  };
}

function readRequiredText(
  input: Record<string, unknown>,
  field: string,
  maximumLength: number,
  errors: Record<string, string>,
): string {
  const value = input[field];

  if (typeof value !== "string") {
    errors[field] = "Must be a string.";
    return "";
  }

  const trimmedValue = value.trim();
  if (trimmedValue.length < 1 || trimmedValue.length > maximumLength) {
    errors[field] =
      `Must contain between 1 and ${maximumLength} characters.`;
  }

  return trimmedValue;
}

function readRequiredBoolean(
  input: Record<string, unknown>,
  field: string,
  errors: Record<string, string>,
): boolean {
  if (typeof input[field] !== "boolean") {
    errors[field] = "Must be a boolean.";
    return false;
  }

  return input[field];
}

function readDiscrepancyDetails(
  input: Record<string, unknown>,
  discrepancyFound: boolean,
  errors: Record<string, string>,
): string | null {
  const value = input.discrepancy_details;

  if (!discrepancyFound) {
    if (value !== undefined && value !== null) {
      if (typeof value !== "string" || value.trim().length > 0) {
        errors.discrepancy_details =
          "Must be omitted when no discrepancy is reported.";
      }
    }
    return null;
  }

  if (typeof value !== "string") {
    errors.discrepancy_details =
      "Required when a discrepancy is reported.";
    return null;
  }

  const trimmedValue = value.trim();
  if (trimmedValue.length < 1 || trimmedValue.length > 2000) {
    errors.discrepancy_details =
      "Must contain between 1 and 2000 characters.";
  }

  return trimmedValue;
}

function isValidInspectionDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const year = Number(value.slice(0, 4));
  if (year < 1900) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== value
  ) {
    return false;
  }

  return value <= new Date().toISOString().slice(0, 10);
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default createInspectionsRouter();
