import { describe, expect, it } from "vitest";
import { checks } from "../../shared/site-fields.js";
import { parseSiteRecord, applySiteRecord } from "./site-evidence.js";
import { adaptProperty, type DiscoveryPropertyV1 } from "./property-data-adapter.js";
import { reviewSavedParcel } from "./saved-parcel-review.js";

const now = new Date().toISOString(), day = now.slice(0, 10);
const binding = { parcelId: "saved-id", buyerId: "buyer", revision: "revision" };
const source = "https://example.invalid/document";
const unknown = { status: "unknown" } as const;
const property: DiscoveryPropertyV1 = {
  version: 1, candidateId: binding.parcelId, state: "IN", jurisdictionId: "18097",
  jurisdictionCodeSystem: "US_COUNTY_FIPS", assessmentId: "490633116020000901",
  address: unknown, municipality: unknown, acreage: unknown, useCode: unknown,
  assessedLandValue: unknown, reportedTotalJustValue: unknown,
  ownershipVerified: false, buildabilityVerified: false, availabilityVerified: false,
};
const row = { sourceUrl: source, checkedOn: day, note: "Synthetic document review", reviewed: true };
function input() {
  const values: Record<string, unknown> = {
    allowedUses: ["residential"], minimumLotSqFt: 1000, lotWidthFt: 100,
    minimumWidthFt: 80, setbackEnvelopeSqFt: 4000, legalAccess: true,
    physicalAccess: true, water: "available", sewer: "available", environmentalRestriction: false,
  };
  return { proposedUse: "residential", apn: "fixture-apn", county: "Marion", rows: [
    ...Object.entries(values).map(([key, value]) => ({ ...row, key: "site:" + key, value })),
    ...checks.map(key => ({ ...row, key: "check:" + key, status: "verified", outcome: "pass" })),
  ] };
}
describe("structured site evidence", () => {
  it("rejects duplicate, unreviewed, insecure, malformed and future records", () => {
    for (const bad of [
      { ...row, key: "site:legalAccess", value: true, reviewed: false },
      { ...row, key: "site:legalAccess", value: true, sourceUrl: "http://example.invalid" },
      { ...row, key: "site:legalAccess", value: true, checkedOn: "2099-01-01" },
      { ...row, key: "site:legalAccess", value: "true" },
      { ...row, key: "site:setbacksFt", value: { front: -1 } },
    ]) expect(() => parseSiteRecord({ ...input(), rows: [bad] }, binding, now)).toThrow();
    const x = input();
    expect(() => parseSiteRecord({ ...x, rows: [x.rows[0], x.rows[0]] }, binding, now)).toThrow();
  });
  it("does not reuse evidence across buyers, revisions or parcels", () => {
    const record = parseSiteRecord(input(), binding, now);
    const base = adaptProperty(property, now);
    for (const other of [{ ...binding, buyerId: "other" }, { ...binding, revision: "other" }, { ...binding, parcelId: "other" }])
      expect(applySiteRecord(base, record, other, now).site).toBeNull();
  });
  it("expires evidence and flags contradictory access", () => {
    const x = input();
    x.rows = x.rows.map(r => r.key === "site:legalAccess" ? { ...r, value: false } : r);
    const record = parseSiteRecord(x, binding, now);
    const base = adaptProperty(property, now);
    expect(applySiteRecord(base, record, binding, now).qualification.findings.legalAccess?.status).toBe("conflicting");
    const old = new Date(Date.now() - 366 * 86400000).toISOString();
    expect(applySiteRecord(base, record, binding, old).site).toBeNull();
    const later = new Date(Date.now() + 366 * 86400000).toISOString();
    expect(applySiteRecord(base, record, binding, later).qualification.findings.legalAccess).toBeUndefined();
  });
  it("connects complete reviewed evidence through saved valuation and still never authorizes a transaction", async () => {
    const geometry = { rings: [[[-86,39],[-86,39.001],[-85.999,39.001],[-85.999,39],[-86,39]]] };
    const fetcher = async () => new Response(JSON.stringify({ features: [{
      attributes: { state_parcel_id: property.assessmentId, county_fips: "18097" }, geometry,
    }] }));
    const { cadastralArea } = await import("./parcel-area.js");
    const acres = cadastralArea({ kind: "parcel", rings: geometry.rings as [number, number][][] })!.acres;
    const subject = { parcelId: binding.parcelId, marketId: "fixture", useClass: "residential", acres, asOf: now };
    const sales = Array.from({ length: 5 }, (_, i) => ({
      parcelId: "comp-" + i, transactionId: "sale-" + i, marketId: "fixture", useClass: "residential",
      soldAt: day, retrievedAt: now, priceCents: 4000000, acres, distanceMiles: 0.5,
      saleType: "closed" as const, armsLength: true, vacant: true, singleParcel: true, sourceUrl: source,
    }));
    const pair = { market: { subject, sales }, criteria: { ...binding, evidenceId: "fixture", status: "criteria_match" as const },
      offerResolved: true, scenario: { parcelId: binding.parcelId, buyerId: binding.buyerId,
        buyerPriceCents: 4000000, buyerPriceBasis: "written_offer" as const, buyerOfferEvidenceId: "offer",
        sellerOfferCents: 2500000, totalCostsCents: 100000, closingCents: null, diligenceCents: null,
        otherCents: null, earnestCents: null, targetNetCents: 200000, reserveCents: 50000 } };
    const record = parseSiteRecord(input(), binding, now);
    const report = await reviewSavedParcel(property, new Set(), fetcher, pair, { record, ...binding });
    expect(report.site?.status).toBe("professional_review");
    expect(report.status).toBe("professional_review");
    expect(report.maximumAcquisitionOfferCents).toBe(3650000);
    expect(report.transactionAuthorized).toBe(false);
    const missing = { ...record, rows: record.rows.filter(r => r.key !== "site:legalAccess") };
    const held = await reviewSavedParcel(property, new Set(), fetcher, pair, { record: missing, ...binding });
    expect(held.status).toBe("research_required");
    expect(held.maximumAcquisitionOfferCents).toBeNull();
    const wrong = await reviewSavedParcel(property, new Set(), fetcher, pair, { record, ...binding, buyerId: "other" });
    expect(wrong.status).toBe("research_required");
  });
});
