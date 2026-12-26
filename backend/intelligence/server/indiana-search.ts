import { demandState, reference } from "./evidence-policy.js";
import { screenPhysical, type Buyer } from "./matching.js";
import { Hold } from "./lookup.js";
import { queryIndiana } from "./indiana-query.js";
import { prepareIndianaCandidate } from "./indiana-candidates.js";
import { parcelFacts } from "./prospects.js";
import { addParcels } from "./parcel-store.js";

export function indianaSearchable(b: Buyer) {
  return b.state === "IN" && demandState(b) === "Current" && reference(b.source) &&
    !!b.budget && /^\d{5}$/.test(b.zip);
}
export function validIndianaCounty(v: unknown): v is string {
  return typeof v === "string" && /^18\d{3}$/.test(v) &&
    Number(v.slice(2)) >= 1 && Number(v.slice(2)) <= 183 && Number(v.slice(2)) % 2 === 1;
}
// One record per page keeps geometry requests bounded. A failed area check is
// held out of the saved queue, and no ownership or contact lookup is performed.
export async function saveIndianaSearchPage(b: Buyer, county: string, cursor: { start: number; end: number }) {
  if (!indianaSearchable(b) || !validIndianaCounty(county) || !cursor ||
      !Number.isSafeInteger(cursor.start) || !Number.isSafeInteger(cursor.end) ||
      cursor.start < 0 || cursor.end !== 100000 || cursor.start > cursor.end)
    throw new Hold("Invalid Indiana search scope");
  const batch = await queryIndiana(county, cursor.start, fetch, undefined, true, true, b.zip, 1);
  const next = batch.nextOffset !== null && batch.nextOffset <= cursor.end
    ? { start: batch.nextOffset, end: cursor.end } : null;
  if (!batch.records.length) return { scanned: 0, added: 0, existing: 0, skipped: [], next };
  const candidate = await prepareIndianaCandidate(batch.records[0]);
  const screen = screenPhysical(b, parcelFacts(candidate));
  if (screen.reject.length || screen.needs.length) {
    const reason = screen.reject[0] ?? screen.needs[0];
    return { scanned: 1, added: 0, existing: 0, skipped: [{ reason, count: 1 }], next };
  }
  const added = await addParcels([candidate]);
  return { scanned: 1, added, existing: 1 - added, skipped: [], next };
}
