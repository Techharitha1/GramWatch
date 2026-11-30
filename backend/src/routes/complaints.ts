import { randomBytes } from "node:crypto";
import { Router } from "express";
import type { PoolClient } from "pg";
import { getPool } from "../db/pool";
import { classifyCivicComplaint } from "../services/civicRelevance";

const initialStatus = "submitted";
const referenceGenerationAttempts = 5;
const allowedFields = new Set([
  "category",
  "description",
  "original_language",
  "citizen_mobile_number",
  "location_details",
  "latitude",
  "longitude",
  "photo_url",
  "project_reference",
]);

type ComplaintSubmission = {
  category: string;
  description: string;
  originalLanguage: "en" | "te" | "hi";
  citizenMobileNumber: string;
  locationDetails: string;
  latitude: number | null;
  longitude: number | null;
  photoUrl: string | null;
  projectReference: string | null;
};

type ValidationResult =
  | { data: ComplaintSubmission; errors?: never }
  | { data?: never; errors: Record<string, string> };

type InsertedComplaint = {
  public_reference: string;
  status: string;
};

type LinkedProject = {
  id: string;
  public_reference: string;
};

const complaintTextRequirements = {
  description: {
    minimumMeaningfulCharacters: 6,
    minimumLetters: 3,
    maximumCharacters: 5000,
  },
  location_details: {
    minimumMeaningfulCharacters: 4,
    minimumLetters: 2,
    maximumCharacters: 1000,
  },
} as const;

const keyboardRows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const router = Router();

router.post("/", async (request, response) => {
  const validation = validateComplaintSubmission(request.body);

  if (validation.errors) {
    return response.status(400).json({
      error: "Validation failed",
      details: validation.errors,
    });
  }

  const civicRelevance = classifyCivicComplaint(
    validation.data.category,
    validation.data.description,
  );
  if (civicRelevance !== "relevant") {
    return response.status(400).json({
      error: "Validation failed",
      outcome: civicRelevance,
      details: {
        description:
          civicRelevance === "unrelated"
            ? "Describe a village civic infrastructure or public-works issue. Personal medical and employment requests cannot be submitted."
            : "Please add more detail about the civic issue: identify the infrastructure, what is wrong, and where it is happening. Ensure the selected category matches the issue.",
      },
    });
  }

  let client: PoolClient | undefined;
  let transactionStarted = false;
  let discardClient = false;

  try {
    client = await getPool().connect();
    await client.query("BEGIN");
    transactionStarted = true;

    let linkedProject: LinkedProject | undefined;

    if (validation.data.projectReference) {
      const projectResult = await client.query<LinkedProject>(
        `SELECT id, public_reference
        FROM public_works_projects
        WHERE public_reference = $1`,
        [validation.data.projectReference],
      );
      linkedProject = projectResult.rows[0];

      if (!linkedProject) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return response.status(400).json({
          error: "Validation failed",
          details: {
            project_reference: "Unknown project reference.",
          },
        });
      }
    }

    const complaint = await insertComplaint(
      client,
      validation.data,
      linkedProject?.id ?? null,
    );
    await client.query(
      `INSERT INTO complaint_status_history (
        complaint_reference,
        previous_status,
        new_status,
        update_note,
        officer_id
      ) VALUES ($1, NULL, $2, $3, NULL)`,
      [complaint.public_reference, initialStatus, "Complaint submitted."],
    );

    if (linkedProject) {
      await client.query(
        `INSERT INTO project_activity_events (
          project_reference,
          event_type,
          event_description,
          event_details,
          actor_type,
          officer_id
        ) VALUES ($1, $2, $3, $4, 'citizen', NULL)`,
        [
          linkedProject.public_reference,
          "citizen_complaint_submitted",
          "A citizen complaint was submitted for this project.",
          { complaint_public_reference: complaint.public_reference },
        ],
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return response.status(201).json({
      public_reference: complaint.public_reference,
      status: complaint.status,
    });
  } catch {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
        transactionStarted = false;
      } catch {
        discardClient = true;
        console.error("Complaint submission rollback failed.");
      }
    }

    console.error("Complaint submission failed; the database transaction was not completed.");
    return response.status(503).json({
      error: "Complaint submission is temporarily unavailable.",
    });
  } finally {
    client?.release(discardClient);
  }
});

