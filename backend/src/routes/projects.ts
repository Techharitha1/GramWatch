import { Router } from "express";
import { getPool } from "../db/pool";

const projectStatuses = [
  "planned",
  "in_progress",
  "completed",
  "on_hold",
  "cancelled",
] as const;
type ProjectStatus = (typeof projectStatuses)[number];

type ProjectListQuery = {
  limit: number;
  offset: number;
  q: string | null;
  category: string | null;
  status: ProjectStatus | null;
};

type ProjectListValidation =
  | { data: ProjectListQuery; errors?: never }
  | { data?: never; errors: Record<string, string> };

type ProjectSummary = {
  public_reference: string;
  project_name: string;
  category: string;
  location_details: string;
  start_date: string;
  expected_completion_date: string;
  status: ProjectStatus;
  is_demo: boolean;
  created_at: Date;
  village_names: string[];
  sanctioned_budget_inr: string;
  total_reported_expenditure_inr: string;
  latest_progress_percentage: string | null;
};

type ProjectDetail = {
  public_reference: string;
  project_name: string;
  category: string;
  description: string;
  location_details: string;
  sanctioned_budget_inr: string;
  contractor_name: string | null;
  start_date: string;
  expected_completion_date: string;
  status: ProjectStatus;
  is_demo: boolean;
  created_at: Date;
  updated_at: Date;
  village_names: string[];
  total_reported_expenditure_inr: string;
  latest_progress_percentage: string | null;
  progress_history: Array<{
    update_date: string;
    completion_percentage: number;
    work_completed_description: string;
    remaining_work_description: string;
    created_at: string;
  }>;
  milestones: Array<{
    title: string;
    description: string;
    planned_completion_date: string;
    actual_completion_date: string | null;
    status: string;
    created_at: string;
    updated_at: string;
  }>;
  activity_events: Array<{
    event_type: string;
    event_description: string;
    created_at: string;
  }>;
};

const router = Router();

router.get("/", async (request, response) => {
  const validation = validateProjectListQuery(request.query);

  if (validation.errors) {
    return response.status(400).json({
      error: "Validation failed",
      details: validation.errors,
    });
  }

  try {
    const result = await getPool().query<ProjectSummary>(
      `SELECT
        p.public_reference,
        p.project_name,
        p.category,
        p.location_details,
        p.start_date,
        p.expected_completion_date,
        p.status,
        p.is_demo,
        p.created_at,
        village_data.village_names,
        p.sanctioned_budget_inr::text AS sanctioned_budget_inr,
        expenditure_data.total_reported_expenditure_inr,
        latest_progress.completion_percentage::text
          AS latest_progress_percentage
      FROM public_works_projects AS p
      LEFT JOIN LATERAL (
        SELECT COALESCE(
          ARRAY_AGG(v.name ORDER BY v.name),
          ARRAY[]::TEXT[]
        ) AS village_names
        FROM project_villages AS pv
        JOIN villages AS v ON v.id = pv.village_id
        WHERE pv.project_id = p.id
      ) AS village_data ON TRUE
      LEFT JOIN LATERAL (
        SELECT COALESCE(SUM(e.amount_spent_inr), 0)::text
          AS total_reported_expenditure_inr
        FROM project_expenditures AS e
        WHERE e.project_id = p.id
      ) AS expenditure_data ON TRUE
      LEFT JOIN LATERAL (
        SELECT pu.completion_percentage
        FROM project_progress_updates AS pu
        WHERE pu.project_id = p.id
        ORDER BY pu.update_date DESC, pu.created_at DESC, pu.id DESC
        LIMIT 1
      ) AS latest_progress ON TRUE
      WHERE (
        $3::text IS NULL
        OR p.public_reference ILIKE '%' || $3 || '%'
        OR p.project_name ILIKE '%' || $3 || '%'
        OR p.description ILIKE '%' || $3 || '%'
        OR p.location_details ILIKE '%' || $3 || '%'
        OR EXISTS (
          SELECT 1
          FROM project_villages AS search_pv
          JOIN villages AS search_v ON search_v.id = search_pv.village_id
          WHERE search_pv.project_id = p.id
            AND search_v.name ILIKE '%' || $3 || '%'
        )
      )
        AND ($4::text IS NULL OR p.category = $4)
        AND ($5::text IS NULL OR p.status = $5)
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT $1
      OFFSET $2`,
      [
        validation.data.limit,
        validation.data.offset,
        validation.data.q,
        validation.data.category,
        validation.data.status,
      ],
    );

    return response.json(result.rows);
  } catch {
    console.error("Public works project listing failed.");
    return response.status(503).json({
      error: "Projects are temporarily unavailable.",
    });
  }
});

