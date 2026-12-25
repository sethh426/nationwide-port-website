import { today } from "./evidence-policy.js";
import { vi, test, expect } from "vitest";
vi.mock("../db/index.js", () => ({ pool: {} }));
vi.mock("./parcel-candidates.js", () => ({ listParcelCandidates: vi.fn() }));
import { parseBuyers, match } from "./matching";
const header =
  "name,source,town,state,minAcres,maxAcres,budget,demandConfirmed,strictBudget,excludedSections";
const csv =
  header +
  '\r\n"Example, Test",verified,Sample,FL,0.23,0.32,20000,true,true,10|11';
const b = { ...parseBuyers(csv)[0], confirmedOn: today() };
const p = {
  state: "FL",
  apn: "example",
  town: "Sample",
  acres: 0.25,
  zip: "",
  section: "9",
  owner: true,
  offMarket: true,
  checked: new Date().toISOString(),
  source: "test",
  ask: 1600000,
  costs: 100000,
};
test("quoted CSV, dollars vs cents and match reasons", () => {
  expect(b.name).toBe("Example, Test");
  expect(match(b, p).status).toBe("Matched");
  expect(match(b, p).reasons.join(" ")).toContain("no buyer offer");
  expect(match(b, { ...p, section: "10" }).reject).toContain(
    "Excluded section 10",
  );
  expect(match(b, { ...p, acres: null }).status).toBe("Review");
  expect(match(b, { ...p, ask: 1900000 }).status).toBe("Excluded");
  expect(match(b, { ...p, offMarket: false }).status).toBe("Review");
  expect(
    match(b, p, {
      sellerPrice: 1600000,
      costs: 100000,
      buyerOffer: 2000000,
      potentialNet: 300000,
      stage: "research",
    }).status,
  ).toBe("Excluded");
});
test("reject malformed records before importing", () => {
  for (const v of [
    csv + "\nbad",
    csv.replace("0.23", "0.45"),
    csv.replace("20000", "=1+1"),
    csv.replace("true", "maybe"),
    csv.replace("town", "town,town"),
  ])
    expect(() => parseBuyers(v)).toThrow();
});


test("identifies the invalid field in the first data row", () => {
  expect(() => parseBuyers(csv.replace("0.23", "0.229568411386593")))
    .toThrow("Buyer row 2 · minAcres");
  expect(() => parseBuyers(csv.replace("20000", "=1+1")))
    .toThrow("Buyer row 2 · Enter the ceiling");
});
