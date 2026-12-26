import { screenPhysical, type Buyer, type Facts } from "../matching.js";

export type ParcelScreen = {
  sourceUrl: string; retrievedAt: string; vintage: number; acres: number;
  address: string; town: string; zip: string; landUseCode: string;
  structureCount: number; landOnly: boolean; addressMatchesSaved: boolean | null;
};

// A county roll can establish physical facts. It cannot establish seller intent,
// title, a buyer offer, or every free-text restriction in a buyer's instructions.
export function candidateFit(
  buyer: { id: string; name: string; index: number; box: Buyer;
    pair?: { seller: string; buyer: string; index: number } | null;
    reviewedMatch?: boolean;
    reviewedFacts?: { state: string; county?: string; apn: string; acres: number | null } | null },
  parcel: { state: string; county: string; assessmentId: string; screen: ParcelScreen | null },
) {
  const s = parcel.screen;
  const facts: Facts = {
    state: parcel.state, flCounty: parcel.state === "FL" && s ? parcel.county : "",
    town: s?.town ?? "", zip: s?.zip ?? "", section: "",
    acres: s?.acres ?? null, apn: s ? parcel.assessmentId : "",
    source: s?.sourceUrl ?? "", checked: s?.retrievedAt ?? "",
    owner: false, offMarket: false,
  };
  const check = screenPhysical(buyer.box, facts);
  if (s?.addressMatchesSaved === false) check.needs.push("Reconcile saved and official addresses");
  if (!s) check.needs.push("Verify the parcel against an official source");
  if (s && !s.landOnly) check.reject.push(
    s.structureCount > 0
      ? "The tax roll reports " + s.structureCount + " building(s); vacant-land eligibility needs verification"
      : "The tax roll does not classify this as vacant land",
  );
  const f = buyer.reviewedFacts;
  const sameReviewedParcel = !!(s && f && f.state === parcel.state &&
    f.apn === parcel.assessmentId && (parcel.state !== "FL" || f.county === parcel.county) &&
    f.acres != null && Math.abs(f.acres - s.acres) <= 0.01);
  const confirmed = !!(s?.landOnly && buyer.reviewedMatch && sameReviewedParcel &&
    !check.reject.length && !check.needs.length);
  if (!confirmed) {
    check.needs.push("Verify current listing status and seller authority");
    check.needs.push("Confirm seller price, costs and buyer ceiling");
    check.needs.push("Review zoning, access, utilities, hazards and title");
    if (buyer.box.notes) check.needs.push("Review additional buyer instructions");
  }
  return {
    buyer: buyer.id, index: buyer.index, name: buyer.name, pair: buyer.pair ?? null,
    status: check.reject.length ? "incompatible" as const : confirmed ? "confirmed" as const : "unverified" as const,
    reasons: check.reasons, needs: [...new Set(check.needs)], reject: check.reject,
  };
}
