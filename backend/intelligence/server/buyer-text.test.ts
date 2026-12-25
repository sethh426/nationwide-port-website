import { describe, expect, it } from "vitest";
import { previewBuyerText } from "./buyer-text.js";
import { countBuyerTokens } from "./buyer-tokenizer.js";

describe("buyer text intake", () => {
  it("uses the pinned Qwen tokenizer without adding chat tokens", () => {
    expect(countBuyerTokens("Spring Hill, FL. 0.23+ acres, below $60k.")).toBe(19);
  });
  it("extracts explicit limits and leaves confirmation to the operator", () => {
    const p = previewBuyerText("Spring Hill, FL. Minimum 0.23 acres. Under $60,000.");
    expect(p.tokenCount).toBeGreaterThan(0);
    expect(p.drafts[0]).toMatchObject({ town: "Spring Hill", flCounty: "37",
      minAcres: "0.23", budget: "60000", strictBudget: true, blocked: false });
  });
  it("keeps tiered prices on hold", () => {
    const p = previewBuyerText("Pine Ridge: 2-3 acres under $90k; 5+ acres under $180k.");
    expect(p.drafts[0]).toMatchObject({ budget: "", blocked: true });
  });
  it("separates areas and preserves restrictions", () => {
    const p = previewBuyerText("Spring Hill: under $60k.\nPalm Coast: up to $65k, off-market only.");
    expect(p.drafts).toHaveLength(2);
    expect(p.drafts[1].issues.length).toBeGreaterThan(0);
    expect(p.drafts[1].notes).toContain("off-market only");
  });
  it("requires the county for Englewood", () => {
    expect(() => previewBuyerText("Englewood under $30k")).toThrow();
    expect(previewBuyerText("Englewood, Sarasota County under $30k").drafts[0].flCounty).toBe("68");
  });
  it("rejects ambiguous geography, opt-outs, other states and oversized input", () => {
    for (const text of ["Port LaBelle under $20k", "Cape Coral under $40k",
      "Spring Hill, TN under $60k", "Spring Hill Tennessee under $60k",
      "Spring Hill under $60k, do not contact", "Spring Hill " + "x".repeat(12001)])
      expect(() => previewBuyerText(text)).toThrow();
  });
});
