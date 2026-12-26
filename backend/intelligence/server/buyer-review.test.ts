// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({ query: vi.fn(), release: vi.fn() }));
vi.mock("../db/index.js", () => ({ pool: { connect: async () => db } }));
vi.mock("./encryption.js", () => ({
  decryptRecord: (p: unknown) => p, encryptRecord: (p: unknown) => p,
}));
import { demandCard, initializeBuyer } from "./buyer-review.js";
import { parseBuyers } from "./matching.js";
import { fingerprint } from "./dispatch.js";
import { today } from "./evidence-policy.js";
const person = { name: "Existing buyer", email: "buyer@example.invalid" };
const rules = { state: "FL", town: "Test", zip: "33935", flCounty: "36", section: "",
  excludedSections: "10", minAcres: "0.25", maxAcres: "", budget: "25000",
  strictBudget: "false", expires: "", notes: "Paved only" };
const input = { buyer: "id", revision: fingerprint(person), rules, source: "Direct buyer email",
  confirmedOn: today(), confirmed: true };
beforeEach(() => {
  db.query.mockReset(); db.release.mockReset();
  db.query.mockImplementation(async (sql: string) => sql.startsWith("SELECT payload")
    ? { rows: [{ payload: person, management_payload: null, lead_status: "new" }] } : { rows: [] });
});
it("attaches reviewed criteria to the existing inquiry and records an audit event", async () => {
  expect(await initializeBuyer(input)).toEqual({ status: "Current" });
  const update = db.query.mock.calls.find(([sql]) => sql.startsWith("UPDATE port_inquiries"));
  expect(update?.[1][1]).toMatchObject({ ...person, buyer: {
    budget: 25000, excludedSections: "10", notes: "Paved only", demandConfirmed: true,
  } });
  expect(db.query.mock.calls.some(([sql]) => sql.includes("demand_review"))).toBe(true);
  expect(db.query.mock.calls.at(-1)?.[0]).toBe("COMMIT");
});
it("rejects changed or restricted inquiries and unconfirmed criteria", async () => {
  await expect(initializeBuyer({ ...input, revision: "old" })).rejects.toThrow();
  await expect(initializeBuyer({ ...input, confirmed: false })).rejects.toThrow();
  expect(db.query.mock.calls.some(([sql]) => sql.startsWith("UPDATE"))).toBe(false);
  db.query.mockImplementation(async (sql: string) => sql.startsWith("SELECT payload")
    ? { rows: [{ payload: person, management_payload: { contact: { doNotContact: true } }, lead_status: "new" }] }
    : { rows: [] });
  await expect(initializeBuyer(input)).rejects.toThrow(/restricted/);
});
it("marks confirmed records without a usable ceiling or area incomplete", () => {
  const b = parseBuyers("name,state,source,demandConfirmed,confirmedOn\nExample,FL,Direct email,true," + today())[0];
  expect(demandCard(b, "id", 0)).toMatchObject({ status: "Incomplete",
    blockers: ["Record the price ceiling", "Record a town or ZIP"] });
});
