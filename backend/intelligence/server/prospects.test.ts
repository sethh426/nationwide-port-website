// @vitest-environment node
import { today } from "./evidence-policy.js";
import { expect, it, vi } from "vitest";
vi.mock("../db/index.js", () => ({ pool: {} }));
import { floridaBounds, searchFlorida, searchable } from "./florida-search.js";
import { portLabelleUnit } from "./florida-fields.js";
import { parcelFacts, parcelQueue, assessParcel } from "./prospects.js";
import { parseBuyers, match } from "./matching.js";
import { screenBuyer } from "./buyer-intelligence.js";

const csv =
  "name,state,source,zip,flCounty,section,excludedSections,demandConfirmed,minAcres,maxAcres,budget,strictBudget\nTest,FL,fixture,33935,36,2|Unit 3|6|8|9,10,true,0.23,0.32,20000,true";
const b = { ...parseBuyers(csv)[0], confirmedOn: today() };
const row = {
  OBJECTID: 3,
  PARCEL_ID: "test",
  CO_NO: 36,
  PHY_ZIPCD: 33935,
  PHY_CITY: "PORT LABELLE",
  DOR_UC: "000",
  NO_BULDNG: 0,
  LND_SQFOOT: 10890,
  S_LEGAL: "Port La Belle Unit 3 Blk 000",
};
const cursor = { start: 1, end: 4000 };
const response = (rows: object[], partial = false) =>
  vi.fn(async () =>
    Response.json({
      features: rows.map((attributes) => ({ attributes })),
      exceededTransferLimit: partial,
    }),
  );
async function candidate() {
  const { candidates } = await searchFlorida(b, cursor, response([row]));
  return { ...candidates[0], id: "p" };
}

