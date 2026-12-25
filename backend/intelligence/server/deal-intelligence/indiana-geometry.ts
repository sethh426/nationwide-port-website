import { cadastralArea } from "./parcel-area.js";
import type { ParcelGeometry } from "./hazard-qualification.js";

const endpoint = "https://gisdata.in.gov/server/rest/services/Hosted/Parcel_Boundaries_of_Indiana_2025/FeatureServer/0/query";

export async function indianaGeometry(
  jurisdiction: string, assessment: string, parcelId: string, fetcher: typeof fetch = fetch,
) {
  if (!/^18\d{3}$/.test(jurisdiction) || !/^[0-9]{18}$/.test(assessment) || !parcelId) return null;
  try {
    const url = new URL(endpoint);
    url.search = new URLSearchParams({
      f: "json", where: "county_fips = '" + jurisdiction + "' AND state_parcel_id = '" + assessment + "'",
      outFields: "state_parcel_id,county_fips", returnGeometry: "true", outSR: "4326", resultRecordCount: "2",
    }).toString();
    const response = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(12000) });
    if (!response.ok || !response.body) return null;
    const reader = response.body.getReader(), chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if ((size += value.length) > 1000000) return null;
        chunks.push(value);
      }
    } finally { await reader.cancel(); }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const row = data.features?.[0];
    if (data.error || data.exceededTransferLimit || data.features?.length !== 1 ||
        row.attributes?.state_parcel_id !== assessment || String(row.attributes?.county_fips) !== jurisdiction ||
        !Array.isArray(row.geometry?.rings)) return null;
    const geometry: ParcelGeometry = { parcelId, geometry: { kind: "parcel", rings: row.geometry.rings } };
    const area = cadastralArea(geometry.geometry);
    if (!area) return null;
    return { geometry, area, sourceUrl: url.href, retrievedAt: new Date().toISOString(), vintage: "2025" };
  } catch { return null; }
}
