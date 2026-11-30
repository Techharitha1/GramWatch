import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import { getPool } from "../db/pool";

const allowedFields = new Set(["public_reference", "citizen_mobile_number"]);
const router = Router();

const trackingRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many tracking attempts. Please try again later.",
  },
});

type TrackedComplaint = {
  public_reference: string;
  category: string;
  description: string;
  location_details: string;
  status: string;
  project_reference: string | null;
  project_name: string | null;
  status_history: Array<{
    status: string;
    timestamp: string;
  }>;
};

type TrackingValidationResult =
  | {
      data: {
        publicReference: string;
        citizenMobileNumber: string;
      };
      errors?: never;
    }
  | { data?: never; errors: Record<string, string> };

router.post("/track", trackingRateLimit, async (request, response) => {
  const validation = validateTrackingRequest(request.body);

  if (validation.errors) {
    return response.status(400).json({
      error: "Validation failed",
      details: validation.errors,
    });
  }

  try {
    const result = await getPool().query<TrackedComplaint>(
      `SELECT
        c.public_reference,
        c.category,
        c.description,
        c.location_details,
        c.status,
        p.public_reference AS project_reference,
        p.project_name,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'status', h.new_status,
                'timestamp', h.created_at
              )
              ORDER BY h.created_at ASC, h.id ASC
            )
            FROM complaint_status_history AS h
            WHERE h.complaint_reference = c.public_reference
          ),
          '[]'::json
        ) AS status_history
      FROM complaints AS c
      LEFT JOIN public_works_projects AS p
        ON p.id = c.project_id
      WHERE c.public_reference = $1
        AND c.citizen_mobile_number = $2`,
      [validation.data.publicReference, validation.data.citizenMobileNumber],
    );

    const complaint = result.rows[0];

    if (!complaint) {
      return response.status(404).json({
        error: "Complaint not found or verification details do not match.",
      });
    }

    const responseBody = {
      public_reference: complaint.public_reference,
      category: complaint.category,
      description: complaint.description,
      location_details: complaint.location_details,
      status: complaint.status,
      status_history: complaint.status_history,
    };

    if (complaint.project_reference && complaint.project_name) {
      return response.json({
        ...responseBody,
        project: {
          public_reference: complaint.project_reference,
          project_name: complaint.project_name,
        },
      });
    }

    return response.json(responseBody);
  } catch {
    console.error("Complaint tracking lookup failed.");
    return response.status(503).json({
      error: "Complaint tracking is temporarily unavailable.",
    });
  }
});

function validateTrackingRequest(input: unknown): TrackingValidationResult {
  if (!isRecord(input)) {
    return { errors: { body: "Must be a JSON object." } };
  }

  const errors: Record<string, string> = {};

  if (Object.keys(input).some((field) => !allowedFields.has(field))) {
    errors.body = "Contains unsupported fields.";
  }

  const publicReference = readRequiredText(
    input,
    "public_reference",
    8,
    64,
    errors,
  );

  const citizenMobileNumber = readRequiredText(
    input,
    "citizen_mobile_number",
    1,
    16,
    errors,
  );
  if (!/^\+?[1-9][0-9]{6,14}$/.test(citizenMobileNumber)) {
    errors.citizen_mobile_number =
      "Must be a valid phone number in international format.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  return {
    data: {
      publicReference,
      citizenMobileNumber,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readRequiredText(
  input: Record<string, unknown>,
  field: string,
  minimumLength: number,
  maximumLength: number,
  errors: Record<string, string>,
): string {
  const value = input[field];

  if (typeof value !== "string") {
    errors[field] = "Must be a string.";
    return "";
  }

  const trimmedValue = value.trim();

  if (
    trimmedValue.length < minimumLength ||
    trimmedValue.length > maximumLength
  ) {
    errors[field] =
      `Must contain between ${minimumLength} and ${maximumLength} characters.`;
  }

  return trimmedValue;
}

export default router;
