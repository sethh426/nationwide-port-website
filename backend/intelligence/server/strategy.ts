// One policy for screens, acquisitions, paid reservations and contract review.
import { validShare, portNet, maximumSeller } from "./deal-intelligence/partner-share.js";
import { valueLand, type LandSale } from "./deal-intelligence/valuation.js";
import { type Buyer, type Facts, screenPhysical } from "./matching.js";
import {
  currentSales,
  parcelKey,
  willing,
  type ComparableReport,
  type inquirySignal,
} from "./opportunities.js";
import {
  demandState,
  listingChecked,
  ownerChecked,
  recent,
  reference,
  today,
  dateValid,
} from "./evidence-policy.js";
import { fingerprint } from "./dispatch.js";
import { Hold } from "./lookup.js";

type RecordView = {
  name: string;
  facts: Facts;
  market?: ComparableReport;
  inquiry?: ReturnType<typeof inquirySignal>;
};
export const policyVersion = "opportunity-1";
export const downsideBps = 1000;
const amount = (n: unknown): n is number =>
  typeof n === "number" &&
  Number.isSafeInteger(n) &&
  n >= 0 &&
  n <= 100000000000;
export function identity(f: Facts) {
  const jurisdiction = f.state === "FL" ? f.flCounty : f.county;
  return typeof f.apn === "string" &&
    !!f.apn.trim() &&
    !/^(unknown|n\/?a|tbd|pending|none|unverified)$/i.test(f.apn.trim()) &&
    jurisdiction &&
    typeof jurisdiction === "string" &&
    jurisdiction.trim() &&
    (!f.flCounty || /^(1[1-9]|[2-6]\d|7[0-7])$/.test(f.flCounty))
    ? JSON.stringify([
        f.state,
        jurisdiction.trim().toUpperCase(),
        f.apn.trim().toUpperCase(),
      ])
    : null;
}
export function evidenceRevision(b: Buyer, s: RecordView) {
  return fingerprint([policyVersion, b, s.facts, s.market?.digest ?? null]);
}
export function listingClear(s: RecordView) {
  return (
    s.facts.offMarket &&
    listingChecked(s.facts) &&
    !(
      s.inquiry &&
      ["Listed", "Under contract"].includes(s.inquiry.listed) &&
      s.facts.listingOn! <= s.inquiry.date
    )
  );
}
export function demandReady(b: Buyer) {
  return (
    demandState(b) === "Current" &&
    reference(b.source) &&
    !!b.budget &&
    !!(b.town || b.zip)
  );
}
export function canValue(b: Buyer, s: RecordView) {
  const f = s.facts,
    fit = screenPhysical(b, f);
  return (
    demandReady(b) &&
    !fit.needs.length &&
    !fit.reject.length &&
    !!identity(f) &&
    listingClear(s) &&
    reference(f.source) &&
    recent(f.parcelOn, 30) &&
    f.intent?.position !== "declined"
  );
}
export function sourcedRequest(f: Facts) {
  const i = f.intent;
  return (
    i?.position === "request" &&
    recent(i.on, 30) &&
    reference(i.source) &&
    !!f.ask &&
    i.ask === f.ask
  );
}
export function strategy(b: Buyer, s: RecordView, offer?: number) {
  const f = s.facts,
    market = currentSales(s),
    q1 = market?.range?.lowCents;
  const cap = b.budget
    ? Math.round(b.budget * 100) - (b.strictBudget ? 1 : 0)
    : null;
  const signal = willing(f)
    ? "direct"
    : sourcedRequest(f)
      ? "request"
      : "unknown";
  const fail = (stage: number, reason: string) => ({
    stage,
    reason,
    pass: false,
    signal,
    maxSeller: null as number | null,
    downsideNet: null as number | null,
    exit: null as number | null,
  });
  if (!demandReady(b))
    return fail(1, "Reconfirm area, demand source and ceiling");
  const fit = screenPhysical(b, f);
  if (
    !identity(f) ||
    !reference(f.source) ||
    !recent(f.parcelOn, 30) ||
    fit.needs.length ||
    fit.reject.length
  )
    return fail(
      2,
      "Resolve jurisdiction, parcel evidence within 30 days and buyer fit",
    );
  if (!listingClear(s))
    return fail(3, "Check listing status against two independent sources");
  if (!q1 || !market?.digest)
    return fail(4, "Establish current comparable sales");
  if (signal === "unknown")
    return fail(
      5,
      f.intent?.position === "declined"
        ? "Seller declined"
        : "Record dated owner interest or a documented request for offers",
    );
  if (
    !amount(f.ask) ||
    !f.ask ||
    !amount(f.costs) ||
    !amount(f.target) ||
    !f.target ||
    !amount(f.reserve) ||
    !f.reserve ||
    !reference(f.costSource) ||
    !recent(f.costOn, 30)
  )
    return fail(
      6,
      "Verify the price, dated costs, positive target and reserve",
    );
  if (offer !== undefined && (!amount(offer) || offer <= 0 || offer > cap!))
    return fail(6, "Offer conflicts with buyer ceiling");
  // The lower quartile is a risk screen. It is never represented as a buyer offer.
  const exit = Math.min(q1, cap!, offer ?? Number.MAX_SAFE_INTEGER);
  const stressed = Math.floor((exit * (10000 - downsideBps)) / 10000);
  const share = { bps: f.partnerShareBps!, basis: f.partnerShareBasis! };
  if (!validShare(share) || !reference(f.partnerShareSource) || !recent(f.partnerShareOn, 30))
    return fail(6, "Confirm PORT's partner share and whether it applies before or after costs");
  const maxSeller = maximumSeller(stressed, f.costs, f.target, f.reserve, share);
  const numbers = {
    maxSeller,
    downsideNet: portNet(stressed, f.ask, f.costs, share) - f.reserve,
    exit,
  };
  if (maxSeller === null || f.ask > maxSeller)
    return { ...fail(6, "Downside PORT net after partner share misses target"), ...numbers };
  if (!f.owner || !ownerChecked(f, s.name))
    return {
      ...fail(7, "Corroborate ownership before enrichment"),
      ...numbers,
    };
  return {
    stage: 7,
    pass: true,
    signal,
    reason:
      signal === "direct"
        ? "Owner response recorded"
        : "Prior request only · willingness unconfirmed",
    ...numbers,
  };
}
export function offerCurrent(d: any) {
  return (
    !!d &&
    reference(d.offerRef) &&
    recent(d.offerOn, 30) &&
    dateValid(d.offerExpires) &&
    d.offerExpires >= today() &&
    d.offerOn <= d.offerExpires
  );
}

