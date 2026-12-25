import { oauthStatus, marketReader } from "./propsignal-mcp.js";
import { createHash } from "node:crypto";
import { pool } from "../db/index.js";
import { encryptRecord, decryptRecord } from "./encryption.js";
import { demandState } from "./evidence-policy.js";
import { screenPhysical, type Buyer, type Facts } from "./matching.js";
import { parcelFacts, type Saved } from "./prospects.js";
import { overlayListings } from "./parcel-store.js";

export class PropSignalError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export type Market = { city: string; state: string };
type Property = {
  id: number; title: string; kind: string; status: string; city: string;
  country: string; area: string; price: number | null; currency: string;
  postedAt: string | null; intent: string;
};
type Source = { id: number; name: string; platform: string; followed: boolean | null;
  coverage: string; estimatedDailyCredits: number | null; readyProperties: number | null; readyBuyerIntents: number | null };
type Snapshot = { market: Market; checkedAt: string; properties: Property[];
  sources: Source[]; marketSummary: { locations: number | null; activeSources: number | null };
  propertyPageHasMore: boolean | null; sourcePageHasMore: boolean | null; links?: Record<string, string>;
  history?: { checkedAt: string; landPreviews: number; activeSources: number | null; locations: number | null }[] };

const states = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "));
const text = (v: unknown, max = 120) => typeof v === "string" ? v.trim().slice(0, max) : "";
const number = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
const record = (v: unknown): Record<string, any> =>
  v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, any> : {};
