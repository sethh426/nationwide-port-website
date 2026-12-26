// @vitest-environment node
import { expect, it, vi } from "vitest";
vi.mock("../db/index.js", () => ({ pool: {} }));
import { today } from "./evidence-policy.js";
import { parseBuyers, type Facts } from "./matching.js";
import { parcelKey } from "./opportunities.js";
import {
  strategy,
  evidenceRevision,
  canValue,
  offerCurrent,
} from "./strategy.js";
import { scorecard } from "./scorecard.js";
import { transition, reconciled } from "./deal-engine.js";
const b = parseBuyers(
  "name,state,town,budget,source,demandConfirmed,confirmedOn\nSample,FL,Example,40000,Direct message,true," +
    today(),
)[0];
const f: Facts = {
  apn: "LOT-01",
  state: "FL",
  flCounty: "41",
  town: "Example",
  zip: "",
  section: "",
  acres: 1.2,
  owner: true,
  offMarket: true,
  listingOn: today(),
  listingSource: "MLS record",
  listingCrossSource: "Owner response",
  listingStatus: "clear",
  ownerSource: "Assessor",
  ownerCrossSource: "Recorder",
  ownerOn: today(),
  ownerRecord: "Test",
  ownerCrossRecord: "Test",
  checked: today(),
  parcelOn: today(),
  source: "Assessor parcel",
  costs: 50000,
  costOn: today(),
  costSource: "Estimated closing",
  ask: 3000000,
  intent: {
    position: "request",
    on: today(),
    source: "Offer request",
    ask: 3000000,
  },
  target: 100000,
  reserve: 50000,
  partnerShareBps: 0, partnerShareBasis: "gross_fee",
  partnerShareSource: "Confirmed sole PORT fee", partnerShareOn: today(),
};
const market = {
  key: parcelKey(f),
  digest: "current",
  on: today(),
  source: "https://example.invalid",
  range: { lowCents: 3700000, medianCents: 4000000, highCents: 4100000 },
  sales: [],
  issues: [],
};
const seller = { name: "Test", facts: f, market };
it("allows preliminary valuation without contact, a quote, intent or title proof", () => {
  const start = {
    ...seller,
    market: undefined,
    facts: {
      ...f,
      owner: false,
      intent: undefined,
      ask: undefined,
      costs: undefined,
    },
  };
  expect(canValue(b, start)).toBe(true);
  expect(strategy(b, start).stage).toBe(4);
});
it.each([
  "hold",
  "withdrawn",
  "expired",
  "unknown",
  "listed",
  "pending",
  "cancelled",
])("never clears %s on the checkbox alone", (listingStatus) => {
  const s = { ...seller, facts: { ...f, listingStatus } };
  expect(canValue(b, s)).toBe(false);
  expect(strategy(b, s).stage).toBe(3);
});
it("screens a priced request without misrepresenting it as a reply", () => {
  expect(strategy(b, seller)).toMatchObject({
    pass: true,
    signal: "request",
    maxSeller: 3130000,
    downsideNet: 230000,
  });
  expect(strategy(b, seller, 3500000)).toMatchObject({
    pass: false,
    stage: 6,
    maxSeller: 2950000,
  });
  expect(strategy(b, seller, 3600000)).toMatchObject({
    pass: true,
    maxSeller: 3040000,
  });
  expect(strategy({ ...b, strictBudget: true }, seller, 4000000).pass).toBe(
    false,
  );
});
it("a single cent can fail minimum margin and missing costs never become zero", () => {
  expect(strategy(b, { ...seller, facts: { ...f, target: 230000 } }).pass).toBe(
    true,
  );
  for (const patch of [
    { target: 230001 },
    { costs: undefined },
    { target: 0 },
    { reserve: 0 },
    { costSource: "unknown" },
    { owner: false },
    { listingCrossSource: "MLS record" },
    { intent: undefined },
    { ask: undefined },
  ])
    expect(strategy(b, { ...seller, facts: { ...f, ...patch } }).pass).toBe(
      false,
    );
});
it("resaving never refreshes missing or expired parcel observations", () => {
  for (const patch of [
    { parcelOn: undefined },
    { parcelOn: "2000-12-30" },
    { parcelOn: "2099-01-01" },
    { apn: "Unknown" },
  ]) {
    const changed = {
      ...seller,
      facts: { ...f, ...patch, checked: new Date().toISOString() },
    };
    expect(canValue(b, changed)).toBe(false);
    expect(strategy(b, changed).stage).toBe(2);
  }
});
it("a changed sale report or criteria invalidates prior review", () => {
  const rev = evidenceRevision(b, seller);
  expect(
    evidenceRevision(b, {
      ...seller,
      market: { ...market, digest: "replaced" },
    }),
  ).not.toBe(rev);
  expect(evidenceRevision({ ...b, budget: 40500 }, seller)).not.toBe(rev);
  expect(strategy({ ...b, demandConfirmed: false }, seller).stage).toBe(1);
  expect(
    strategy(b, { ...seller, market: { ...market, on: "2001-01-01" } }).stage,
  ).toBe(4);
  expect(
    offerCurrent({
      offerRef: "Test",
      offerOn: today(),
      offerExpires: "2020-06-01",
    }),
  ).toBe(false);
});
it("never treats historical charged amounts or agreement signatures as verified settlements", () => {
  expect(reconciled({ stage: "closed", receivedCents: 100 })).toBe(false);
  expect(() =>
    transition({ stage: "research" }, { stage: "closed" }),
  ).toThrow();
});
it("uses distinct mature outreach cohorts, no prior reply credit, no optimistic unknowns", () => {
  const day = 86400000,
    now = day * 50;
  const x = (seller: string, d: number, outcome: string) => ({
    action: "outreach_recorded",
    time: day * d,
    source: "research" as const,
    seller,
    data: { outcome },
  });
  const r = scorecard(
    [
      x("a", 1, "replied"),
      x("a", 2, "sent"),
      x("a", 3, "attempted"),
      x("a", 17, "replied"),
      x("b", 5, "sent"),
      x("b", 6, "connected"),
      x("c", 49, "sent"),
      { ...x("a", 3, "sent"), action: "apify_lookup" },
    ],
    now,
  );
  expect(r.response).toMatchObject({ p: 0.5, numerator: 1, denominator: 2 });
  expect(r.response.low).toBeLessThan(0.1);
  expect(r.response.high).toBeGreaterThan(0.9);
  expect(r.pending).toBe(1);
  expect(r.realized).toBeNull();
  expect(r.costPerQualified).toBeNull();
  expect(r.willingness.p).toBeNull();
});
it("a request is a hypothesis until a later direct response and 30 days of observation", () => {
  const make = (action: string, time: number, data: any) => ({
    seller: "s",
    action,
    time,
    source: "research" as const,
    data,
  });
  const initial = make("flow_review", 10, {
    signal: "request",
    policy: "opportunity-1",
    subject: JSON.stringify(["FL", "41", "LOT-01"]),
  });
  const yes = make("flow_facts", 20, {
    facts: { ...f, intent: { ...f.intent, position: "open" } },
  });
  expect(scorecard([initial, yes], 21).confirmedRequests.p).toBeNull();
  expect(scorecard([initial, yes, initial]).confirmedRequests.p).toBe(1);
  expect(
    scorecard([initial, yes, make("apify_lookup", 30, {})]).costPerQualified,
  ).toBeNull();
  expect(
    scorecard([initial, make("apify_lookup", 30, { actualMicros: 5000 })])
      .costPerQualified,
  ).toBe(0.5);
});

