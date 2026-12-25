export interface LandSale {
  qualificationCode?: string;
  transactionId: string;
  parcelId: string;
  marketId: string;
  useClass: string;
  soldAt: string;
  priceCents: number;
  acres: number;
  distanceMiles: number;
  saleType: "closed" | "asking" | "pending";
  armsLength: boolean | null;
  vacant: boolean | null;
  singleParcel: boolean | null;
  sourceUrl: string;
  retrievedAt: string;
}
export interface Subject {
  basis?: "similar_lot";
  parcelId: string;
  marketId: string;
  useClass: string;
  acres: number;
  asOf: string;
}
// Reject calendar rollovers instead of letting Date.parse turn February 30 into March.
function saleTime(v: string) {
  if (!/^\d{4}-\d{2}(?:-\d{2}(?:T.*)?)?$/.test(v)) return NaN;
  const day = v.length === 7 ? v + "-01" : v.slice(0, 10);
  if (
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  )
    return NaN;
  return Date.parse(v);
}
function https(s: string) {
  try {
    const u = new URL(s);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
}
// Descriptive split of one roll vintage. It cannot simulate historical data availability.
function monthCheck(comps: LandSale[]) {
  const month = comps[0].soldAt.slice(0, 7);
  const latest = comps.filter((x) => x.soldAt.startsWith(month));
  const earlier = comps.filter((x) => x.soldAt.slice(0, 7) < month);
  if (
    latest.length < 3 ||
    earlier.length < 5 ||
    new Set(earlier.map((x) => x.soldAt.slice(0, 7))).size < 3
  )
    return null;
  const prices = earlier.map((x) => x.priceCents).sort((a, b) => a - b);
  const at = (p: number) => {
    const pos = (prices.length - 1) * p,
      index = Math.floor(pos);
    return (
      prices[index] + (prices[Math.ceil(pos)] - prices[index]) * (pos - index)
    );
  };
  const errors = latest
    .map((x) => Math.abs(x.priceCents - at(0.5)) / x.priceCents)
    .sort((a, b) => a - b);
  return {
    month,
    trainingCount: prices.length,
    testCount: latest.length,
    priorMedianCents: Math.round(at(0.5)),
    insidePriorQuartiles: latest.filter(
      (x) => x.priceCents >= at(0.25) && x.priceCents <= at(0.75),
    ).length,
    medianAbsoluteErrorBps: Math.round(
      5000 *
        (errors[Math.floor((errors.length - 1) / 2)] +
          errors[Math.floor(errors.length / 2)]),
    ),
  };
}
export function valueLand(subject: Subject, sales: readonly LandSale[]) {
  const asOf = Date.parse(subject.asOf);
  if (
    !subject.parcelId.trim() ||
    !subject.marketId.trim() ||
    !subject.useClass.trim() ||
    !Number.isFinite(subject.acres) ||
    subject.acres <= 0 ||
    !Number.isFinite(asOf)
  )
    throw Error("Invalid subject");
  const rejected: { transactionId: string; reason: string }[] = [];
  const groups = new Map<string, LandSale[]>();
  for (const s of sales) {
    const id = s.transactionId.trim().toUpperCase();
    const g = groups.get(id) || [];
    g.push(s);
    groups.set(id, g);
  }
  const accepted: LandSale[] = [];
  for (const group of groups.values()) {
    const s = group[0],
      id = s.transactionId;
    const sold = saleTime(s.soldAt),
      retrieved = saleTime(s.retrievedAt);
    let reason = "";
    if (
      !id.trim() ||
      !s.parcelId.trim() ||
      group.some((x) => JSON.stringify(x) !== JSON.stringify(s))
    )
      reason = "missing or conflicting transaction identity";
    else if (
      s.parcelId.trim().toUpperCase() ===
        subject.parcelId.trim().toUpperCase() ||
      s.marketId !== subject.marketId ||
      s.useClass !== subject.useClass
    )
      reason = "subject or incompatible market/use";
    else if (
      s.saleType !== "closed" ||
      s.armsLength !== true ||
      s.vacant !== true ||
      s.singleParcel !== true
    )
      reason = "not verified comparable sale type";
    else if (
      !Number.isSafeInteger(s.priceCents) ||
      s.priceCents <= 0 ||
      s.priceCents > 100000000000 ||
      !Number.isFinite(s.acres) ||
      s.acres < subject.acres / 2 ||
      s.acres > subject.acres * 2
    )
      reason = "invalid price or incompatible acreage";
    else if (
      subject.basis === "similar_lot" &&
      (Math.abs(s.acres / subject.acres - 1) > 0.15000001 ||
        s.distanceMiles > 1)
    )
      reason = "outside similar lot criteria";
    else if (
      !Number.isFinite(s.distanceMiles) ||
      s.distanceMiles < 0 ||
      s.distanceMiles > 10
    )
      reason = "outside screening radius";
    else if (
      !Number.isFinite(sold) ||
      sold > asOf ||
      asOf - sold > 365 * 86400000 ||
      !Number.isFinite(retrieved) ||
      retrieved < sold ||
      retrieved > asOf ||
      !https(s.sourceUrl)
    )
      reason = "stale or invalid provenance";
    if (reason) rejected.push({ transactionId: id, reason });
    else accepted.push(s);
  }
  const byParcel = new Map<string, LandSale>();
  for (const s of accepted.sort(
    (a, b) =>
      Date.parse(b.soldAt) - Date.parse(a.soldAt) ||
      a.transactionId.localeCompare(b.transactionId),
  )) {
    const key = s.parcelId.trim().toUpperCase();
    if (byParcel.has(key))
      rejected.push({
        transactionId: s.transactionId,
        reason: "repeat parcel",
      });
    else byParcel.set(key, s);
  }
  const comps = [...byParcel.values()];
  const lot = subject.basis === "similar_lot";
  const values = comps
    .map((s) => (lot ? s.priceCents : (s.priceCents / s.acres) * subject.acres))
    .sort((a, b) => a - b);
  const q = (p: number) => {
    const i = (values.length - 1) * p;
    const l = Math.floor(i);
    return Math.round(values[l] + (values[Math.ceil(i)] - values[l]) * (i - l));
  };
  const issues: string[] = [];
  if (values.length < 5) issues.push("Fewer than five independent parcels");
  if (lot && comps.length) {
    if (asOf - Date.parse(comps[0].soldAt) > 270 * 86400000)
      issues.push("No recent sale within 270 days");
    if (new Set(comps.map((x) => x.soldAt.slice(0, 7))).size < 3)
      issues.push("Fewer than three sale months");
    if ((q(0.75) - q(0.25)) / q(0.5) > 0.35)
      issues.push("Wide price dispersion");
  }
  const sufficient =
    !issues.length &&
    values.every(
      (v) => Number.isFinite(v) && v > 0 && v <= Number.MAX_SAFE_INTEGER,
    );
  return {
    parcelId: subject.parcelId,
    monthCheck: lot && sufficient ? monthCheck(comps) : null,
    scope: lot ? "historical_neighborhood_sales" : "acreage_screen",
    status: sufficient ? "preliminary" : "unavailable",
    range: sufficient
      ? { lowCents: q(0.25), medianCents: q(0.5), highCents: q(0.75) }
      : null,
    comps,
    rejected,
    issues,
    method: lot
      ? "Unadjusted similar-lot sale quartiles in USD cents"
      : "unadjusted acreage-scaled empirical quartiles",
    appraisal: false as const,
  };
}
// Thresholds are provisional screening policy, not a validated valuation model.
// Trusted ingestion must verify sale classification, market, use and distance.
