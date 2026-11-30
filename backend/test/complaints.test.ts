import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateComplaintSubmission } from "../src/routes/complaints";

function validComplaint(originalLanguage: string): Record<string, unknown> {
  return {
    category: "Drinking Water",
    description: "गाँव में पेयजल की आपूर्ति नहीं हो रही है, कृपया ठीक करें।",
    original_language: originalLanguage,
    citizen_mobile_number: "+919876543210",
    location_details: "ग्राम पंचायत कार्यालय के पास",
  };
}

describe("validateComplaintSubmission language support", () => {
  it("accepts Hindi complaint submissions", () => {
    const result = validateComplaintSubmission(validComplaint("hi"));

    if ("errors" in result) {
      assert.fail(`Expected Hindi complaint to be valid: ${JSON.stringify(result.errors)}`);
    }

    assert.equal(result.data.originalLanguage, "hi");
  });

  it("continues accepting English and Telugu complaint submissions", () => {
    for (const language of ["en", "te"]) {
      const result = validateComplaintSubmission(validComplaint(language));

      if ("errors" in result) {
        assert.fail(
          `Expected ${language} complaint to be valid: ${JSON.stringify(result.errors)}`,
        );
      }

      assert.equal(result.data.originalLanguage, language);
    }
  });

  it("rejects unsupported complaint languages", () => {
    const result = validateComplaintSubmission(validComplaint("fr"));

    assert.ok("errors" in result);
    if ("errors" in result) {
      assert.equal(
        result.errors.original_language,
        "Must be either 'en', 'te', or 'hi'.",
      );
    }
  });
});
