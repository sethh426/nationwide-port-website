// @vitest-environment node
import { expect, it, vi } from "vitest";
vi.mock("../db/index.js", () => ({ pool: {} }));
vi.mock("./indiana-query.js", () => ({ queryIndiana: vi.fn() }));
vi.mock("./indiana-candidates.js", () => ({ prepareIndianaCandidate: vi.fn() }));
vi.mock("./parcel-store.js", () => ({ addParcels: vi.fn() }));
import { indianaSearchable, validIndianaCounty, saveIndianaSearchPage } from "./indiana-search.js";
import { queryIndiana } from "./indiana-query.js";
import { prepareIndianaCandidate } from "./indiana-candidates.js";
import { addParcels } from "./parcel-store.js";
import { parseBuyers } from "./matching.js";
import { today } from "./evidence-policy.js";
const b = { ...parseBuyers("name,state,source,zip,demandConfirmed,budget\nTest,IN,Direct buyer confirmation,46805,true,50000")[0], confirmedOn: today() };
it("requires current sourced criteria and valid Indiana county", async () => {
  expect(indianaSearchable(b)).toBe(true);
  expect(indianaSearchable({ ...b, demandConfirmed: false })).toBe(false);
  expect(validIndianaCounty("18003")).toBe(true);
  for (const value of ["18000", "18002", "19001", "18185", "18003 OR 1=1"])
    expect(validIndianaCounty(value)).toBe(false);
  await expect(saveIndianaSearchPage(b, "18002", { start: 0, end: 100000 })).rejects.toThrow();
  expect(queryIndiana).not.toHaveBeenCalled();
});
it("requests one ZIP-scoped record and returns an empty final page", async () => {
  vi.mocked(queryIndiana).mockResolvedValue({ records: [], nextOffset: null });
  expect(await saveIndianaSearchPage(b, "18003", { start: 0, end: 100000 }))
    .toEqual({ scanned: 0, added: 0, existing: 0, skipped: [], next: null });
  expect(queryIndiana).toHaveBeenCalledWith("18003", 0, fetch, undefined, true, true, "46805", 1);
});
it("saves only evidence-backed matches and normalizes ZIP+4 for screening", async () => {
  const evidence = (value: unknown) => ({ status: "reported", value,
    sourceUrl: "https://example.invalid/fixture", retrievedAt: "2020-01-01T00:00:00Z" });
  const candidate = { state: "IN", jurisdiction_id: "18003", assessment_id: "fixture",
    evidence: { record: { assessorPropertyId: evidence("fixture"), zip: evidence("46805-1234"),
      acreage: evidence(0.5) } } };
  vi.mocked(queryIndiana).mockResolvedValue({ records: [{}] as any, nextOffset: 1 });
  vi.mocked(prepareIndianaCandidate).mockResolvedValue(candidate as any);
  vi.mocked(addParcels).mockResolvedValue(1);
  expect(await saveIndianaSearchPage(b, "18003", { start: 0, end: 100000 }))
    .toMatchObject({ scanned: 1, added: 1, next: { start: 1, end: 100000 } });
  vi.mocked(addParcels).mockClear();
  vi.mocked(prepareIndianaCandidate).mockResolvedValue({ ...candidate,
    evidence: { record: { ...candidate.evidence.record, acreage: { status: "unknown" } } } } as any);
  expect(await saveIndianaSearchPage(b, "18003", { start: 0, end: 100000 }))
    .toMatchObject({ scanned: 1, added: 0 });
  expect(addParcels).not.toHaveBeenCalled();
});