// Operator uploads raw, separately reviewed closed-sale evidence. Never accept a supplied range.
export function importSales(f: Facts, input: any): ComparableReport {
  if (
    !input ||
    input.checked !== true ||
    !reference(input.marketId) ||
    !reference(input.useClass) ||
    !identity(f) ||
    !f.acres ||
    !Array.isArray(input.sales) ||
    input.sales.length < 1 ||
    input.sales.length > 40
  )
    throw new Hold("Check subject, market, land use and 1–40 comparable rows");
  const sales: LandSale[] = input.sales.map((x: any) => {
    if (
      !x ||
      ![
        "parcelId",
        "transactionId",
        "useClass",
        "marketId",
        "sourceUrl",
        "soldAt",
        "retrievedAt",
      ].every(
        (k) => typeof x[k] === "string" && x[k].trim() && x[k].length <= 600,
      ) ||
      !/^\d{4}-\d\d-\d\d/.test(x.retrievedAt) ||
      !recent(
        x.retrievedAt.slice(0, 10),
        30,
        new Date().toISOString().slice(0, 10),
      )
    )
      throw new Hold("Each sale needs current dated source evidence");
    return {
      parcelId: x.parcelId.trim(),
      transactionId: x.transactionId.trim(),
      marketId: x.marketId,
      useClass: x.useClass,
      soldAt: x.soldAt,
      priceCents: x.priceCents,
      acres: x.acres,
      distanceMiles: x.distanceMiles,
      saleType: x.saleType,
      armsLength: x.armsLength,
      vacant: x.vacant,
      singleParcel: x.singleParcel,
      sourceUrl: x.sourceUrl,
      retrievedAt: x.retrievedAt,
    };
  });
  const subject = {
    parcelId: f.apn,
    acres: f.acres,
    marketId: input.marketId,
    useClass: input.useClass,
    asOf: new Date().toISOString(),
    basis: "similar_lot" as const,
  };
  const v = valueLand(subject, sales);
  const report = {
    key: parcelKey(f),
    on: today(),
    range: v.range,
    issues: v.issues,
    source: v.comps[0]?.sourceUrl ?? "",
    sales: v.comps.map(({ parcelId, transactionId, soldAt, priceCents, distanceMiles }) => ({ parcelId, transactionId, soldAt, priceCents, distanceMiles })),
    subject,
    verifiedSales: v.comps,
    origin: "reviewed_import",
    rejected: v.rejected,
  };
  return { ...report, digest: fingerprint(report) };
}