export function parseMarket(v: unknown): Market {
  const r = record(v), city = text(r.city, 101), state = text(r.state, 3).toUpperCase();
  if (!/^[\p{L} .'-]{2,100}$/u.test(city) || !states.has(state))
    throw new PropSignalError(400, "Enter a US city and two-letter state.");
  return { city, state };
}
export function marketKey(m: Market) {
  return createHash("sha256").update(m.state + "|" + m.city.toLowerCase()).digest("hex");
}
export function classifyIntent(title: string) {
  // Titles are weak hints. Public listings are always held out of off-market qualification.
  return /\b(looking to sell|want to sell|willing to sell|need to sell|seeking offers|open to offers|anyone buying)\b/i.test(title)
    ? "Possible seller intent" : "Unverified public post";
}
export function normalizeProperty(v: unknown): Property | null {
  const r = record(v), loc = record(r.location);
  const id = number(r.id), kind = text(r.property_kind || r.property_type).toLowerCase();
  if (!id || !Number.isSafeInteger(id) || !["land", "farm"].includes(kind)) return null;
  if (r.is_expired === true || (r.status && r.status !== "active")) return null;
  const title = text(r.title, 240);
  const quote = record(r.price_display);
  return { id, title, kind, status: text(r.status), city: text(loc.city),
    country: text(loc.country).toUpperCase(), area: text(loc.area),
    price: number(quote.amount ?? r.price), currency: text(quote.currency ?? r.currency).toUpperCase(),
    postedAt: text(r.posted_at, 40) || null, intent: classifyIntent(title) };
}
export function normalizeSource(v: unknown): Source | null {
  const r = record(v), id = number(r.id), estimate = record(r.credit_estimate);
  if (!id || !Number.isSafeInteger(id)) return null;
  const coverage = Array.isArray(r.coverage) ? r.coverage.map((x: unknown) =>
    typeof x === "string" ? text(x, 70) : text(record(x).name || record(x).label, 70)
  ).filter(Boolean).slice(0, 5).join(", ") : "";
  return { id, name: text(r.name || r.title), platform: text(r.platform, 30),
    followed: typeof r.followed === "boolean" ? r.followed : null, coverage,
    estimatedDailyCredits: number(estimate.estimated_daily_credits),
    readyProperties: number(r.ready_properties_count), readyBuyerIntents: number(r.ready_buyer_intents_count) };
}
export function configured() { return !!process.env.PROPSIGNAL_API_KEY; }
async function request(path: string, params: Record<string, string>) {
  const key = process.env.PROPSIGNAL_API_KEY;
  if (!key) throw new PropSignalError(503, "PropSignal API key is not configured.");
  const url = new URL("https://propsignal.io/api/v1/" + path);
  url.search = new URLSearchParams(params).toString();
  let response: Response;
  try {
    response = await fetch(url, { headers: { Authorization: "Bearer " + key, Accept: "application/json" },
      redirect: "error", signal: AbortSignal.timeout(5000) });
  } catch { throw new PropSignalError(503, "PropSignal is unreachable. No results were saved."); }
  if (response.status === 402) throw new PropSignalError(402, "PropSignal requires an active subscription or available credits.");
  if (response.status === 401 || response.status === 403)
    throw new PropSignalError(403, "PropSignal key or read permissions were rejected.");
  if (response.status === 429) throw new PropSignalError(429, "PropSignal rate limit reached. Try later.");
  if (!response.ok) throw new PropSignalError(503, "PropSignal read failed. No results were saved.");
  // Bound vendor responses before parsing. Do not log keys or raw responses.
  const reader = response.body?.getReader();
  if (!reader) throw new PropSignalError(503, "Empty PropSignal response.");
  const chunks: Uint8Array[] = []; let size = 0;
  for (;;) {
    const part = await reader.read(); if (part.done) break;
    size += part.value.byteLength;
    if (size > 1_000_000) { await reader.cancel(); throw new PropSignalError(503, "PropSignal response too large."); }
    chunks.push(part.value);
  }
  try { return record(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
  catch { throw new PropSignalError(503, "Invalid PropSignal response."); }
}
export async function collectMarket(m: Market, fetcher = request): Promise<Snapshot> {
  // List and catalog reads only. No detail reads, following, exports or watcher creation.
  const props = await fetcher("properties", { type: "sale", property_group: "land",
    country: "US", city: m.city, posted_within_days: "30", hide_irrelevant: "1",
    collapse_duplicates: "1", per_page: "50", sort: "posted_at" });
  const sources = await fetcher("sources/discover", { country: "US", city: m.city,
    per_page: "50", page: "1" });
  const summary = await fetcher("market/summary", { country: "US", city: m.city, posted_within_days: "30" });
  if (!Array.isArray(props.data) || !Array.isArray(sources.data) || !("data" in summary))
    throw new PropSignalError(503, "Unexpected PropSignal response. No results were saved.");
  const s = record(summary.data);
  const properties = props.data.map(normalizeProperty).filter((p: Property | null): p is Property =>
    !!p && p.country === "US" && p.city.toLowerCase() === m.city.toLowerCase());
  return { market: m, checkedAt: new Date().toISOString(), properties,
    sources: sources.data.map(normalizeSource).filter((x: Source | null): x is Source => !!x)
      .sort((a: Source, b: Source) => (b.readyProperties ?? -1) - (a.readyProperties ?? -1)),
    marketSummary: { locations: number(s.locations), activeSources: number(s.active_sources) },
    propertyPageHasMore: typeof props.meta?.has_more === "boolean" ? props.meta.has_more : null,
    sourcePageHasMore: typeof sources.meta?.has_more === "boolean" ? sources.meta.has_more : null };
}
export function suggestMatches(p: Property, m: Market, buyers: { id: string; name: string; boxes: Buyer[] }[], parcel?: Saved) {
  if (p.country !== "US" || p.city.toLowerCase() !== m.city.toLowerCase()) return [];
  // The requested state is a search hint only. Location and parcel identity remain unverified.
  const facts: Facts = parcel ? parcelFacts(parcel) : { state: m.state, town: p.city, section: "", zip: "", acres: null,
    apn: "", offMarket: false, owner: false, source: "", checked: "" };
  return buyers.flatMap(b => b.boxes.flatMap(box => {
    if (demandState(box) !== "Current") return [];
    const screen = screenPhysical(box, facts);
    if (parcel?.evidence.listedAt) return [];
    if (screen.reject.length) return [];
    if (p.price !== null && p.currency === "USD" && box.budget !== null && box.budget > 0 &&
        (p.price > box.budget || (box.strictBudget && p.price === box.budget))) return [];
    return [{ buyerId: b.id, buyerName: b.name, reasons: screen.reasons,
      needs: [...screen.needs, "Verify state and parcel identity", "Verify public marketing status",
        "Confirm seller interest, price, costs and buyer offer"] }];
  }));
}
async function buyersForReview() {
  const rows = (await pool.query("SELECT id,payload,management_payload FROM port_inquiries WHERE role='builder' AND lead_status NOT IN ('archived','disqualified','converted') ORDER BY created_at DESC LIMIT 500")).rows;
  return rows.flatMap(row => {
    const p = decryptRecord(row.payload, "inquiry:" + row.id) as any;
    const m = row.management_payload ? decryptRecord(row.management_payload, "management:" + row.id) as any : {};
    if (!p.buyer || m.contact?.doNotContact || p.buyer.doNotContact) return [];
    return [{ id: row.id as string, name: text(p.name), boxes: (p.boxes ?? [p.buyer]) as Buyer[] }];
  });
}
export async function syncMarket(m: Market) {
  const key = marketKey(m), c = await pool.connect();
  try {
    await c.query("BEGIN");
    const lock = await c.query("SELECT pg_try_advisory_xact_lock(7721982) AS locked");
    if (!lock.rows[0].locked) throw new PropSignalError(409, "A PropSignal sync is already running.");
    const existing = (await c.query("SELECT checked_at,payload FROM port_propsignal_markets WHERE market_key=$1", [key])).rows[0];
    if (existing && Date.now() - new Date(existing.checked_at).getTime() < 15 * 60000)
      throw new PropSignalError(429, "This market was checked recently. Wait 15 minutes.");
    const count = (await c.query("SELECT count(*)::int AS n FROM port_propsignal_markets")).rows[0].n;
    if (!existing && count >= 5) throw new PropSignalError(409, "Five markets are already saved.");
    const oauth = await oauthStatus();
    const reader = oauth.connected ? await marketReader() : request;
    const snapshot = await collectMarket(m, reader);
    if (existing) {
      const prior = decryptRecord(existing.payload, "propsignal:" + key) as Snapshot;
      snapshot.links = Object.fromEntries(Object.entries(prior.links ?? {}).filter(([id]) => snapshot.properties.some(p => String(p.id) === id)));
      const point = { checkedAt: prior.checkedAt, landPreviews: prior.properties.length, ...prior.marketSummary };
      const history = [...(prior.history ?? [])];
      if (prior.checkedAt.slice(0, 10) !== snapshot.checkedAt.slice(0, 10)) history.push(point);
      snapshot.history = history.slice(-30);
    }
    await c.query("INSERT INTO port_propsignal_markets(market_key,payload,checked_at) VALUES($1,$2,now()) ON CONFLICT(market_key) DO UPDATE SET payload=EXCLUDED.payload,checked_at=EXCLUDED.checked_at",
      [key, encryptRecord(snapshot, "propsignal:" + key)]);
    await c.query("COMMIT");
    return { properties: snapshot.properties.length, sources: snapshot.sources.length };
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
async function savedParcels(states: string[]) {
  if (!states.length) return [];
  const rows = (await pool.query("SELECT id,state,jurisdiction_id,assessment_id,evidence,status FROM port_parcel_candidates WHERE state=ANY($1::text[]) AND status NOT IN ('archived','rejected') ORDER BY created_at DESC LIMIT 500", [states])).rows;
  await overlayListings(pool, rows);
  return rows as (Saved & { status: string })[];
}
function parcelOption(p: Saved) {
  const f = parcelFacts(p);
  return { id: p.id, state: p.state, town: f.town, apn: f.apn, acres: f.acres,
    publiclyListed: !!p.evidence.listedAt };
}
export async function dashboard() {
  const rows = (await pool.query("SELECT market_key,payload FROM port_propsignal_markets ORDER BY checked_at DESC LIMIT 5")).rows;
  const snapshots = rows.map(row => decryptRecord(row.payload, "propsignal:" + row.market_key) as Snapshot);
  const [buyers, parcels] = await Promise.all([buyersForReview(), savedParcels([...new Set(snapshots.map(s => s.market.state))])]);
  const oauth = await oauthStatus();
  return { configured: configured() || oauth.connected, oauth, polling: process.env.PORT_PROPSIGNAL_POLL === "true",
    markets: snapshots.map(s => {
      const options = parcels.filter(p => p.state === s.market.state && parcelFacts(p).town.toLowerCase() === s.market.city.toLowerCase());
      return { ...s, parcelOptions: options.map(parcelOption),
        properties: s.properties.map(p => {
          const parcel = options.find(x => x.id === s.links?.[String(p.id)]);
          return { ...p, linkedParcel: parcel ? parcelOption(parcel) : null, matches: suggestMatches(p, s.market, buyers, parcel) };
        }) };
    }) };
}
// Linking records is an operator research annotation. It never changes PORT's
// parcel, listing, seller, contact, or contract records.
export async function linkParcel(m: Market, propertyId: unknown, parcelId: unknown) {
  if (typeof propertyId !== "number" || !Number.isSafeInteger(propertyId) || propertyId <= 0 ||
      typeof parcelId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(parcelId))
    throw new PropSignalError(400, "Invalid property or parcel ID.");
  const key = marketKey(m), c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(7721982)");
    const row = (await c.query("SELECT payload FROM port_propsignal_markets WHERE market_key=$1", [key])).rows[0];
    if (!row) throw new PropSignalError(404, "Market snapshot not found.");
    const s = decryptRecord(row.payload, "propsignal:" + key) as Snapshot;
    if (!s.properties.some(p => p.id === propertyId)) throw new PropSignalError(404, "Refresh the property snapshot.");
    const parcel = (await c.query("SELECT id,state,jurisdiction_id,assessment_id,evidence FROM port_parcel_candidates WHERE id=$1 AND status NOT IN ('archived','rejected')", [parcelId])).rows[0] as Saved | undefined;
    if (!parcel || parcel.state !== m.state || parcelFacts(parcel).town.toLowerCase() !== m.city.toLowerCase())
      throw new PropSignalError(409, "Parcel city and state must agree with the snapshot.");
    s.links = { ...s.links, [String(propertyId)]: parcelId };
    await c.query("UPDATE port_propsignal_markets SET payload=$2 WHERE market_key=$1",
      [key, encryptRecord(s, "propsignal:" + key)]);
    await c.query("COMMIT");
    return { linked: true };
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
let polling = false;
export async function pollMarkets() {
  if (polling || process.env.PORT_PROPSIGNAL_POLL !== "true") return;
  if (!configured() && !(await oauthStatus()).connected) return;
  polling = true;
  try {
    const rows = (await pool.query("SELECT market_key,payload FROM port_propsignal_markets WHERE checked_at < now() - interval '24 hours' ORDER BY checked_at LIMIT 5")).rows;
    for (const row of rows) {
      const s = decryptRecord(row.payload, "propsignal:" + row.market_key) as Snapshot;
      try { await syncMarket(parseMarket(s.market)); } catch { console.warn("PropSignal market refresh failed"); }
    }
  } finally { polling = false; }
}

export async function removeMarket(m: Market) {
  const result = await pool.query("DELETE FROM port_propsignal_markets WHERE market_key=$1", [marketKey(m)]);
  return { removed: result.rowCount === 1 };
}
