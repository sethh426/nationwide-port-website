import { describe, expect, it } from "vitest";
import { buildProductionGuide, savedReviewFor, adverseReview, reviewChanged, type GuideInput } from "./production-guide.js";

const ready: GuideInput = {
  stage: 7, gatePassed: true, gateReason: "Owner response recorded",
  rejected: [], reviewed: true, qualified: true, directInterest: true,
  ownerVerified: true, contactVerified: true, emailVerified: true, decision: "accepted",
  activeOffer: true, dealStage: "contract_review",
};
describe("production guidance", () => {
  it("routes each missing evidence gate to the matching screen", () => {
    const cases: [Partial<GuideInput>, string, string][] = [
      [{ stage: 1, gatePassed: false }, "demand", "buyer-review"],
      [{ stage: 2, gatePassed: false }, "parcel", "facts"],
      [{ stage: 3, gatePassed: false }, "listing", "facts"],
      [{ stage: 4, gatePassed: false }, "sales", "sales"],
      [{ stage: 5, gatePassed: false }, "interest", "facts"],
      [{ stage: 5, gatePassed: false, directInterest: false, ownerVerified: false }, "owner", "facts"],
      [{ stage: 5, gatePassed: false, directInterest: false, contactVerified: false }, "contact", "contact"],
      [{ stage: 6, gatePassed: false }, "math", "facts"],
      [{ gatePassed: false }, "owner", "facts"],
      [{ reviewed: false }, "diligence", "diligence"],
      [{ qualified: false }, "diligence", "diligence"],
      [{ emailVerified: false }, "contact", "contact"],
      [{ directInterest: false }, "response", "economics"],
      [{ decision: "presented" }, "response", "economics"],
      [{ activeOffer: false }, "offer", "economics"],
    ];
    for (const [overrides, id, section] of cases) {
      const result = buildProductionGuide({ ...ready, ...overrides });
      expect(result.next).toMatchObject({ id, section });
    }
  });
  it("never treats a request, a declined pair, or a draft as a closing", () => {
    expect(buildProductionGuide({ ...ready, directInterest: false }).next?.id).toBe("response");
    expect(buildProductionGuide({ ...ready, rejected: ["Seller declined"] }))
      .toMatchObject({ state: "excluded", next: null, blockers: ["Seller declined"] });
    expect(buildProductionGuide({ ...ready, delivery: "created" }).next?.id).toBe("contract");
  });
  it("binds saved reviews to the buyer, revision, site and time", () => {
    const now = Date.now();
    const site = { action: "flow_site", buyer: "b", revision: "r", eventId: "site" };
    const report = { action: "flow_diligence_report", buyer: "b", revision: "r",
      siteId: "site", at: new Date(now - 1000).toISOString(),
      summary: { site: { status: "hold" } } };
    const history = [report, site];
    expect(savedReviewFor(history, "b", "r", now)).toEqual(report.summary);
    expect(savedReviewFor(history, "other", "r", now)).toBeNull();
    expect(savedReviewFor(history, "b", "changed", now)).toBeNull();
    expect(savedReviewFor([{ ...site, eventId: "new" }, ...history], "b", "r", now)).toBeNull();
    expect(reviewChanged(history, "b", "r")).toBe(false);
    expect(reviewChanged([{ ...site, eventId: "new" }, ...history], "b", "r")).toBe(true);
    expect(savedReviewFor(history, "b", "r", now + 8 * 86400000)).toBeNull();
    expect(savedReviewFor(history, "b", "r", now + 8 * 86400000, Infinity)).toEqual(report.summary);
    expect(adverseReview(report.summary)).toBe(true);
    expect(adverseReview({ hazards: { qualification: { concerns: ["wetlands"] } } })).toBe(true);
    expect(adverseReview({ site: { status: "research" } })).toBe(false);
    expect(buildProductionGuide({ ...ready, adverseReview: true }).next?.id).toBe("diligence");
  });
  it("tracks signed transactions even if earlier evidence has aged out", () => {
    expect(buildProductionGuide({ ...ready, stage: 1, gatePassed: false,
      dealStage: "title_review" })).toMatchObject({ state: "transaction", next: { id: "transaction" } });
    expect(buildProductionGuide({ ...ready, dealStage: "closed", reconciled: false }).state).toBe("transaction");
    expect(buildProductionGuide({ ...ready, dealStage: "closed", reconciled: true }))
      .toMatchObject({ state: "closed", next: null });
  });
});
