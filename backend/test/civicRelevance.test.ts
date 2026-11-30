import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyCivicComplaint } from "../src/services/civicRelevance";

describe("classifyCivicComplaint", () => {
  it("recognizes Telugu road infrastructure complaints", () => {
    assert.equal(
      classifyCivicComplaint(
        "Roads",
        "గ్రామ రహదారిపై గుంతలు ఉన్నాయి, మరమ్మతు చేయండి.",
      ),
      "relevant",
    );
  });

  it("recognizes Hindi drinking water complaints", () => {
    assert.equal(
      classifyCivicComplaint(
        "Drinking Water",
        "गाँव में पेयजल की आपूर्ति नहीं हो रही है, कृपया ठीक करें।",
      ),
      "relevant",
    );
  });

  it("recognizes English streetlight complaints", () => {
    assert.equal(
      classifyCivicComplaint(
        "Streetlights",
        "The street lights in our village are not working after dark.",
      ),
      "relevant",
    );
  });

  it("recognizes mixed-language drainage complaints", () => {
    assert.equal(
      classifyCivicComplaint(
        "Drainage",
        "Our village nala is blocked and sewage is overflowing.",
      ),
      "relevant",
    );
  });

  it("recognizes English drainage work awaiting sanction and start", () => {
    assert.equal(
      classifyCivicComplaint(
        "Drainage",
        "The village drainage work has not started yet, even though residents were told that the work would begin. When we ask about its progress, we are told that the work has not been sanctioned. Please clarify the actual sanction status and explain when the drainage work is expected to start.",
      ),
      "relevant",
    );
  });

  it("requires a named civic asset for work-status complaints", () => {
    assert.equal(
      classifyCivicComplaint(
        "Other",
        "The work has not started yet and residents ask when it will begin.",
      ),
      "needs_clarification",
    );
  });

  it("recognizes Telugu-English mixed descriptions", () => {
    assert.equal(
      classifyCivicComplaint(
        "Roads",
        "గ్రామ road పై potholes ఉన్నాయి, repair చేయండి.",
      ),
      "relevant",
    );
  });

  it("recognizes other village public-works issues", () => {
    assert.equal(
      classifyCivicComplaint(
        "Other",
        "Garbage collection in the village has stopped; waste is not collected.",
      ),
      "relevant",
    );
  });

  it("classifies personal medical requests as unrelated", () => {
    assert.equal(
      classifyCivicComplaint(
        "Roads",
        "I have a fever and need medicine.",
      ),
      "unrelated",
    );
  });

  it("classifies Hindi employment requests as unrelated", () => {
    assert.equal(
      classifyCivicComplaint("Other", "मुझे नौकरी चाहिए।"),
      "unrelated",
    );
  });

  it("classifies English job requests as unrelated", () => {
    assert.equal(
      classifyCivicComplaint("Roads", "I am looking for a job."),
      "unrelated",
    );
  });

  it("asks for clarification when the description is vague", () => {
    assert.equal(
      classifyCivicComplaint("Roads", "Please help me with this issue."),
      "needs_clarification",
    );
  });

  it("does not accept a civic category without issue details", () => {
    assert.equal(
      classifyCivicComplaint("Roads", "Please help with the road."),
      "needs_clarification",
    );
  });

  it("asks for clarification when the selected category conflicts", () => {
    assert.equal(
      classifyCivicComplaint("Roads", "The village drain is blocked."),
      "needs_clarification",
    );
  });
});
