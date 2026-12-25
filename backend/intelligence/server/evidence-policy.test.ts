// @vitest-environment node
import { it, expect, vi, afterEach } from "vitest";
import {
  recent,
  ownerChecked,
  contactChecked,
  listingChecked,
  today,
  demandState,
} from "./evidence-policy.js";
import { pageCache } from "./page-cache.js";
import { monthlyLimit, ownerIdentity } from "./lookup.js";
import { toPropertyData } from "./property-data-contract.js";
import { parseBuyers } from "./matching.js";
import { demandCard, reviewedBox } from "./buyer-review.js";
vi.mock("../db/index.js", () => ({ pool: {} }));
afterEach(() => vi.unstubAllEnvs());
it("expires on the seventh Eastern midnight and rejects impossible calendar evidence", () => {
  expect(today(new Date("2026-07-01T03:59:59Z"))).toBe("2026-06-30");
  for (const day of ["2026-02-30", "2026-03-02", "2026-02-22", "2026-2-28", ""])
    expect(recent(day, 7, "2026-03-01")).toBe(false);
  expect(recent("2026-02-23", 7, "2026-03-01")).toBe(true);
  expect(listingChecked({ listingSource: "unknown", listingOn: today() })).toBe(
    false,
  );
});
it("does not revive expired, paused or undocumented demand", () => {
  const b = {
    demandConfirmed: true,
    doNotContact: false,
    confirmedOn: "2026-04-01",
  };
  expect(demandState(b, "2026-04-30")).toBe("Current");
  expect(demandState(b, "2026-05-01")).toBe("Reconfirm");
  expect(demandState({ ...b, expires: "2026-04-02" }, "2026-04-03")).toBe(
    "Expired",
  );
  expect(demandState({ ...b, confirmedOn: undefined })).toBe("Reconfirm");
  expect(demandState({ ...b, doNotContact: true })).toBe("Suppressed");
  expect(demandState({ ...b, demandConfirmed: false })).toBe("Paused");
});
it("uses the CSV validator again for edited criteria and rejects stale revisions", () => {
  const [box] = parseBuyers(
    "name,state,source,minAcres,maxAcres\nExample,FL,Record,1,2",
  );
  const card = demandCard(box, "sample", 0);
  const rules = Object.fromEntries(
    Object.entries(card.rules).map(([k, v]) => [k, String(v)]),
  );
  const input = {
    ...card,
    source: "Direct email",
    confirmed: true,
    confirmedOn: today(),
    rules,
  };
  const next = reviewedBox(box, input);
  expect(demandState(next)).toBe("Current");
  expect(() => reviewedBox(next, input)).toThrow(/changed/);
  expect(() =>
    reviewedBox(box, { ...input, rules: { ...rules, minAcres: "3" } }),
  ).toThrow();
  expect(() => reviewedBox(box, { ...input, confirmed: false })).toThrow();
});
it("rejects mismatched ownership and repeated records from the same host", () => {
  const proof = {
    ownerOn: today(),
    ownerSource: "https://a.invalid/book",
    ownerCrossSource: "https://b.invalid/tax",
    ownerRecord: "Test, Seller",
    ownerCrossRecord: "test  seller",
  };
  expect(ownerChecked(proof, "Test Seller")).toBe(true);
  expect(ownerChecked(proof, "Other Seller")).toBe(false);
  expect(
    ownerChecked(
      { ...proof, ownerCrossSource: "https://www.a.invalid/other" },
      "Test Seller",
    ),
  ).toBe(false);
  expect(ownerChecked({ ...proof, ownerOn: "2000-01-01" }, "Test Seller")).toBe(
    false,
  );
});
it("requires every phone and email to be corroborated", () => {
  const c = {
    source: "Direct record",
    crossSource: "Second record",
    verified: true,
    verifiedOn: today(),
    phone: "2025550123",
    crossPhone: "+1 (202) 555-0123",
    email: "test@example.invalid",
    crossEmail: "Test@example.invalid",
  };
  expect(contactChecked(c)).toBe(true);
  for (const patch of [
    { doNotContact: true },
    { crossPhone: "" },
    { crossEmail: "other@example.invalid" },
    { crossSource: c.source },
    { verifiedOn: "2000-01-01" },
  ])
    expect(contactChecked({ ...c, ...patch })).toBe(false);
});
it("collapses equivalent identities and fails closed on invalid budget", () => {
  const owner = {
    firstName: "Test",
    lastName: "Seller",
    city: "Example",
    state: "FL",
  };
  expect(ownerIdentity(owner)).toBe(
    ownerIdentity({ ...owner, firstName: " test " }),
  );
  for (const [value, amount] of [
    ["0", 0],
    ["500", 450],
    ["foo", 0],
    ["050", 50],
    ["-1", 0],
  ] as const) {
    vi.stubEnv("PORT_APIFY_BUDGET_CENTS", value);
    expect(monthlyLimit()).toBe(amount);
  }
});
it("coalesces concurrent pages, isolates changes, evicts, expires and retries failures", async () => {
  let time = 0;
  const cached = pageCache<{ data: number }>(1, 100, () => time);
  const load = vi.fn(async () => ({ data: 1 }));
  const [a, b] = await Promise.all([cached("one", load), cached("one", load)]);
  a.data = 9;
  expect(b.data).toBe(1);
  expect((await cached("one", load)).data).toBe(1);
  expect(load).toHaveBeenCalledTimes(1);
  time = 100;
  await cached("one", load);
  await cached("two", load);
  await cached("one", load);
  expect(load).toHaveBeenCalledTimes(4);
  await expect(
    cached("err", async () => {
      throw Error("outage");
    }),
  ).rejects.toThrow();
  expect(await cached("err", load)).toEqual({ data: 1 });
});
it.each([
  ["IN", "US_COUNTY_FIPS"],
  ["MA", "MA_TOWN"],
  ["FL", "FL_DOR"],
])("normalizes %s without inventing missing data", (state, code) => {
  const reported = (value: unknown) => ({
    value,
    status: "reported",
    sourceUrl: "https://source.invalid",
    retrievedAt: "2025-02-01",
  });
  const result = toPropertyData({
    id: "id",
    state,
    jurisdiction_id: "01",
    assessment_id: "00007",
    evidence: {
      record: {
        zip: reported("01234"),
        section: reported("2"),
        acreage: reported(-1),
        municipality: {
          ...reported("Test"),
          sourceUrl: "http://untrusted.invalid",
        },
      },
    },
  });
  expect(result).toMatchObject({
    jurisdictionCodeSystem: code,
    assessmentId: "00007",
    zip: { value: "01234" },
    section: { value: "2" },
    acreage: { status: "unknown" },
    municipality: { status: "unknown" },
    ownershipVerified: false,
    availabilityVerified: false,
  });
});
