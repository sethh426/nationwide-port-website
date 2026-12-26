// Bridge only server-resolved acquisition records into the diligence review.
import type { Buyer, Facts } from "./matching.js";
import type { ComparableReport } from "./opportunities.js";
import { demandReady, offerCurrent } from "./strategy.js";
import { validShare } from "./deal-intelligence/partner-share.js";
import { reference, recent } from "./evidence-policy.js";
import type { SavedPairEvidence } from "./deal-intelligence/saved-parcel-review.js";

export interface PairReviewInput {
  parcelId: string;
  buyerId: string;
  buyer: Buyer;
  facts: Facts;
  market?: ComparableReport;
  gate: { exit: number | null };
  reviewed: boolean;
  reviewId?: string;
  activeOffer: boolean;
  deal?: {
    buyerId?: string;
    buyerOffer?: number;
    offerRef?: string;
    offerOn?: string;
    offerExpires?: string;
  };
}
export function pairEvidence(input: PairReviewInput): SavedPairEvidence {
  const { parcelId, buyerId, buyer, facts, market, gate, deal } = input;
  if (!parcelId || !buyerId || !facts.apn) throw Error("Missing pair identity");
  const documented = input.activeOffer && deal?.buyerId === buyerId &&
    offerCurrent(deal) && Number.isSafeInteger(deal.buyerOffer) &&
    (deal.buyerOffer ?? 0) > 0 && !!deal.offerRef;
  const subject = market?.subject;
  const boundMarket = subject && market?.verifiedSales &&
    subject.parcelId === facts.apn && subject.acres === facts.acres
    ? {
        subject: { ...subject, parcelId },
        sales: market.verifiedSales.filter(s => s.parcelId !== facts.apn),
      }
    : undefined;
  const share = { bps: facts.partnerShareBps!, basis: facts.partnerShareBasis! };
  return {
    scenario: {
      partnerShare: validShare(share) && reference(facts.partnerShareSource) && recent(facts.partnerShareOn, 30) ? share : null,
      parcelId, buyerId,
      buyerPriceCents: documented ? deal!.buyerOffer! : gate.exit,
      buyerPriceBasis: documented ? "written_offer" : "hypothetical",
      ...(documented ? { buyerOfferEvidenceId: deal!.offerRef } : {}),
      sellerOfferCents: facts.ask ?? null,
      closingCents: null, diligenceCents: null, otherCents: null,
      totalCostsCents: facts.costs ?? null,
      earnestCents: null,
      targetNetCents: facts.target ?? null,
      reserveCents: facts.reserve ?? null,
    },
    criteria: demandReady(buyer) && input.reviewed && input.reviewId
      ? { buyerId, parcelId, evidenceId: input.reviewId, status: "criteria_match" }
      : null,
    offerResolved: !!documented,
    market: boundMarket,
  };
}
