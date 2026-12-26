// @vitest-environment node
import { expect, it, vi } from "vitest";
vi.mock("../db/index.js", () => ({ pool: {} }));
import { today } from "./evidence-policy.js";
import { parseBuyers } from "./matching.js";
import { searchFlorida } from "./florida-search.js";
import { assessParcel, parcelQueue } from "./prospects.js";
import { demandReady } from "./strategy.js";

const buyer = {
  ...parseBuyers(
    "name,state,source,zip,flCounty,section,excludedSections,demandConfirmed,minAcres,maxAcres,budget\n" +
      "Test buyer,FL,Direct confirmation,33935,36,2|3|6|8|9,10,true,0.23,0.32,20000",
  )[0],
  confirmedOn: today(),
};
async function parcel() {
  const fetcher: typeof fetch = async () => Response.json({
    features: [{ attributes: {
      OBJECTID: 3, PARCEL_ID: "test-parcel", CO_NO: 36, PHY_ZIPCD: 33935,
      PHY_CITY: "PORT LABELLE", DOR_UC: "000", NO_BULDNG: 0,
      LND_SQFOOT: 10890, S_LEGAL: "Port La Belle Unit 3 Blk 000",
    } }],
  });
  const result = await searchFlorida(buyer, { start: 1, end: 4000 }, fetcher);
  return { ...result.candidates[0], id: "parcel" };
}

it("holds a parcel when buyer confirmation has no usable source", async () => {
  const p = await parcel();
  const missingSource = { ...buyer, source: "unknown" };
  expect(demandReady(missingSource)).toBe(false);
  expect(assessParcel(p, missingSource)).toMatchObject({
    status: "Incomplete",
    needs: expect.arrayContaining(["Verify buyer confirmation source"]),
  });
  expect(parcelQueue([p], [{ id: "buyer", name: buyer.name, boxes: [missingSource] }],
    "Check listing", 0).total).toBe(0);
});

it("binds parcel review to the selected criteria and changes revision when restrictions change", async () => {
  const p = await parcel();
  const original = assessParcel(p, buyer);
  expect(original.status).toBe("Check listing");
  const excluded = { ...buyer, excludedSections: "3|10" };
  const changed = assessParcel(p, excluded);
  expect(changed.status).toBe("Excluded");
  expect(changed.revision).not.toBe(original.revision);
  const queue = parcelQueue([p], [{ id: "buyer", name: buyer.name, boxes: [excluded] }], "All", 0);
  expect(queue.rows[0]).toMatchObject({
    fits: 0, status: "Excluded",
    checks: [expect.objectContaining({ buyer: "buyer", index: 0, status: "Excluded" })],
  });
});