export function validateComplaintSubmission(
  input: unknown,
): ValidationResult {
  if (!isRecord(input)) {
    return { errors: { body: "Must be a JSON object." } };
  }

  const errors: Record<string, string> = {};

  if (Object.keys(input).some((field) => !allowedFields.has(field))) {
    errors.body = "Contains unsupported fields.";
  }

  const category = readRequiredText(input, "category", 100, errors);
  const description = readRequiredText(input, "description", 5000, errors);
  const locationDetails = readRequiredText(
    input,
    "location_details",
    1000,
    errors,
  );
  if (typeof input.description === "string") {
    validateComplaintText(description, "description", errors);
  }
  if (typeof input.location_details === "string") {
    validateComplaintText(locationDetails, "location_details", errors);
  }
  const originalLanguage =
    input.original_language === "te"
      ? "te"
      : input.original_language === "hi"
        ? "hi"
        : "en";

  if (
    input.original_language !== "en" &&
    input.original_language !== "te" &&
    input.original_language !== "hi"
  ) {
    errors.original_language = "Must be either 'en', 'te', or 'hi'.";
  }

  const citizenMobileNumber = readRequiredText(
    input,
    "citizen_mobile_number",
    16,
    errors,
  );

  if (!/^\+?[1-9][0-9]{6,14}$/.test(citizenMobileNumber)) {
    errors.citizen_mobile_number =
      "Must be a valid phone number in international format.";
  }

  const projectReference = readOptionalProjectReference(input, errors);

  const latitudeProvided = input.latitude !== undefined && input.latitude !== null;
  const longitudeProvided =
    input.longitude !== undefined && input.longitude !== null;

  if (latitudeProvided !== longitudeProvided) {
    errors.latitude = "Provide latitude and longitude together, or omit both.";
    errors.longitude = "Provide latitude and longitude together, or omit both.";
  }

  const latitude = readOptionalCoordinate(
    input,
    "latitude",
    -90,
    90,
    errors,
  );
  const longitude = readOptionalCoordinate(
    input,
    "longitude",
    -180,
    180,
    errors,
  );
  const photoUrl = readOptionalPhotoUrl(input.photo_url, errors);

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  return {
    data: {
      category,
      description,
      originalLanguage,
      citizenMobileNumber,
      locationDetails,
      latitude,
      longitude,
      photoUrl,
      projectReference,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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
  const characterCount = [...trimmedValue].length;

  if (characterCount === 0 || characterCount > maximumLength) {
    errors[field] = `Must contain between 1 and ${maximumLength} characters.`;
  }

  return trimmedValue;
}

function validateComplaintText(
  value: string,
  field: "description" | "location_details",
  errors: Record<string, string>,
): void {
  const requirements = complaintTextRequirements[field];
  const normalizedValue = value.normalize("NFKC");
  const meaningfulCharacters =
    normalizedValue.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  const letterCount = normalizedValue.match(/\p{L}/gu)?.length ?? 0;
  const fieldLabel = field === "description" ? "Description" : "Location details";

  if ([...value].length > requirements.maximumCharacters) {
    errors[field] =
      `${fieldLabel} must be ${requirements.maximumCharacters.toLocaleString("en-IN")} characters or fewer.`;
    return;
  }

  if (
    meaningfulCharacters < requirements.minimumMeaningfulCharacters ||
    letterCount < requirements.minimumLetters
  ) {
    errors[field] =
      field === "description"
        ? "Describe the issue with at least 6 letters or numbers in Telugu, English, or both; punctuation alone is not enough."
        : "Enter a location with at least 4 letters or numbers in Telugu, English, or both; punctuation alone is not enough.";
    return;
  }

  if (hasRepeatedCharacterSpam(normalizedValue) || hasKeyboardMash(normalizedValue)) {
    errors[field] =
      field === "description"
        ? "Replace repeated characters or keyboard-mash text with a clear description."
        : "Replace repeated characters or keyboard-mash text with a clear location.";
  }
}

function hasRepeatedCharacterSpam(value: string): boolean {
  const compactValue = value.replace(/[^\p{L}\p{N}]/gu, "");
  return /([\p{L}\p{N}])\1{5,}/u.test(compactValue);
}

function hasKeyboardMash(value: string): boolean {
  const tokens = value.toLowerCase().match(/[a-z]+/g) ?? [];
  const rows = keyboardRows.flatMap((row) => [
    row,
    Array.from(row).reverse().join(""),
  ]);

  return tokens.some((token) =>
    rows.some((row) => {
      for (let start = 0; start <= row.length - 5; start += 1) {
        if (token.includes(row.slice(start, start + 5))) {
          return true;
        }
      }
      return false;
    }),
  );
}

function readOptionalProjectReference(
  input: Record<string, unknown>,
  errors: Record<string, string>,
): string | null {
  const value = input.project_reference;

  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    errors.project_reference = "Must be a string.";
    return null;
  }

  const projectReference = value.trim();

  if (projectReference.length < 8 || projectReference.length > 64) {
    errors.project_reference = "Must contain between 8 and 64 characters.";
  }

  return projectReference;
}

function readOptionalCoordinate(
  input: Record<string, unknown>,
  field: "latitude" | "longitude",
  minimum: number,
  maximum: number,
  errors: Record<string, string>,
): number | null {
  const value = input[field];

  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors[field] = "Must be a finite number.";
    return null;
  }

  if (value < minimum || value > maximum) {
    errors[field] = `Must be between ${minimum} and ${maximum}.`;
    return null;
  }

  return value;
}

