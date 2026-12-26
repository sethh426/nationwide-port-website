export type BuyerScope = {
  all: boolean;
  ids: string[];
  market?: { buyer: string; index: number; revision: string };
};

const key = "port-buyer-scope-v1";
const progressKey = "port-buyer-search-progress-v1";
export const allBuyers = (): BuyerScope => ({ all: true, ids: [] });
const uuid = (v: unknown): v is string => typeof v === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);

export function readBuyerScope(): BuyerScope {
  try {
    const v = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (!v || typeof v.all !== "boolean" || !Array.isArray(v.ids) ||
        !v.ids.every(uuid) || v.ids.length > 5000) return allBuyers();
    const market = v.market && uuid(v.market.buyer) &&
      Number.isSafeInteger(v.market.index) && v.market.index >= 0 && v.market.index < 1000 &&
      typeof v.market.revision === "string" && v.market.revision.length > 0 && v.market.revision.length <= 128 &&
      (v.all || v.ids.includes(v.market.buyer)) ? v.market : undefined;
    return { all: v.all, ids: v.all ? [] : v.ids, market };
  } catch { return allBuyers(); }
}
export function saveBuyerScope(scope: BuyerScope) {
  try { sessionStorage.setItem(key, JSON.stringify(scope)); } catch { /* Storage unavailable. */ }
}
export function clearBuyerScope() {
  try { sessionStorage.removeItem(key); sessionStorage.removeItem(progressKey); } catch { /* Storage unavailable. */ }
}
type SearchIdentity = { buyer: string; index: number; revision: string };
type Cursor = { start: number; end: number };
export function readSearchProgress(identity: SearchIdentity): { cursor: Cursor; county: string } | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(progressKey) ?? "null");
    if (!v || v.buyer !== identity.buyer || v.index !== identity.index || v.revision !== identity.revision ||
        !Number.isSafeInteger(v.cursor?.start) || !Number.isSafeInteger(v.cursor?.end) ||
        v.cursor.start < 0 || v.cursor.end < v.cursor.start || v.cursor.end > 2147483647) return null;
    return { cursor: v.cursor, county: typeof v.county === "string" && /^18\d{3}$/.test(v.county) ? v.county : "" };
  } catch { return null; }
}
export function saveSearchProgress(identity: SearchIdentity, cursor: Cursor | null, county = "") {
  try {
    if (cursor) sessionStorage.setItem(progressKey, JSON.stringify({ ...identity, cursor, county }));
    else if (readSearchProgress(identity)) sessionStorage.removeItem(progressKey);
  } catch { /* Search still works without storage. */ }
}

export async function buyerPipeline(action: string, values: object = {}, signal?: AbortSignal) {
  const r = await fetch("/api/admin/pipeline", {
    method: "POST", credentials: "same-origin", cache: "no-store", signal,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...values }),
  });
  if (r.status === 401) throw new Error("Sign in again");
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Buyer request unavailable");
  return data;
}
