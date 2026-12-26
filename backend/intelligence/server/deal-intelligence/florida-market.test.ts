import { it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { reviewSavedParcel } from "./saved-parcel-review.js";
import { toPropertyData } from "../property-data-contract.js";
import { valueLand } from "./valuation.js";
// Replay a subset of actual DOR responses. No network or production fallback.
const data = JSON.parse(readFileSync("docs/florida-sale-sample.json", "utf8"));
const { sample, parcel } = data;
const id = parcel.attributes.PARCEL_ID;
const property = toPropertyData({
  id,
  state: "FL",
  jurisdiction_id: "41",
  assessment_id: id,
  evidence: { record: {} },
});
afterEach(() => vi.useRealTimers());
async function replay(rows: unknown[], partial = false, subject = parcel) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(data.salesFetched));
  const urls: string[] = [];
  const result = await reviewSavedParcel(property, new Set(), async (url) => {
    urls.push(String(url));
    const first = urls.length === 1;
    return Response.json({
      spatialReference: { wkid: 4326 },
      features: first ? [subject] : rows,
      exceededTransferLimit: !first && partial,
    });
  });
  return { result, urls };
}
it("reproduces historical lot quartiles and excludes the subject", async () => {
  const { result: r, urls } = await replay([parcel, ...sample]);
  const subjectUrl = new URL(data.parcelURL);
  subjectUrl.searchParams.set("where", subjectUrl.searchParams.get("where")!.replace(" AND DOR_UC='000'", ""));
  subjectUrl.searchParams.set("outFields", subjectUrl.searchParams.get("outFields") + ",PHY_ADDR1,PHY_CITY,PHY_ZIPCD,S_LEGAL,JV");
  expect(urls).toEqual([subjectUrl.href, data.saleURL]);
  expect(r.valuation?.comps).toHaveLength(18);
  expect(r.valuation?.monthCheck).toMatchObject({
    month: "2026-05",
    trainingCount: 11,
    testCount: 7,
    insidePriorQuartiles: 2,
    priorMedianCents: 4500000,
    medianAbsoluteErrorBps: 644,
  });
  expect(r.parcelValueCents).toBeNull();
  expect(r.valuation?.comps.some((x) => x.parcelId === id)).toBe(false);
  expect(r.valuation?.range).toEqual({
    lowCents: 4162500,
    medianCents: 4500000,
    highCents: 4787500,
  });
  expect(r).toMatchObject({
    geometryStatus: "reported",
    maximumAcquisitionOfferCents: null,
    assignmentMarginCents: null,
    transactionAuthorized: false,
  });
});
it("retains geometry but refuses incomplete, duplicate and sparse samples", async () => {
  for (const { result } of [
    await replay(sample, true),
    await replay([...sample, sample[0]]),
    await replay(sample.slice(0, 4)),
  ]) {
    expect(result.geometryStatus).toBe("reported");
    expect(result.valuation?.range ?? null).toBeNull();
  }
});
it("rejects a substituted subject before market discovery", async () => {
  const { urls, result } = await replay(sample, false, sample[0]);
  expect(urls).toHaveLength(1);
  expect(result.geometryStatus).toBe("unavailable");
});
it("withholds a range when evidence ages or clusters in one month", async () => {
  const { result } = await replay(sample);
  const comps = result.valuation!.comps;
  const subject = {
    parcelId: id,
    marketId: comps[0].marketId,
    useClass: "000",
    basis: "similar_lot" as const,
    acres: parcel.attributes.LND_SQFOOT / 43560,
    asOf: data.salesFetched,
  };
  expect(
    valueLand(
      subject,
      comps.filter((c) => c.soldAt === "2026-05"),
    ).range,
  ).toBeNull();
  expect(valueLand({ ...subject, asOf: "2027-03-01" }, comps).range).toBeNull();
});

it("verifies a mapped parcel without treating a reported building as vacant land", async () => {
  const improved = { ...parcel, attributes: { ...parcel.attributes, NO_BULDNG: 1 } };
  const { result, urls } = await replay([], false, improved);
  expect(urls).toHaveLength(1);
  expect(result.parcelScreen).toMatchObject({ structureCount: 1, landOnly: false });
  expect(result.geometryStatus).toBe("reported");
  expect(result.status).toBe("research_required");
  expect(result.maximumAcquisitionOfferCents).toBeNull();
  expect(result.assignmentMarginCents).toBeNull();
});
it("holds on missing classification or conflicting mapped area", async () => {
  for (const a of [{ NO_BULDNG: null }, { LND_SQFOOT: 1 }]) {
    const subject = { ...parcel, attributes: { ...parcel.attributes, ...a } };
    const { result } = await replay([], false, subject);
    expect(result.parcelScreen).toBeNull();
    expect(result.geometryStatus).toBe("unavailable");
    expect(result.transactionAuthorized).toBe(false);
  }
});
