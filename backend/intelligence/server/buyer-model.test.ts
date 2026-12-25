import { describe, expect, it } from "vitest";
import { checkModelOutput } from "./buyer-model.js";
import type { BuyerTextDraft } from "./buyer-text.js";

const draft: BuyerTextDraft = {
  area: "Spring Hill", town: "Spring Hill", state: "FL", flCounty: "27", zip: "",
  minAcres: "0.23", maxAcres: "", budget: "60000", strictBudget: true,
  section: "", excludedSections: "", notes: "Spring Hill, minimum 0.23 acres under $60,000.",
  issues: [], blocked: false,
};
describe("model review validation", () => {
  it("accepts only the explicit agreement token", () => expect(checkModelOutput("A", draft).status).toBe("agrees"));
  it("requires review for disagreement and unexpected output", () => {
    for (const output of ["B", "not JSON", "", null, { answer: "A" }])
      expect(checkModelOutput(output, draft).status).toBe("review");
  });
});
