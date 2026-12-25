import { pageCache } from "./page-cache.js";
import { addParcels } from "./parcel-store.js";
import { searchFlorida } from "./florida-search.js";
import type { Buyer } from "./matching.js";

const cachedPage = pageCache<Awaited<ReturnType<typeof searchFlorida>>>(
  16,
  10 * 60_000,
);
// A scan writes assessor records only. It never creates a lead, looks up a
// contact or changes an existing parcel, including archived and rejected ones.
export async function saveSearchPage(
  b: Buyer,
  cursor: { start: number; end: number },
) {
  const key = JSON.stringify([
    b.state,
    b.flCounty,
    b.zip,
    b.town,
    b.section,
    b.excludedSections,
    b.minAcres,
    b.maxAcres,
    cursor?.start,
    cursor?.end,
  ]);
  const { candidates, ...report } = await cachedPage(key, () =>
    searchFlorida(b, cursor),
  );
  const added = await addParcels(candidates);
  return { ...report, added, existing: candidates.length - added };
}
