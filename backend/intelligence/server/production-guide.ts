// Read-only guidance derived from the same evidence gates as the acquisition pipeline.
export type GuideSection = "buyer-review" | "facts" | "sales" | "diligence" | "contact" | "economics" | "contract" | "transaction";
export type GuideInput = {
  stage: number;
  gatePassed: boolean;
  gateReason: string;
  rejected: string[];
  reviewed: boolean;
  qualified: boolean;
  directInterest: boolean;
  ownerVerified: boolean;
  contactVerified: boolean;
  emailVerified: boolean;
  decision?: string;
  activeOffer: boolean;
  dealStage?: string;
  reconciled?: boolean;
  delivery?: string;
  adverseReview?: boolean;
};
type Step = { id: string; title: string; section: GuideSection; instruction: string };
const steps: Step[] = [
  { id: "demand", title: "Confirm buyer criteria", section: "buyer-review", instruction: "Reconfirm the buyer's area, restrictions and budget before evaluating parcels." },
  { id: "parcel", title: "Verify the parcel", section: "facts", instruction: "Match the parcel ID, jurisdiction, acreage and current source to the buyer's requirements." },
  { id: "listing", title: "Check off-market status", section: "facts", instruction: "Check two independent listing sources within seven days. A tax record alone does not establish off-market status." },
  { id: "sales", title: "Verify comparable sales", section: "sales", instruction: "Use recent, similar closed sales. Leave value unknown if the evidence is insufficient." },
  { id: "interest", title: "Verify seller intent", section: "facts", instruction: "Record a dated owner response or documented request for an offer. An expired listing alone does not establish interest." },
  { id: "math", title: "Check deal economics", section: "facts", instruction: "Record the seller's price, sourced costs, required profit and reserve. Review the downside calculation before proceeding." },
  { id: "owner", title: "Corroborate ownership", section: "facts", instruction: "Match the owner to two independent current records and verify authority for entities or trusts." },
  { id: "diligence", title: "Review property and buyer diligence", section: "diligence", instruction: "Review access, zoning, utilities, hazards, buyer restrictions and permitted use. Record the evidence." },
  { id: "contact", title: "Verify owner contact", section: "contact", instruction: "Corroborate an authorized contact channel against independent evidence. Respect opt-outs and lookup limits." },
  { id: "response", title: "Confirm seller interest and buyer response", section: "economics", instruction: "Confirm current seller interest, then record the buyer's parcel-specific presentation and response." },
  { id: "offer", title: "Verify written offer and net", section: "economics", instruction: "Record the current written buyer offer, title, funding, assignment rights and costs. Recheck downside net." },
  { id: "contract", title: "Review seller contract", section: "contract", instruction: "Review agreed terms and recipient. Create an unsent draft first; sending requires explicit approval and an enabled provider." },
  { id: "transaction", title: "Track title and closing", section: "transaction", instruction: "Record signed agreements, title clearance and funding. Reconcile the settlement statement and disbursement before marking closed." },
];
export function buildProductionGuide(input: GuideInput) {
  const transaction = ["under_contract", "title_review", "closing_scheduled", "closed"].includes(input.dealStage ?? "");
  const checks = [
    input.stage >= 2, input.stage >= 3, input.stage >= 4, input.stage >= 5,
    input.stage >= 6, input.stage >= 7, input.gatePassed,
    input.reviewed && input.qualified && !input.adverseReview, input.contactVerified && input.emailVerified,
    input.directInterest && input.decision === "accepted",
    input.activeOffer, transaction, input.dealStage === "closed" && input.reconciled === true,
  ];
  const completed = checks.filter(Boolean).length;
  if (input.dealStage === "cancelled" || (!transaction && input.rejected.length)) {
    return { state: "excluded" as const, completed, total: steps.length, next: null,
      blockers: input.rejected.length ? input.rejected : ["Transaction cancelled"], steps: [] };
  }
  if (checks[checks.length - 1]) {
    return { state: "closed" as const, completed, total: steps.length, next: null, blockers: [], steps: [] };
  }
  // After signing, track the transaction even when pre-contract evidence has aged out.
  let index = transaction ? steps.length - 1 : checks.findIndex(x => !x);
  // A missing seller response can require a free, permitted contact review first.
  // Do not imply that a request or an owner response has already been obtained.
  if (!transaction && input.stage === 5 && !input.directInterest) {
    if (!input.ownerVerified) index = 6;
    else if (!input.contactVerified) index = 8;
  }
  const next = steps[index] ?? steps[steps.length - 1];
  const blockers = input.gatePassed ? [] : [input.gateReason];
  return {
    state: transaction ? "transaction" as const : "in_progress" as const,
    completed, total: steps.length, next,
    blockers,
    steps: steps.map((step, i) => ({ ...step, complete: checks[i] })),
    note: input.delivery ? "Delivery recorded · verify status in DocuSign" : undefined,
  };
}

// A stored report applies only to the exact current buyer, evidence and site record.
export function savedReviewFor(history: any[], buyer: string, revision: string, now = Date.now(), maxAgeDays = 7) {
  const site = history.find(x => x.action === "flow_site" && x.buyer === buyer);
  const review = history.find(x => x.action === "flow_diligence_report" &&
    x.buyer === buyer && x.revision === revision &&
    x.siteId === (site?.revision === revision ? site.eventId : null));
  if (!review) return null;
  const age = now - new Date(review.at).getTime();
  return Number.isFinite(age) && age >= 0 && age < maxAgeDays * 86400000 ? review.summary ?? null : null;
}
export function adverseReview(summary: any) {
  return summary?.site?.status === "hold" ||
    summary?.hazards?.qualification?.status === "on_hold" ||
    !!summary?.hazards?.qualification?.concerns?.length;
}

// Once a review has been run, changed site evidence requires a fresh screen.
export function reviewChanged(history: any[], buyer: string, revision: string) {
  return history.some(x => x.action === "flow_diligence_report" &&
    x.buyer === buyer && x.revision === revision) &&
    !savedReviewFor(history, buyer, revision, Date.now(), Infinity);
}
