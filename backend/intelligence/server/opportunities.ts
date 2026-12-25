import {
  today,
  recent,
  reference,
  ownerChecked,
  listingChecked,
} from "./evidence-policy.js";
import {
  floridaParcel,
  floridaSales,
} from "./deal-intelligence/florida-market.js";
import { valueLand, type Subject, type LandSale } from "./deal-intelligence/valuation.js";
import { toPropertyData } from "./property-data-contract.js";
import { pageCache } from "./page-cache.js";
import { fingerprint } from "./dispatch.js";
import { Hold } from "./lookup.js";
import type { Facts } from "./matching.js";

// Untrusted form answers may order the inbox or place a hold. They never verify a sale.
export function inquirySignal(
  p: { origin?: string; details?: string },
  created: Date,
) {
  if (p.origin || typeof p.details !== "string") return;
  const header = p.details.split(/^Additional details:/m)[0];
  const read = (key: string) => {
    const lines = header.split(/\r?\n/).filter((x) => x.startsWith(key + ": "));
    return lines.length === 1 ? lines[0].slice(key.length + 2).trim() : "";
  };
  const timing = read("Selling plans");
  const listed = read("Listing status");
  return {
    date: today(created),
    timing: [
      "Ready for an offer",
      "Within 90 days",
      "Exploring options",
    ].includes(timing)
      ? timing
      : "Unspecified",
    listed: ["Listed", "Under contract", "Off market", "Unsure"].includes(
      listed,
    )
      ? listed
      : "Unknown",
    ask: read("Asking price").slice(0, 80),
  };
}
export type Intent = {
  position: "ready" | "open" | "declined" | "request";
  on: string;
  source: string;
  ask?: number;
};
export function recordIntent(f: Facts, previous?: Facts): Intent | undefined {
  const i = f.intent;
  if (!i) {
    if (previous?.intent?.position === "declined") return previous.intent;
    return;
  }
  if (
    i.position !== "declined" &&
    previous?.intent &&
    previous.ask !== f.ask &&
    previous.intent.source === i.source &&
    previous.intent.on === i.on
  )
    throw new Hold(
      "Confirm the changed seller price and record its new reference",
    );
  if (
    !["ready", "open", "declined", "request"].includes(i.position) ||
    !recent(i.on, 30) ||
    !reference(i.source) ||
    (previous?.intent && i.on < previous.intent.on) ||
    (previous?.intent?.position === "declined" &&
      i.position !== "declined" &&
      i.source === previous.intent.source)
  )
    throw new Hold(
      "Record the latest direct seller response, date and reference",
    );
  return {
    position: i.position,
    on: i.on,
    source: i.source.trim(),
    ...(i.position !== "declined" && f.ask ? { ask: f.ask } : {}),
  };
}
export function willing(f: Facts) {
  const i = f.intent;
  return (
    !!i &&
    (i.position === "ready" || i.position === "open") &&
    recent(i.on, 30) &&
    reference(i.source) &&
    i.ask === (f.ask || undefined)
  );
}