function readOptionalPhotoUrl(
  value: unknown,
  errors: Record<string, string>,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    errors.photo_url = "Must be a URL string.";
    return null;
  }

  const photoUrl = value.trim();

  if (photoUrl.length === 0 || photoUrl.length > 2048) {
    errors.photo_url = "Must contain between 1 and 2048 characters.";
    return null;
  }

  try {
    const parsedUrl = new URL(photoUrl);

    if (
      (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") ||
      parsedUrl.hostname.length === 0
    ) {
      errors.photo_url = "Must be a valid HTTP or HTTPS URL.";
      return null;
    }
  } catch {
    errors.photo_url = "Must be a valid HTTP or HTTPS URL.";
    return null;
  }

  return photoUrl;
}

async function insertComplaint(
  client: PoolClient,
  submission: ComplaintSubmission,
  projectId: string | null,
): Promise<InsertedComplaint> {
  for (let attempt = 0; attempt < referenceGenerationAttempts; attempt += 1) {
    const publicReference = `GW-${randomBytes(16).toString("hex").toUpperCase()}`;
    const result = await client.query<InsertedComplaint>(
      `INSERT INTO complaints (
        public_reference,
        project_id,
        category,
        description,
        original_language,
        citizen_mobile_number,
        location_details,
        latitude,
        longitude,
        photo_url,
        status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (public_reference) DO NOTHING
      RETURNING public_reference, status`,
      [
        publicReference,
        projectId,
        submission.category,
        submission.description,
        submission.originalLanguage,
        submission.citizenMobileNumber,
        submission.locationDetails,
        submission.latitude,
        submission.longitude,
        submission.photoUrl,
        initialStatus,
      ],
    );

    const insertedComplaint = result.rows[0];

    if (insertedComplaint) {
      return insertedComplaint;
    }
  }

  throw new Error("Could not generate an available complaint reference.");
}

export default router;
