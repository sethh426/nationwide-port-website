import { cadastralArea } from "./parcel-area.js";
import type { ParcelGeometry } from "./hazard-qualification.js";

// Hernando County's public GIS and County GeoHub services. No owner fields are requested.
const county = "https://services2.arcgis.com/x5zvhhxfUuRDntRe/arcgis/rest/services";
const zoning = "https://services6.arcgis.com/HIgwINUB3SYLTb14/arcgis/rest/services/LDC_HC_2026_WFL1/FeatureServer/6";
const parcelLayer = county + "/NewPropSearch/FeatureServer/6";
const listings = county + "/Stellar_MLS_Listings_view/FeatureServer/0";
const canonical = (s: string) => s.toUpperCase().replace(/[ -]/g, "");
export function hernandoId(id: string) {
  const m = /^(R)(\d{2})(\d{3})(\d{2})(\d{4})(\d{4})(\d{4})$/.exec(canonical(id));
  return m ? m[1] + m.slice(2).join(" ") : null;
}
async function query(layer: string, fields: string, params: Record<string, string>, fetcher: typeof fetch) {
  const response = await fetcher(layer + "/query", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({ f: "json", outFields: fields, returnGeometry: "false", ...params }),
  });
  if (!response.ok || !response.body) throw Error("County service unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.length) > 4000000) throw Error("County response limit");
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  const d = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (d.error || d.exceededTransferLimit || !Array.isArray(d.features))
    throw Error("Incomplete county response");
  return d;
}
export async function hernandoParcel(id: string, candidateId: string, fetcher: typeof fetch) {
  const apn = hernandoId(id);
  if (!apn) return null;
  const d = await query(parcelLayer, "PARCEL_NUMBER,PARCEL_KEY,LAND_SQFT,STRUCTURE_COUNT,LAST_CAMA_UPDATE",
    { where: "PARCEL_NUMBER = '" + apn + "'", returnGeometry: "true", outSR: "4326", resultRecordCount: "2" }, fetcher);
  const row = d.features[0], a = row?.attributes;
  if (d.features.length !== 1 || canonical(String(a?.PARCEL_NUMBER)) !== canonical(apn) ||
      a.STRUCTURE_COUNT !== 0 || !Number.isFinite(a.LAND_SQFT) || a.LAND_SQFT <= 0 ||
      (d.spatialReference?.latestWkid ?? d.spatialReference?.wkid) !== 4326 ||
      !Array.isArray(row.geometry?.rings)) return null;
  const geometry: ParcelGeometry = { parcelId: candidateId, geometry: { kind: "parcel", rings: row.geometry.rings } };
  const area = cadastralArea(geometry.geometry);
  if (!area || Math.abs(area.squareFeet / a.LAND_SQFT - 1) > .1) return null;
  return { apn, key: String(a.PARCEL_KEY), squareFeet: a.LAND_SQFT as number, geometry, area,
    sourceUrl: parcelLayer, retrievedAt: new Date().toISOString(),
    countyUpdatedAt: typeof a.LAST_CAMA_UPDATE === "number" && Number.isFinite(a.LAST_CAMA_UPDATE)
      ? new Date(a.LAST_CAMA_UPDATE).toISOString() : null };
}
type CountyParcel = NonNullable<Awaited<ReturnType<typeof hernandoParcel>>>;
export async function hernandoContext(p: CountyParcel, fetcher: typeof fetch) {
  const points = p.geometry.geometry.kind === "parcel" ? p.geometry.geometry.rings.flat() : [];
  if (!points.length) throw Error("Missing county geometry");
  const xs = points.map(x => x[0]), ys = points.map(x => x[1]);
  const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
  const envelope = { xmin: xmin - .0001, xmax: xmax + .0001, ymin: ymin - .0001, ymax: ymax + .0001,
    spatialReference: { wkid: 4326 } };
  const at = new Date().toISOString();
  const listingCheck = async () => {
    try {
      const apn = p.apn, compact = canonical(apn);
      const [byId, nearby] = await Promise.all([
        query(listings, "ParcelNumber,Status,ListPrice",
          { where: "ParcelNumber IN ('" + apn + "','" + compact + "')", resultRecordCount: "100" }, fetcher),
        query(listings, "ParcelNumber,Status,ListPrice",
          { where: "1=1", geometry: JSON.stringify(envelope), geometryType: "esriGeometryEnvelope", inSR: "4326",
            spatialRel: "esriSpatialRelIntersects", resultRecordCount: "100" }, fetcher),
      ]);
      const all = [...byId.features, ...nearby.features];
      const exact = all.filter((x: any) => canonical(String(x.attributes?.ParcelNumber ?? "")) === compact);
      const ambiguous = nearby.features.some((x: any) => !x.attributes?.ParcelNumber);
      return { status: exact.length ? "active_match" as const : ambiguous ? "possible_match" as const : "no_match_in_feed" as const,
        sourceUrl: listings, checkedAt: at, statuses: exact.map((x: any) => String(x.attributes.Status)).slice(0, 5) };
    } catch { return { status: "unavailable" as const, sourceUrl: listings, checkedAt: at, statuses: [] }; }
  };
  const zoneCheck = async () => {
    try {
      if (!/^\d{1,10}$/.test(p.key)) throw Error("Missing county key");
      const d = await query(zoning, "KEY_NUMBER,ZONING,ZONE_NOTES,MinLotArea_1,MinLotWidth_1,SpecialRegulations_1",
        { where: "KEY_NUMBER = " + p.key, resultRecordCount: "2" }, fetcher);
      const a = d.features[0]?.attributes;
      if (d.features.length !== 1 || String(a?.KEY_NUMBER) !== p.key || typeof a.ZONING !== "string")
        throw Error("Ambiguous zoning");
      return { status: "reported" as const, district: a.ZONING, notes: a.ZONE_NOTES ?? null,
        minimumLotArea: a.MinLotArea_1 ?? null, minimumWidth: a.MinLotWidth_1 ?? null,
        specialRegulations: a.SpecialRegulations_1 ?? null, sourceUrl: zoning, checkedAt: at };
    } catch { return { status: "unavailable" as const, district: null, sourceUrl: zoning, checkedAt: at }; }
  };
  // Sales are leads for deed and comparability review. County qualification codes alone do not verify a comparable.
  const saleCheck = async () => {
    const year = new Date().getUTCFullYear(), layers: Record<number, number> = { 2026: 1, 2025: 11, 2024: 10 };
    if (!layers[year] || !layers[year - 1]) return { status: "unavailable" as const, rows: [] };
    const lon = (xmin + xmax) / 2, lat = (ymin + ymax) / 2;
    const box = [lon - .0084, lat - .0059, lon + .0084, lat + .0059].join(",");
    try {
      const all = await Promise.all([year, year - 1].map(async y => {
        const layer = county + "/SalesByYear/FeatureServer/" + layers[y];
        const d = await query(layer, "PARCEL_NUMBER,LAND_SQFT,STRUCTURE_COUNT,LSALE_DATE,LSALE_PRICE,LSALE_QUALCD,LSALE_VORICD,LSALE_ORBOOK,LSALE_ORPAGE",
          { where: "LSALE_VORICD = 'V' AND LSALE_QUALCD = 'Q' AND STRUCTURE_COUNT = 0",
            geometry: box, geometryType: "esriGeometryEnvelope", inSR: "4326", outSR: "4326",
            spatialRel: "esriSpatialRelIntersects", returnGeometry: "true", resultRecordCount: "201" }, fetcher);
        if (d.features.length > 200 || (d.spatialReference?.latestWkid ?? d.spatialReference?.wkid) !== 4326) throw Error("Incomplete sales");
        return d.features.flatMap((f: any) => {
          const a = f.attributes, rings = f.geometry?.rings;
          if (!a || !Array.isArray(rings) || !rings.length || !Number.isFinite(a.LAND_SQFT) ||
              Math.abs(a.LAND_SQFT / p.squareFeet - 1) > .15 || canonical(String(a.PARCEL_NUMBER)) === canonical(p.apn) ||
              a.LSALE_VORICD !== "V" || a.LSALE_QUALCD !== "Q" || !(a.LSALE_PRICE > 0) ||
              !Number.isFinite(a.LSALE_DATE) || a.LSALE_DATE > Date.now() || Date.now() - a.LSALE_DATE > 365 * 86400000) return [];
          const pts = rings.flat(); if (!pts.length || pts.some((x: number[]) => !Number.isFinite(x[0]) || !Number.isFinite(x[1]))) return [];
          const x = (Math.min(...pts.map((v: number[]) => v[0])) + Math.max(...pts.map((v: number[]) => v[0]))) / 2;
          const yy = (Math.min(...pts.map((v: number[]) => v[1])) + Math.max(...pts.map((v: number[]) => v[1]))) / 2;
          const miles = Math.hypot((x - lon) * Math.cos(lat * Math.PI / 180) * 69.1, (yy - lat) * 69.1);
          return miles <= 1 ? [{ parcelId: String(a.PARCEL_NUMBER), soldOn: new Date(a.LSALE_DATE).toISOString().slice(0, 10),
            priceCents: Math.round(a.LSALE_PRICE * 100), squareFeet: a.LAND_SQFT,
            miles: Math.round(miles * 100) / 100, book: a.LSALE_ORBOOK, page: a.LSALE_ORPAGE, sourceUrl: layer }] : [];
        });
      }));
      return { status: "unreviewed" as const, rows: all.flat().sort((a, b) => b.soldOn.localeCompare(a.soldOn)).slice(0, 8) };
    } catch { return { status: "unavailable" as const, rows: [] }; }
  };
  const [listing, zone, sales] = await Promise.all([listingCheck(), zoneCheck(), saleCheck()]);
  return { parcelId: p.apn, listing, zoning: zone, sales, checkedAt: at,
    limitations: "A single MLS feed cannot establish off-market status. Zoning, title, access and sales require independent review." };
}
export function countyListingHold(history: any[], apn: string) {
  if (!hernandoId(apn)) return false;
  const report = history.find(x => x.action === "flow_diligence_report" &&
    canonical(String(x.summary?.countyContext?.parcelId ?? "")) === canonical(apn) &&
    ["active_match", "possible_match", "no_match_in_feed"].includes(x.summary?.countyContext?.listing?.status));
  return ["active_match", "possible_match"].includes(report?.summary?.countyContext?.listing?.status);
}
