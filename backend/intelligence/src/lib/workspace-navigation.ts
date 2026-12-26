export type WorkspaceView = "overview" | "flow" | "discovery" | "records" | "list" | "coverage" | "plan" | "propsignal";
export type PairKey = { seller: string; buyer: string; index: number };
export type WorkspacePosition = { view: WorkspaceView; pair: PairKey | null };

const storageKey = "port-workspace-position-v1";
const views: WorkspaceView[] = ["overview", "flow", "discovery", "records", "list", "coverage", "plan", "propsignal"];
export function validPair(value: unknown): value is PairKey {
  if (!value || typeof value !== "object") return false;
  const p = value as PairKey;
  const id = (s: unknown) => typeof s === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
  return id(p.seller) && id(p.buyer) && Number.isSafeInteger(p.index) && p.index >= 0 && p.index < 1000;
}
export function readPosition(): WorkspacePosition {
  const fallback: WorkspacePosition = { view: "overview", pair: null };
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (!value || !views.includes(value.view)) return fallback;
    return { view: value.view, pair: validPair(value.pair) ? value.pair : null };
  } catch { return fallback; }
}
export function savePosition(position: WorkspacePosition) {
  try {
    // Store navigation identifiers only. Never store contacts, documents or form contents.
    sessionStorage.setItem(storageKey, JSON.stringify(position));
  } catch { /* Navigation still works when browser storage is unavailable. */ }
}
export function clearPosition() {
  try { sessionStorage.removeItem(storageKey); } catch { /* Storage may be disabled. */ }
}