export function parcelKey(f: Facts) {
  return JSON.stringify([f.state, f.flCounty || f.county, f.apn, f.acres]);
}
async function readClosedSales(f: Facts, fetcher: typeof fetch) {
  const p = toPropertyData({
    id: f.apn,
    state: f.state,
    jurisdiction_id: f.flCounty!,
    assessment_id: f.apn,
    evidence: {},
  });
  const deadline = AbortSignal.timeout(15000);
  const limited: typeof fetch = (url, init) =>
    fetcher(url, { ...init, signal: deadline });
  const parcel = await floridaParcel(p, limited);
  if (!f.acres || Math.abs(parcel.ft - f.acres * 43560) > 1)
    throw new Hold("Reconcile the recorded lot area with Florida records");
  const market = await floridaSales(p, parcel, limited);
  const v = valueLand(market.subject, market.sales);
  return {
    digest: fingerprint([parcelKey(f), v.comps, v.range]),
    key: parcelKey(f),
    on: today(),
    range: v.range,
    issues: v.issues,
    source: market.audit.sourceUrl,
    subject: market.subject,
    verifiedSales: v.comps,
    sales: v.comps.map(
      ({ parcelId, transactionId, soldAt, priceCents, distanceMiles }) => ({
        parcelId,
        transactionId,
        soldAt,
        priceCents,
        distanceMiles,
      }),
    ),
  };
}
export type ComparableReport = Omit<Awaited<ReturnType<typeof readClosedSales>>, "subject" | "verifiedSales"> & {
  subject?: Subject;
  verifiedSales?: LandSale[];
  origin?: string;
  rejected?: { transactionId: string; reason: string }[];
};
const cache = pageCache<ComparableReport>(16, 600000);
export async function compareSales(f: Facts, fetcher: typeof fetch = fetch) {
  if (
    f.state !== "FL" ||
    !f.apn ||
    !f.acres ||
    !f.flCounty ||
    !/^(1[1-9]|[2-6]\d|7[0-7])$/.test(f.flCounty)
  )
    throw new Hold("Verify Florida county, parcel and area");
  try {
    return await cache(parcelKey(f), () => readClosedSales(f, fetcher));
  } catch (e) {
    if (e instanceof Hold) throw e;
    throw new Hold(
      "Comparable sales could not be verified. No new estimate saved.",
    );
  }
}
type Input = {
  facts: Facts;
  name: string;
  inquiry?: ReturnType<typeof inquirySignal>;
  market?: ComparableReport;
};
export function currentSales(s: Input) {
  return s.market?.key === parcelKey(s.facts) && recent(s.market.on, 30)
    ? s.market
    : undefined;
}
export function opportunity(
  s: Input,
  matched: boolean,
  deal?: { buyerOffer?: number; sellerPrice?: number; costs?: number },
) {
  const f = s.facts,
    i = f.intent,
    report = currentSales(s),
    range = report?.range;
  const fresh = willing(f),
    price = f.ask,
    costs = f.costs;
  const consistent =
    (!deal?.sellerPrice || deal.sellerPrice === price) &&
    (deal?.costs == null || deal.costs === costs);
  const basis = price && costs != null ? price + costs : null;
  const gap = range && basis != null ? range.lowCents - basis : null;
  const spread =
    basis != null && consistent && deal?.buyerOffer
      ? deal.buyerOffer - basis
      : null;
  const verified =
    matched &&
    fresh &&
    consistent &&
    f.owner &&
    ownerChecked(f, s.name) &&
    f.offMarket &&
    listingChecked(f);
  const inbound =
    s.inquiry &&
    recent(s.inquiry.date, 30) &&
    ["Ready for an offer", "Within 90 days"].includes(s.inquiry.timing);
  let tier = 5,
    label = "No current seller signal";
  if (i?.position === "declined") {
    tier = 6;
    label = "Seller declined";
  } else if (
    verified &&
    gap != null &&
    gap > 0 &&
    spread != null &&
    spread > 0
  ) {
    tier = 0;
    label = "Below lower quartile · positive recorded spread";
  } else if (verified && gap != null && gap > 0) {
    tier = 1;
    label = "Below lower quartile · verify buyer offer";
  } else if (fresh) {
    tier = 2;
    label = !consistent
      ? "Reconcile seller price and costs"
      : !verified
        ? "Verify parcel and eligibility"
        : gap == null
          ? "Check closed sales"
          : "No discount to lower quartile";
  } else if (inbound) {
    tier = 3;
    label = "Review inbound request";
  } else if (i || s.inquiry) {
    tier = 4;
    label = "Confirm seller plans";
  }
  return {
    tier,
    label,
    interest: fresh
      ? i!.position === "ready"
        ? "Ready for an offer"
        : "Open to discussion"
      : i?.position === "declined"
        ? "Declined"
        : "Unconfirmed",
    gapCents: verified ? gap : null,
    spreadCents: verified ? spread : null,
    asOf: i?.on ?? s.inquiry?.date ?? "",
  };
}

// Count a record once per source, irrespective of the number of fitting buyer rows.
export function signalCounts(
  records: (Input & { id: string })[],
  discounted: Set<string>,
) {
  const counts = [
    {
      source: "Website inquiries",
      records: 0,
      interested: 0,
      priced: 0,
      discounted: 0,
    },
    {
      source: "Parcel research",
      records: 0,
      interested: 0,
      priced: 0,
      discounted: 0,
    },
  ];
  for (const s of records) {
    const row = counts[s.inquiry ? 0 : 1];
    row.records++;
    if (!willing(s.facts)) continue;
    row.interested++;
    if (s.facts.ask && s.facts.costs != null) row.priced++;
    if (discounted.has(s.id)) row.discounted++;
  }
  return counts;
}