router.get("/:reference", async (request, response) => {
  try {
    const result = await getPool().query<ProjectDetail>(
      `SELECT
        p.public_reference,
        p.project_name,
        p.category,
        p.description,
        p.location_details,
        p.sanctioned_budget_inr::text AS sanctioned_budget_inr,
        p.contractor_name,
        p.start_date,
        p.expected_completion_date,
        p.status,
        p.is_demo,
        p.created_at,
        p.updated_at,
        COALESCE(
          (
            SELECT ARRAY_AGG(v.name ORDER BY v.name)
            FROM project_villages AS pv
            JOIN villages AS v ON v.id = pv.village_id
            WHERE pv.project_id = p.id
          ),
          ARRAY[]::TEXT[]
        ) AS village_names,
        COALESCE(
          (
            SELECT SUM(e.amount_spent_inr)::text
            FROM project_expenditures AS e
            WHERE e.project_id = p.id
          ),
          '0'
        ) AS total_reported_expenditure_inr,
        (
          SELECT pu.completion_percentage::text
          FROM project_progress_updates AS pu
          WHERE pu.project_id = p.id
          ORDER BY pu.update_date DESC, pu.created_at DESC, pu.id DESC
          LIMIT 1
        ) AS latest_progress_percentage,
        COALESCE(
          (
            SELECT JSON_AGG(
              JSON_BUILD_OBJECT(
                'update_date', pu.update_date,
                'completion_percentage', pu.completion_percentage,
                'work_completed_description', pu.work_completed_description,
                'remaining_work_description', pu.remaining_work_description,
                'created_at', pu.created_at
              )
              ORDER BY pu.update_date ASC, pu.created_at ASC, pu.id ASC
            )
            FROM project_progress_updates AS pu
            WHERE pu.project_id = p.id
          ),
          '[]'::json
        ) AS progress_history,
        COALESCE(
          (
            SELECT JSON_AGG(
              JSON_BUILD_OBJECT(
                'title', m.title,
                'description', m.description,
                'planned_completion_date', m.planned_completion_date,
                'actual_completion_date', m.actual_completion_date,
                'status', m.status,
                'created_at', m.created_at,
                'updated_at', m.updated_at
              )
              ORDER BY m.planned_completion_date ASC, m.id ASC
            )
            FROM project_milestones AS m
            WHERE m.project_id = p.id
          ),
          '[]'::json
        ) AS milestones,
        COALESCE(
          (
            SELECT JSON_AGG(
              JSON_BUILD_OBJECT(
                'event_type', activity.event_type,
                'event_description', activity.event_description,
                'created_at', activity.created_at
              )
              ORDER BY activity.created_at DESC, activity.id DESC
            )
            FROM (
              SELECT
                e.id,
                CASE
                  WHEN e.actor_type = 'citizen'
                    THEN 'citizen_report_submitted'
                  ELSE e.event_type
                END AS event_type,
                CASE
                  WHEN e.actor_type = 'citizen'
                    THEN 'A citizen report was submitted for this project.'
                  ELSE e.event_description
                END AS event_description,
                e.created_at
              FROM project_activity_events AS e
              WHERE e.project_reference = p.public_reference
              ORDER BY e.created_at DESC, e.id DESC
              LIMIT 20
            ) AS activity
          ),
          '[]'::json
        ) AS activity_events
      FROM public_works_projects AS p
      WHERE p.public_reference = $1`,
      [request.params.reference],
    );

    const project = result.rows[0];
    if (!project) {
      return response.status(404).json({
        error: "Project not found.",
      });
    }

    return response.json(project);
  } catch {
    console.error("Public works project lookup failed.");
    return response.status(503).json({
      error: "Project details are temporarily unavailable.",
    });
  }
});

function validateProjectListQuery(
  query: Record<string, unknown>,
): ProjectListValidation {
  const errors: Record<string, string> = {};

  if (
    Object.keys(query).some(
      (key) =>
        key !== "limit" &&
        key !== "offset" &&
        key !== "q" &&
        key !== "category" &&
        key !== "status",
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

  const q = readOptionalTextQuery(query.q, "q", 200, errors, true);
  const category = readOptionalTextQuery(
    query.category,
    "category",
    100,
    errors,
    false,
  );
  const rawStatus = readOptionalTextQuery(
    query.status,
    "status",
    32,
    errors,
    false,
  );
  const status =
    rawStatus && isProjectStatus(rawStatus) ? rawStatus : null;

  if (rawStatus && !isProjectStatus(rawStatus)) {
    errors.status =
      "Must be planned, in_progress, completed, on_hold, or cancelled.";
  }

  if (Object.keys(errors).length > 0 || limit === null || offset === null) {
    return { errors };
  }

  return {
    data: {
      limit,
      offset,
      q,
      category,
      status,
    },
  };
}

function readOptionalTextQuery(
  value: unknown,
  field: string,
  maximumLength: number,
  errors: Record<string, string>,
  allowBlank: boolean,
): string | null {
  if (value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    errors[field] = "Must be a string.";
    return null;
  }

  const trimmedValue = value.trim();
  if (trimmedValue.length === 0 && allowBlank) {
    return null;
  }

  if (trimmedValue.length === 0 || trimmedValue.length > maximumLength) {
    errors[field] =
      `Must contain between 1 and ${maximumLength} characters.`;
    return null;
  }

  return trimmedValue;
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

function isProjectStatus(status: string): status is ProjectStatus {
  return projectStatuses.some((projectStatus) => projectStatus === status);
}

export default router;
