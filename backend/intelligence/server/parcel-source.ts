import { reported, type ParcelEvidence } from "./parcel-evidence.js";

export interface ParcelSource {
  endpoint: string;
  state: string;
  county: string;
  apnField: string;
  acreageField?: string;
  objectIdField?: string;
  countyField?: string;
  countyCodes?: Readonly<Record<string,string>>;
}

export async function retrieveParcelPage(source: ParcelSource, offset = 0, fetcher: typeof fetch = fetch): Promise<{parcels: ParcelEvidence[]; nextOffset: number | null}> {
  // Only pass operator-reviewed source configurations, never request-supplied URLs.
  const url = new URL(source.endpoint);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || !/\/(FeatureServer|MapServer)\/\d+\/?$/.test(url.pathname)) throw new Error("Invalid layer endpoint");
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("Invalid offset");
  const fields = [source.apnField, ...(source.objectIdField ? [source.objectIdField] : []), ...(source.countyField ? [source.countyField] : []), ...(source.acreageField ? [source.acreageField] : [])];
  if (fields.some(f => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(f))) throw new Error("Invalid field");
  url.pathname = url.pathname.replace(/\/$/, "") + "/query";
  url.search = new URLSearchParams({f:"json",where:"1=1",outFields:fields.join(","),returnGeometry:"false",resultOffset:String(offset),resultRecordCount:"100",orderByFields:source.objectIdField ?? source.apnField}).toString();
  const response = await fetcher(url, {redirect:"error",signal:AbortSignal.timeout(10000)});
  if (!response.ok || !response.body) throw new Error("Parcel source unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2_000_000) throw new Error("Parcel response too large");
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (data.error || !Array.isArray(data.features) || data.features.length > 100) throw new Error("Invalid parcel response");
  const retrievedAt = new Date().toISOString();
  const unknown = {status:"unknown"} as const;
  const parcels: ParcelEvidence[] = [];
  for (const feature of data.features) {
    const a = feature?.attributes;
    const apn = a?.[source.apnField];
    if (typeof apn !== "string" || !apn.trim() || apn.length > 200) continue;
    const county = source.countyField ? source.countyCodes?.[String(a[source.countyField])] : source.county;
    if (!county) continue;
    const acres = source.acreageField ? a[source.acreageField] : null;
    parcels.push({state:source.state,county,apn:apn.trim(),acreage:typeof acres === "number" && Number.isFinite(acres) && acres > 0 ? reported(acres,url.href,retrievedAt) : unknown,zoning:unknown,legalAccess:unknown,utilities:unknown,floodHazard:unknown,wetlands:unknown});
  }
  if (data.exceededTransferLimit === true && data.features.length === 0) throw new Error("Invalid pagination");
  return {parcels,nextOffset:data.exceededTransferLimit === true || data.features.length === 100 ? offset+data.features.length : null};
}