import { budgetState } from "./lookup.js";
it("pauses all starts on billing uncertainty, excessive charges or unresolved cleanup", () => {
  try {
    vi.stubEnv("PORT_APIFY_BUDGET_CENTS", "999");
    vi.stubEnv("PORT_APIFY_BILLING_REVIEWED", "false");
    expect(budgetState([]).availableStarts).toBe(0);
    vi.stubEnv("PORT_APIFY_BILLING_REVIEWED", "true");
    const done = { status: "SUCCEEDED", clean: true, actualMicros: 20000 };
    expect(budgetState([done])).toMatchObject({
      reservedCents: 5,
      knownMicros: 20000,
      availableStarts: 89,
    });
    for (const patch of [
      { actualMicros: null },
      { actualMicros: 50001 },
      { clean: false },
      { status: "Running" },
      { actualMicros: -1 },
    ]) {
      expect(budgetState([{ ...done, ...patch }]).availableStarts).toBe(0);
    }
    expect(budgetState(Array(90).fill(done)).availableStarts).toBe(0);
    const old = { ...done, inWindow: false };
    expect(budgetState([old, done])).toMatchObject({
      reservedCents: 5,
      knownMicros: 20000,
      availableStarts: 89,
    });
    for (const patch of [
      { actualMicros: null },
      { actualMicros: 50001 },
      { clean: false },
      { status: "Unknown start" },
    ]) {
      expect(budgetState([{ ...old, ...patch }]).availableStarts).toBe(0);
    }
  } finally {
    vi.unstubAllEnvs();
  }
});


it("calculates PORT net after the documented partner allocation", () => {
  const shared = { ...seller, facts: { ...f, partnerShareBps: 5000 } };
  expect(strategy(b, shared)).toMatchObject({ pass: false, stage: 6, maxSeller: 2930000 });
  expect(strategy(b, { ...seller, facts: { ...f, partnerShareBps: undefined } }))
    .toMatchObject({ pass: false, stage: 6 });
});
it("reconciles the partner payment once and rejects mismatched settlement allocations", () => {
  const closed = {
    stage: "closed", policy: "opportunity-1", subject: "parcel", signedContract: "Signed purchase",
    assignmentProof: "Signed assignment", titleProof: "Title report", placementProof: "Buyer assignment",
    settlementRef: "Settlement statement", disbursementRef: "Bank receipt", costRef: "Cost ledger",
    closingDate: today(), reconciled: true, statementFee: 1000000, withheld: 500000,
    receivedCents: 500000, actualCosts: 550000, partnerPaidCents: 500000,
    partnerShare: { bps: 5000, basis: "gross_fee" }, partnerShareSource: "Signed split", partnerShareOn: today(),
  };
  expect(reconciled(closed)).toBe(true);
  expect(reconciled({ ...closed, partnerPaidCents: 0 })).toBe(false);
  expect(reconciled({ ...closed, partnerShare: undefined })).toBe(false);
});
it("holds legacy contract reviews without a documented partner allocation", () => {
  const ids = {
    sellerId: "12345678-1234-1234-1234-123456789abc",
    buyerId: "22345678-1234-1234-1234-123456789abc",
  };
  const future = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const old = { ...ids, stage: "contract_review", policy: "opportunity-1", subject: "test parcel",
    titleCompany: "Test title", closingDate: future, offerRef: "Written offer",
    offerOn: today(), offerExpires: future };
  const next = { ...ids, stage: "under_contract", titleCompany: "Test title", closingDate: future,
    evidence: "Milestone record", receivedCents: null, confirmed: true,
    signedContract: "Signed purchase", assignmentProof: "Signed terms", diligenceDue: future };
  expect(() => transition(old, next)).toThrow(/executed purchase rights/);
  expect(transition({ ...old, partnerShare: { bps: 0, basis: "gross_fee" },
    partnerShareSource: "No partner agreement", partnerShareOn: today() }, next).stage).toBe("under_contract");
});
