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
  it("separates explicit tiers and holds ambiguous prices", () => {
    const p = previewBuyerText("Pine Ridge: 2-3 acres under $90k; 5+ acres under $180k.");
    expect(p.drafts).toHaveLength(2);
    expect(p.drafts[0]).toMatchObject({ budget: "90000", minAcres: "2", maxAcres: "3", strictBudget: true });
    expect(p.drafts[1]).toMatchObject({ budget: "180000", minAcres: "5", maxAcres: "", strictBudget: true });
    expect(previewBuyerText("Pine Ridge: $90k or $180k").drafts[0]).toMatchObject({ budget: "", blocked: true });
  });
  it("accepts a whole bulleted message, shared notes, ZIPs and units", () => {
    const p = previewBuyerText("Official Buyer Criteria\nHendry-side note: Buyers only want Units 2, 3, 6, 8, and 9; no price range for Unit 10.\nArea-Specific Requirements:\n· Port LaBelle, Hendry County: 0.23–0.32 acres below $20,000.\n· Spring Hill, 34606, 34608, 34609: minimum 0.23 acres below $60,000.\nGeneral notes: Off-market only.");
    expect(p.drafts).toHaveLength(4);
    expect(p.drafts[0]).toMatchObject({ section: "2|3|6|8|9", budget: "20000", strictBudget: true });
    expect(p.drafts.slice(1).map(d => d.zip)).toEqual(["34606", "34608", "34609"]);
    expect(p.drafts.every(d => d.notes.includes("Off-market only"))).toBe(true);
  });
  it("separates explicit road and utility tiers while holding combined town boundaries", () => {
    const p = previewBuyerText("Royal Highlands: minimum 0.5 acres; unpaved below $30k; paved below $40k.");
    expect(p.drafts.map(d => [d.tierLabel, d.budget])).toEqual([["unpaved", "30000"], ["paved", "40000"]]);
    const cape = previewBuyerText("Cape Coral north: well and septic below $33k; North 1 West below $43k; city water and sewer below $70k.");
    expect(cape.drafts.map(d => d.budget)).toEqual(["33000", "43000", "70000"]);
    const c = previewBuyerText("Port Charlotte & Englewood / Gulf Cove: Charlotte County, below $16k.");
    expect(c.drafts).toHaveLength(3);
    expect(c.drafts.every(d => d.blocked)).toBe(true);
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
      "Spring Hill under $60k, do not contact", "Spring Hill under $60k.\nGeneral notes: do not contact.", "Spring Hill " + "x".repeat(12001)])
      expect(() => previewBuyerText(text)).toThrow();
  });
});


it("converts square-foot minimums to import-safe acreage without weakening the minimum", () => {
  const draft = previewBuyerText("Spring Hill: minimum 10,000 sq ft, below $60k.").drafts[0];
  expect(Number(draft.minAcres)).toBeGreaterThanOrEqual(10000 / 43560);
  expect(draft.minAcres).toMatch(/^\d+(\.\d{1,5})?$/);
});
