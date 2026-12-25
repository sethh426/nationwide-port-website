// @vitest-environment node
import { it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import {
  signalCounts,
  inquirySignal,
  recordIntent,
  willing,
  compareSales,
  opportunity,
  currentSales,
} from "./opportunities.js";
import type { Facts } from "./matching.js";
import { today } from "./evidence-policy.js";
vi.mock("../db/index.js", () => ({ pool: {} }));
afterEach(() => vi.useRealTimers());
const data = JSON.parse(readFileSync("docs/florida-sale-sample.json", "utf8"));
const facts = (): Facts => ({
  apn: data.parcel.attributes.PARCEL_ID,
  acres: data.parcel.attributes.LND_SQFOOT / 43560,
  state: "FL",
  town: "Example",
  flCounty: "41",
  zip: "",
  section: "",
  offMarket: true,
  listingOn: today(),
  listingStatus: "clear",
  listingCrossSource: "Independent search",
  listingSource: "Search record",
  owner: true,
  ownerOn: today(),
  ownerRecord: "Test",
  ownerCrossRecord: "Test",
  ownerSource: "Record one",
  ownerCrossSource: "Record two",
  source: "Record",
  checked: today(),
  ask: 4000000,
  costs: 50000,
  intent: {
    position: "ready",
    on: today(),
    source: "Direct reply",
    ask: 4000000,
  },
});
it("prioritizes an inbound request for verification without inferring intent or a discount", () => {
  const f = facts();
  delete f.intent;
  const inquiry = inquirySignal(
    {
      details:
        "Asking price: 1000\nSelling plans: Ready for an offer\nListing status: Off market\nAdditional details: ignored\nListing status: Listed",
    },
    new Date(),
  );
  expect(inquiry?.listed).toBe("Off market");
  expect(opportunity({ facts: f, inquiry, name: "Test" }, false)).toMatchObject(
    { tier: 3, gapCents: null, interest: "Unconfirmed" },
  );
  expect(
    inquirySignal(
      {
        origin: "parcel_research",
        details: "Selling plans: Ready for an offer",
      },
      new Date(),
    ),
  ).toBeUndefined();
  expect(
    inquirySignal(
      {
        details: "Additional details: test\nSelling plans: Ready for an offer",
      },
      new Date(),
    )?.timing,
  ).toBe("Unspecified");
  expect(opportunity({ facts: f, name: "Test" }, true).tier).toBe(5);
});
it("holds stale interest and keeps refusals until newer direct evidence", () => {
  const f = facts(),
    declined = {
      ...f,
      intent: { ...f.intent!, position: "declined" as const },
    };
  expect(willing({ ...f, intent: { ...f.intent!, on: "2001-01-01" } })).toBe(
    false,
  );
  expect(willing({ ...f, ask: 1 })).toBe(false);
  expect(recordIntent({ ...f, intent: undefined }, declined)).toEqual(
    declined.intent,
  );
  expect(() => recordIntent(f, declined)).toThrow();
  expect(opportunity({ facts: declined, name: "Test" }, true).tier).toBe(6);
  expect(() =>
    recordIntent({ ...f, intent: { ...f.intent!, source: "unknown" } }),
  ).toThrow();
});
it("replays local Florida sale evidence and separates discount headroom from the buyer spread", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(data.salesFetched));
  const f = facts();
  const replay = vi.fn(async () =>
    Response.json({
      spatialReference: { wkid: 4326 },
      features:
        replay.mock.calls.length === 1
          ? [data.parcel]
          : [data.parcel, ...data.sample],
    }),
  );
  const market = await compareSales(f, replay);
  const s = { name: "Test", facts: f, market };
  expect(market.sales).toHaveLength(18);
  expect(opportunity(s, true)).toMatchObject({
    tier: 1,
    gapCents: 112500,
    spreadCents: null,
  });
  expect(opportunity(s, true, { buyerOffer: 4100000 })).toMatchObject({
    tier: 0,
    gapCents: 112500,
    spreadCents: 50000,
  });
  expect(opportunity(s, false, { buyerOffer: 4200000 }).gapCents).toBeNull();
  expect(
    opportunity(s, true, { buyerOffer: 4200000, sellerPrice: 3900000 })
      .gapCents,
  ).toBeNull();
  expect(
    opportunity({ ...s, facts: { ...f, costs: 162500 } }, true),
  ).toMatchObject({ tier: 2, gapCents: 0 });
  expect(
    opportunity({ ...s, facts: { ...f, costs: undefined } }, true).gapCents,
  ).toBeNull();
  expect(
    currentSales({ ...s, facts: { ...f, apn: "changed" } }),
  ).toBeUndefined();
  expect(
    currentSales({ ...s, market: { ...market, on: "2001-01-01" } }),
  ).toBeUndefined();
  expect((await compareSales(f, replay)).range).toEqual(market.range);
  expect(replay).toHaveBeenCalledTimes(2);
});

it("separates inbound interest from county records and counts each record once", () => {
  const records = [
    {
      id: "1",
      name: "Test",
      facts: facts(),
      inquiry: inquirySignal(
        { details: "Selling plans: Ready for an offer" },
        new Date(),
      ),
    },
    { id: "2", name: "Test", facts: { ...facts(), intent: undefined } },
  ];
  const [web, research] = signalCounts(records, new Set(["1", "1"]));
  expect(web).toMatchObject({
    records: 1,
    interested: 1,
    priced: 1,
    discounted: 1,
  });
  expect(research).toMatchObject({
    records: 1,
    interested: 0,
    priced: 0,
    discounted: 0,
  });
});
it("requires a new reference for an edited seller quote", () => {
  const old = facts(),
    changed = { ...old, ask: old.ask! + 1 };
  expect(() => recordIntent(changed, old)).toThrow(/price/);
});
