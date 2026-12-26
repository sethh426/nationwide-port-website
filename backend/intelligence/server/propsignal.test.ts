import { describe, expect, it, vi } from "vitest";
vi.mock("../db/index.js", () => ({ pool: {} }));
import { classifyIntent, collectMarket, marketKey, normalizeProperty, normalizeSource, parseMarket, suggestMatches } from "./propsignal.js";
import { today } from "./evidence-policy.js";
import type { Buyer } from "./matching.js";

const market = { city: "Spring Hill", state: "FL" };
const property = { id: 123, title: "Land owner open to offers", property_kind: "land",
  status: "active", location: { city: "Spring Hill", country: "US" }, price: 12000, currency: "USD" };
describe("PropSignal research", () => {
  it("validates markets and normalizes stable keys", () => {
    expect(parseMarket({ city: " Spring Hill ", state: "fl" })).toEqual(market);
    expect(marketKey(market)).toBe(marketKey({ city: "spring hill", state: "FL" }));
    expect(() => parseMarket({ city: "https://example.com", state: "FL" })).toThrow();
    expect(() => parseMarket({ city: "Spring Hill", state: "XX" })).toThrow();
  });
  it("holds unknown, expired and non-land records out of research", () => {
    expect(normalizeProperty({ ...property, is_expired: true })).toBeNull();
    expect(normalizeProperty({ ...property, property_kind: "house" })).toBeNull();
    expect(normalizeProperty({ ...property, status: "sold" })).toBeNull();
    expect(normalizeProperty(property)?.intent).toBe("Possible seller intent");
    expect(classifyIntent("Land for sale")).toBe("Unverified public post");
    expect(normalizeSource({ id: 42, name: "Group" })?.estimatedDailyCredits).toBeNull();
  });
  it("uses only list and catalog reads, filters city and country, and records pagination", async () => {
    const read = vi.fn(async (path: string) => {
      if (path === "properties") return { data: [property, { ...property, id: 124,
        location: { city: "Elsewhere", country: "US" } }], meta: { has_more: true } };
      if (path === "sources/discover") return { data: [{ id: 1, name: "Group" }], meta: { has_more: false } };
      if (path === "market/summary") return { data: { locations: 2, active_sources: 1 } };
      throw Error("Unexpected endpoint");
    });
    const result = await collectMarket(market, read);
    expect(result.properties.map(p => p.id)).toEqual([123]);
    expect(result.propertyPageHasMore).toBe(true);
    expect(result.marketSummary.activeSources).toBe(1);
    expect(read.mock.calls.map(c => c[0])).toEqual(["properties", "sources/discover", "market/summary"]);
  });
  it("never treats a preview as a verified match", () => {
    const p = normalizeProperty(property)!;
    const buyer = { state: "FL", town: "Spring Hill", zip: "", section: "", excludedSections: "",
      minAcres: 0.2, maxAcres: null, budget: 20000, demandConfirmed: true, doNotContact: false,
      confirmedOn: today(), notes: "" } as Buyer;
    const matches = suggestMatches(p, market, [{ id: "buyer", name: "Buyer", boxes: [buyer] }]);
    expect(matches).toHaveLength(1);
    expect(matches[0].needs).toContain("Verify public marketing status");
    expect(matches[0].needs).toContain("Verify acreage");
    expect(suggestMatches({ ...p, price: 25000 }, market, [{ id: "buyer", name: "Buyer", boxes: [buyer] }])).toHaveLength(0);
  });
});