it("retains old templates without changing their stored fingerprints", () => {
  const old = parseBuyers("name,source,state\nTest,fixture,FL")[0];
  expect(old).not.toHaveProperty("flCounty");
  expect(searchable(old)).toBe(false);
  for (const change of [
    csv.replace(",36,", ",78,"),
    csv.replace(",FL,", ",IN,"),
    csv.replace("2|Unit", "2||Unit"),
  ])
    expect(() => parseBuyers(change)).toThrow();
});
it("normalizes explicit numeric units without confusing lot and block numbers", () => {
  expect(portLabelleUnit("PORT LA BELLE UNIT 010 BLK 9")).toBe("Unit 10");
  for (const s of [
    "Elsewhere UNIT 3 BLK 10",
    "PORT LABELLE UNIT 1",
    "PORT LABELLE UNIT 3A BLK 12",
    "PORT LABELLE UNIT 3 BLK 1 UNIT 2",
  ])
    expect(portLabelleUnit(s)).toBe("");
});
it("uses the same county and section checks in buyer, seller and strict-cent screens", async () => {
  const p = await candidate();
  const f = {
    ...parcelFacts(p),
    source: "fixture",
    checked: new Date().toISOString(),
    owner: true,
    offMarket: true,
    ask: 1999998,
    costs: 0,
  };
  expect(match(b, f).status).toBe("Matched");
  expect(match(b, { ...f, ask: 1999999 }).status).toBe("Excluded");
  expect(match(b, { ...f, flCounty: "32" }).status).toBe("Excluded");
  expect(match(b, { ...f, flCounty: undefined }).status).toBe("Review");
  expect(match(b, { ...f, section: "" }).status).toBe("Review");
  for (const unit of ["10", "Unit 10", "UNIT #010"]) {
    expect(
      match({ ...b, section: "" }, { ...f, section: unit }).reject,
    ).toContain("Excluded section " + unit);
  }
  expect(screenBuyer(b, p)).toBeNull();
});
it("keeps demand, county, ZIP, cursor and response shape under server control", async () => {
  const mock = response([{ minId: 1, maxId: 4000 }]);
  for (const box of [
    { ...b, demandConfirmed: false },
    { ...b, expires: "2000-01-01" },
    { ...b, doNotContact: true },
    { ...b, zip: "123" },
    { ...b, flCounty: "1 OR 1" },
  ]) {
    await expect(floridaBounds(box, mock)).rejects.toThrow();
  }
  await expect(searchFlorida(b, { start: 0, end: 10 }, mock)).rejects.toThrow();
  expect(mock).not.toHaveBeenCalled();
  expect(await floridaBounds(b, mock)).toEqual(cursor);
  await expect(
    floridaBounds(b, response([{ minId: 1, maxId: 0 }])),
  ).rejects.toThrow();
});
it("short pages, empty windows, and truncation advance without dropping rows", async () => {
  const fetcher = response([row], true);
  const page = await searchFlorida(b, cursor, fetcher);
  expect(page.next).toEqual({ start: 4, end: 4000 });
  const url = new URL(String((fetcher.mock.calls[0] as unknown[])[0]));
  expect(url.searchParams.get("where")).toContain(
    "OBJECTID BETWEEN 1 AND 3000",
  );
  expect(url.searchParams.get("outFields")).not.toMatch(/OWN_|PHONE|EMAIL/);
  expect(parcelFacts(page.candidates[0])).toMatchObject({
    acres: 0.25,
    section: "Unit 3",
    owner: false,
    offMarket: false,
    zip: "33935",
    flCounty: "36",
  });
  expect((await searchFlorida(b, cursor, response([]))).next?.start).toBe(3001);
  expect(
    (await searchFlorida(b, { start: 3001, end: 4000 }, response([]))).next,
  ).toBeNull();
  await expect(searchFlorida(b, cursor, response([], true))).rejects.toThrow();
});
it("discards malformed or ambiguous batches in full", async () => {
  for (const attrs of [
    { OBJECTID: 0 },
    { OBJECTID: 3001 },
    { CO_NO: 32 },
    { DOR_UC: "001" },
    { NO_BULDNG: 1 },
    { LND_SQFOOT: 0 },
    { PHY_ZIPCD: 33936 },
    { PARCEL_ID: "" },
  ])
    await expect(
      searchFlorida(b, cursor, response([{ ...row, ...attrs }])),
    ).rejects.toThrow();
  await expect(
    searchFlorida(b, cursor, response([row, { ...row, OBJECTID: 4 }])),
  ).rejects.toThrow();
  await expect(
    searchFlorida(b, cursor, response([row, row])),
  ).rejects.toThrow();
});
it("keeps unknown units, excluded units and out-of-range areas out of discovery", async () => {
  const scan = await searchFlorida(
    b,
    cursor,
    response([
      row,
      {
        ...row,
        OBJECTID: 4,
        PARCEL_ID: "a",
        S_LEGAL: "PORT LABELLE UNIT 10 BLK 9",
      },
      { ...row, OBJECTID: 5, PARCEL_ID: "b", S_LEGAL: null },
      { ...row, OBJECTID: 6, PARCEL_ID: "c", LND_SQFOOT: 9000 },
    ]),
  );
  expect(scan.candidates).toHaveLength(1);
  expect(scan.skipped.reduce((n, r) => n + r.count, 0)).toBe(3);
});
it("ranks by independent buyers and paginates beyond the original first 50", async () => {
  const p = await candidate(),
    items = Array.from({ length: 65 }, (_, i) => ({ ...p, id: String(i) }));
  const buyers = [
    { name: "A", id: "a", boxes: [b, b] },
    { name: "B", id: "b", boxes: [{ ...b, section: "8" }] },
  ];
  const last = items[64];
  if (p.evidence.record.section.status !== "reported")
    throw Error("Missing fixture section");
  last.evidence = {
    ...p.evidence,
    record: {
      ...p.evidence.record,
      section: { ...p.evidence.record.section, value: "Unit 8" },
    },
  };
  const result = parcelQueue(items, buyers, "Check listing", 0);
  expect(result.rows[0]).toMatchObject({ id: "64", fits: 2 });
  expect(result.rows[1].fits).toBe(1);
  expect(result.total).toBe(65);
  expect(parcelQueue(items, buyers, "Check listing", 5).rows).toHaveLength(5);
  expect(parcelQueue(items, buyers, "Check listing", 0, "unit 8").total).toBe(
    1,
  );
  expect(() => parcelQueue(items, buyers, "all", 0)).toThrow();
  expect(() =>
    parcelQueue(
      items,
      [{ name: "A", id: "a", boxes: Array(800).fill(b) }],
      "Check listing",
      0,
    ),
  ).toThrow();
});
it("rejects dated and missing evidence and binds the review to the inspected record", async () => {
  const p = await candidate();
  expect(assessParcel(p, b).status).toBe("Check listing");
  const changed = {
    ...p,
    evidence: {
      ...p.evidence,
      record: {
        ...p.evidence.record,
        acreage: { status: "unknown", value: 0.25 },
      },
    },
  };
  expect(assessParcel(changed, b).status).toBe("Incomplete");
  expect(assessParcel(changed, b).revision).not.toBe(
    assessParcel(p, b).revision,
  );
  expect(assessParcel(p, { ...b, expires: "2020-01-01" }).status).toBe(
    "Excluded",
  );
});
