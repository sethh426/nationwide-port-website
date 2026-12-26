import { toPropertyData, normalizedField } from "./property-data-contract.js";
import { screenPhysical, type Buyer, type Facts } from "./matching.js";
import { Hold } from "./lookup.js";
import { fingerprint } from "./dispatch.js";
import { reference } from "./evidence-policy.js";

type Parcel = {
  listingId?: string;
  areaEvidence?: unknown;
  locationEvidence?: { municipality?: unknown; zip?: unknown };
  state: string;
  jurisdiction_id: string;
  assessment_id: string;
  evidence: {
    listedAt?: string;
    record?: Record<string, unknown>;
    jurisdiction?: Record<string, unknown>;
  };
};
export type Saved = Parcel & { id: string };
export type Demand = { id: string; name: string; boxes: Buyer[] };

function label(field: unknown) {
  const v = normalizedField<string>(field, "string");
  return v.status === "reported" ? v.value : "";
}
export function parcelFacts(p: Parcel): Facts {
  const record = toPropertyData({
    ...p,
    id: "id" in p ? String(p.id) : p.assessment_id,
    evidence: p.state === "IN" && (p.areaEvidence || p.locationEvidence)
      ? { ...p.evidence, record: { ...p.evidence.record,
          ...(p.areaEvidence ? { acreage: p.areaEvidence } : {}), ...p.locationEvidence } }
      : p.evidence,
  });
  return {
    state: record.state,
    ...(record.state === "FL" ? { flCounty: record.jurisdictionId } : {}),
    apn: record.assessmentId,
    town:
      record.municipality.status === "reported"
        ? record.municipality.value
        : "",
    zip: record.zip.status === "reported" ? record.zip.value : "",
    section: record.section.status === "reported" ? record.section.value : "",
    acres: record.acreage.status === "reported" ? record.acreage.value : null,
    source: "",
    checked: "",
    owner: false,
    offMarket: false,
  };
}
export function assessParcel(p: Saved, b: Buyer) {
  const facts = parcelFacts(p);
  const result = screenPhysical(b, facts);
  if (p.evidence.listedAt) result.reject.push("Marked publicly listed");
  const r = p.evidence.record;
  if (label(r?.assessorPropertyId) !== p.assessment_id)
    result.needs.push("Verify assessor identity");
  if (p.state === "FL" && label(r?.useCode) !== "000")
    result.needs.push("Verify vacant residential use");
  if (!b.budget) result.needs.push("Verify buyer ceiling");
  if (!reference(b.source)) result.needs.push("Verify buyer confirmation source");
  if (!b.town && !b.zip) result.needs.push("Narrow demand to a town or ZIP");
  if (!["FL", "MA", "IN"].includes(p.state))
    result.needs.push("Owner research unavailable in this state");
  const status = result.reject.length
    ? "Excluded"
    : result.needs.length
      ? "Incomplete"
      : "Check listing";
  return {
    ...result,
    status,
    revision: fingerprint([
      p.id,
      p.listingId,
      p.jurisdiction_id,
      p.evidence,
      facts,
      b,
    ]),
  };
}

// Count one parcel once even if multiple buyers or multiple rows fit it.
// Order by independent buyer identities, never by the size of a budget.
export function parcelQueue(
  parcels: Saved[],
  selected: Demand[],
  filter: string,
  page: number,
  query = "",
) {
  const counts = { "Check listing": 0, Incomplete: 0, Excluded: 0, Listed: 0 };
  if (
    typeof filter !== "string" ||
    typeof query !== "string" ||
    query.length > 150 ||
    (filter !== "All" && !Object.hasOwn(counts, filter)) ||
    !Number.isSafeInteger(page) ||
    page < 0 ||
    page > 5000
  )
    throw new Hold("Invalid parcel page");
  const search = query.toLowerCase().trim();
  const rows = [];
  let comparisons = 0;
  const markets = new Map<
    string,
    { buyer: string; name: string; index: number; box: Buyer }[]
  >();
  for (const b of selected)
    for (const [index, box] of b.boxes.entries()) {
      const list = markets.get(box.state) ?? [];
      list.push({ buyer: b.id, name: b.name, index, box });
      markets.set(box.state, list);
    }
  // Reject oversized unfiltered requests before evaluating thousands of pairs.
  if (!search && parcels.reduce((n, p) => n + (markets.get(p.state)?.length ?? 0), 0) > 50000)
    throw new Hold("Select a buyer to stay under 50,000 parcel comparisons");
  for (const p of parcels) {
    const boxes = markets.get(p.state) ?? [];
    if (!boxes.length && filter !== "All") continue;
    const facts = parcelFacts(p);
    const address = label(p.evidence.record?.siteAddress);
    if (
      search &&
      ![address, facts.apn, facts.town, facts.zip, facts.section].some((x) =>
        x.toLowerCase().includes(search),
      )
    )
      continue;
    if ((comparisons += boxes.length) > 50000)
      throw new Hold("Select a buyer to stay under 50,000 parcel comparisons");
    const checks = boxes.map(({ buyer, name, index, box }) => ({
      buyer,
      name,
      index,
      ...assessParcel(p, box),
      budget: box.budget,
      strict: box.strictBudget,
      notes: !!box.notes,
      conditions: box.notes,
    }));
    const fits = new Set(
      checks.filter((c) => c.status === "Check listing").map((c) => c.buyer),
    ).size;
    const status = p.evidence.listedAt
      ? "Listed"
      : fits
        ? "Check listing"
        : checks.some((c) => c.status === "Incomplete")
          ? "Incomplete"
          : "Excluded";
    counts[status]++;
    if (filter !== "All" && status !== filter) continue;
    checks.sort(
      (a, b) =>
        a.reject.length - b.reject.length ||
        a.needs.length - b.needs.length ||
        a.name.localeCompare(b.name) ||
        a.index - b.index,
    );
    rows.push({
      id: p.id,
      apn: p.assessment_id,
      state: p.state,
      county: facts.flCounty,
      address,
      town: facts.town,
      zip: facts.zip,
      section: facts.section,
      acres: facts.acres,
      fits,
      listedAt: p.evidence.listedAt,
      status,
      checks: checks.slice(0, 5),
      other: Math.max(0, checks.length - 5),
    });
  }
  rows.sort(
    (a, b) =>
      b.fits - a.fits || a.apn.localeCompare(b.apn) || a.id.localeCompare(b.id),
  );
  return {
    counts,
    rows: rows.slice(page * 12, page * 12 + 12),
    total: rows.length,
    comparisons,
  };
}
