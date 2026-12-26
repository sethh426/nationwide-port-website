// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
vi.mock("../db/index.js", () => ({ pool: {} }));
import { pairEvidence, type PairReviewInput } from "./pair-diligence.js";
import { economics } from "./deal-intelligence/economics.js";
import { stressPrice } from "./deal-intelligence/price-stress.js";
import { today } from "./evidence-policy.js";
import { parseBuyers } from "./matching.js";

const buyer = parseBuyers(
  "name,state,town,budget,source,demandConfirmed,confirmedOn\nExample,FL,Town,50000,Direct message,true," + today(),
)[0];
const input: PairReviewInput = {
  parcelId: "candidate", buyerId: "buyer", buyer,
  facts: {
    state: "FL", flCounty: "41", town: "Town", apn: "LOT",
    zip: "", section: "", acres: 1, owner: false, offMarket: false,
    source: "", checked: "", ask: 3000000, costs: 100000,
    target: 200000, reserve: 50000,
    partnerShareBps: 0, partnerShareBasis: "gross_fee",
    partnerShareSource: "Confirmed sole PORT fee", partnerShareOn: today(),
  },
  gate: { exit: 4000000 }, reviewed: false, activeOffer: false,
};

describe("acquisition diligence bridge", () => {
  it("keeps a ceiling hypothetical and leaves missing costs and proof unknown", () => {
    const r = pairEvidence(input);
    expect(r.criteria).toBeNull();
    expect(r.offerResolved).toBe(false);
    expect(r.scenario).toMatchObject({ buyerPriceBasis: "hypothetical", totalCostsCents: 100000 });
    expect(economics(r.scenario)).toMatchObject({ maximumSellerOfferCents: 3650000, upfrontExposureCents: null });
    expect(stressPrice(r.scenario, 1000, 5000).stressed.maximumSellerOfferCents).toBe(3245000);
  });
  it("requires a matching active offer and current criteria review", () => {
    const expires = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const deal = { buyerId: "buyer", buyerOffer: 3900000, offerRef: "Written offer",
      offerOn: today(), offerExpires: expires };
    const r = pairEvidence({ ...input, reviewed: true, reviewId: "review", activeOffer: true, deal });
    expect(r.criteria).toMatchObject({ buyerId: "buyer", parcelId: "candidate", evidenceId: "review" });
    expect(r.scenario.buyerPriceBasis).toBe("written_offer");
    expect(pairEvidence({ ...input, activeOffer: true, deal: { ...deal, buyerId: "other" } }).offerResolved).toBe(false);
    expect(pairEvidence({ ...input, activeOffer: true, deal: { ...deal, offerExpires: "2000-01-01" } }).offerResolved).toBe(false);
  });
  it("rejects cross-parcel market subjects", () => {
    const market = { key: "key", on: today(), range: null, issues: [], source: "", sales: [], digest: "digest",
      subject: { parcelId: "OTHER", acres: 1, marketId: "market", useClass: "residential", asOf: new Date().toISOString() },
      verifiedSales: [] };
    expect(pairEvidence({ ...input, market }).market).toBeUndefined();
  });
});
