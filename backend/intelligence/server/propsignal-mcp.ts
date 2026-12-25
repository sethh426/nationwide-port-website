import { createHash, randomBytes } from "node:crypto";
import { pool } from "../db/index.js";
import { encryptRecord, decryptRecord } from "./encryption.js";
import { requireSession } from "./auth.js";

const issuer = "https://propsignal.io";
const endpoint = issuer + "/mcp/propsignal";
const callback = "https://nationwideport.com/api/admin/propsignal/oauth/callback";
const context = "propsignal:oauth:v1";
type Tokens = { clientId: string; accessToken: string; refreshToken: string; expiresAt: number };
type Pending = { verifier: string; clientId: string; session: string; expires: number };
const pending = new Map<string, Pending>();
export class McpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const random = () => randomBytes(32).toString("base64url");
const hash = (s: string) => createHash("sha256").update(s).digest("base64url");
const obj = (v: unknown): Record<string, any> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, any> : {};
async function jsonResponse(r: Response) {
  if (!r.ok) throw new McpError(502, "PropSignal authorization or request failed.");
  const body = await r.text();
  if (body.length > 1_000_000) throw new McpError(502, "PropSignal response too large.");
  try { return obj(JSON.parse(body)); } catch { throw new McpError(502, "Invalid PropSignal response."); }
}
async function postJson(url: string, body: unknown) {
  return jsonResponse(await fetch(url, { method: "POST", redirect: "error",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(7000) }));
}
export async function beginOAuth(session: string) {
  await requireSession(session);
  if (!(await oauthStatus()).ready) throw new McpError(503, "Apply the PropSignal OAuth database migration first.");
  for (const [key, p] of pending) if (p.expires < Date.now()) pending.delete(key);
  if (pending.size >= 10) throw new McpError(429, "Too many pending connections.");
  // Fixed endpoints from PropSignal's advertised authorization-server metadata.
  const registration = await postJson(issuer + "/oauth/register", {
    client_name: "PORT Intelligence", redirect_uris: [callback],
    grant_types: ["authorization_code", "refresh_token"], response_types: ["code"],
    token_endpoint_auth_method: "none"
  });
  if (typeof registration.client_id !== "string" || !registration.client_id || registration.client_id.length > 500)
    throw new McpError(502, "PropSignal did not register the PORT client.");
  const state = random(), verifier = random();
  pending.set(state, { verifier, clientId: registration.client_id, session, expires: Date.now() + 600000 });
  const url = new URL(issuer + "/oauth/authorize");
  url.search = new URLSearchParams({ response_type: "code", client_id: registration.client_id,
    redirect_uri: callback, scope: "mcp:use", resource: endpoint, state,
    code_challenge: hash(verifier), code_challenge_method: "S256" }).toString();
  return { url: url.toString() };
}
async function tokenRequest(params: Record<string, string>, clientId: string, previous?: Tokens): Promise<Tokens> {
  const r = await fetch(issuer + "/oauth/token", { method: "POST", redirect: "error",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ ...params, client_id: clientId, resource: endpoint }),
    signal: AbortSignal.timeout(7000) });
  const body = await jsonResponse(r);
  if (typeof body.access_token !== "string" || !body.access_token ||
      typeof body.expires_in !== "number" || body.expires_in <= 0 ||
      (body.token_type && String(body.token_type).toLowerCase() !== "bearer"))
    throw new McpError(502, "Invalid PropSignal token response.");
  const refreshToken = typeof body.refresh_token === "string" ? body.refresh_token : previous?.refreshToken ?? "";
  if (!refreshToken) throw new McpError(502, "PropSignal did not issue a refresh token.");
  return { clientId, accessToken: body.access_token, refreshToken,
    expiresAt: Date.now() + Math.min(body.expires_in, 86400) * 1000 };
}
export async function finishOAuth(query: URLSearchParams) {
  const state = query.get("state") ?? "", p = pending.get(state);
  pending.delete(state);
  if (!p || p.expires < Date.now() || query.get("iss") !== issuer ||
      query.has("error") || !query.get("code") || query.get("code")!.length > 2000)
    throw new McpError(400, "Connection expired or was declined. Start again in PORT.");
  await requireSession(p.session);
  const tokens = await tokenRequest({ grant_type: "authorization_code", code: query.get("code")!,
    redirect_uri: callback, code_verifier: p.verifier }, p.clientId);
  await pool.query("INSERT INTO port_propsignal_oauth(singleton,payload) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET payload=EXCLUDED.payload,updated_at=now()",
    [encryptRecord(tokens, context)]);
}
export async function oauthStatus() {
  try {
    const row = (await pool.query("SELECT updated_at FROM port_propsignal_oauth WHERE singleton=true")).rows[0];
    return { ready: true, connected: !!row, updatedAt: row?.updated_at ?? null };
  } catch (e) {
    if ((e as { code?: string }).code === "42P01") return { ready: false, connected: false, updatedAt: null };
    throw e;
  }
}
export async function disconnectOAuth() {
  await pool.query("DELETE FROM port_propsignal_oauth WHERE singleton=true");
}
async function accessToken() {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(7721983)");
    const row = (await c.query("SELECT payload FROM port_propsignal_oauth WHERE singleton=true")).rows[0];
    if (!row) throw new McpError(503, "Connect PropSignal in PORT first.");
    let tokens = decryptRecord(row.payload, context) as Tokens;
    if (tokens.expiresAt < Date.now() + 60000) {
      tokens = await tokenRequest({ grant_type: "refresh_token", refresh_token: tokens.refreshToken }, tokens.clientId, tokens);
      await c.query("UPDATE port_propsignal_oauth SET payload=$1,updated_at=now() WHERE singleton=true",
        [encryptRecord(tokens, context)]);
    }
    await c.query("COMMIT");
    return tokens.accessToken;
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
type McpSession = { token: string; session?: string; version: string; next: number };
async function rpc(s: McpSession, method: string, params: unknown, notification = false) {
  const id = notification ? undefined : s.next++;
  const r = await fetch(endpoint, { method: "POST", redirect: "error",
    headers: { Authorization: "Bearer " + s.token, "Content-Type": "application/json",
      Accept: "application/json, text/event-stream", "MCP-Protocol-Version": s.version,
      ...(s.session ? { "Mcp-Session-Id": s.session } : {}) },
    body: JSON.stringify({ jsonrpc: "2.0", ...(id ? { id } : {}), method, params }),
    signal: AbortSignal.timeout(7000) });
  const session = r.headers.get("mcp-session-id"); if (session) s.session = session;
  if (r.status === 401 || r.status === 403) throw new McpError(401, "PropSignal authorization expired. Reconnect.");
  if (!r.ok) throw new McpError(502, "PropSignal MCP request failed.");
  if (notification) return {};
  const reader = r.body?.getReader();
  if (!reader) throw new McpError(502, "Empty MCP response.");
  const decoder = new TextDecoder(); let raw = "";
  const sse = (r.headers.get("content-type") ?? "").includes("text/event-stream");
  const parse = (data: string) => {
    if (!sse) return JSON.parse(data);
    for (const event of data.split(/\r?\n\r?\n/)) {
      const payload = event.split(/\r?\n/).filter(l => l.startsWith("data:")).map(l => l.slice(5).trimStart()).join("\n");
      if (!payload) continue;
      const value = JSON.parse(payload);
      if (value.id === id) return value;
    }
    return null;
  };
  let result: any;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) { result = parse(raw); break; }
      raw += decoder.decode(part.value, { stream: true });
      if (raw.length > 1_000_000) throw new Error("size");
      if (sse && /\r?\n\r?\n/.test(raw)) {
        result = parse(raw);
        if (result?.id === id) { await reader.cancel(); break; }
      }
    }
  } catch { throw new McpError(502, "Invalid MCP response."); }
  if (!result || result.id !== id || result.error) throw new McpError(502, "PropSignal MCP returned an error.");
  return obj(result.result);
}
async function session() {
  const s: McpSession = { token: await accessToken(), version: "2025-03-26", next: 1 };
  const init = await rpc(s, "initialize", { protocolVersion: s.version, capabilities: {},
    clientInfo: { name: "PORT Intelligence", version: "1.0.0" } });
  if (!["2025-03-26", "2025-06-18", "2025-11-25"].includes(init.protocolVersion))
    throw new McpError(502, "Unsupported MCP protocol version.");
  s.version = init.protocolVersion;
  await rpc(s, "notifications/initialized", {}, true);
  return s;
}
export async function marketReader() {
  const s = await session();
  const allowed: Record<string, string> = { properties: "search_properties",
    "sources/discover": "discover_sources", "market/summary": "get_market_summary" };
  return async (path: string, params: Record<string, string>) => {
    const name = allowed[path];
    if (!name) throw new McpError(400, "Unsupported MCP tool.");
    const city = params.city;
    const args = path === "properties"
      ? { city, country: "US", type: "sale", property_group: "land", posted_within_days: 30, per_page: 10, sort: "posted_at", include_catalog: true }
      : path === "sources/discover"
        ? { place: city, country: "US", deal_types: ["buy"], per_page: 10 }
        : { city, country: "US", posted_within_days: 30 };
    const result = await rpc(s, "tools/call", { name, arguments: args });
    if (result.isError) throw new McpError(502, "PropSignal could not complete the read. Check access and plan limits.");
    let data = result.structuredContent;
    if (!data) {
      const block = Array.isArray(result.content) ? result.content.find((x: any) => x.type === "text") : null;
      try { data = JSON.parse(block?.text ?? ""); } catch { throw new McpError(502, "Invalid PropSignal tool output."); }
    }
    const value = obj(data);
    if (value.error || value.isError) throw new McpError(502, "PropSignal could not complete the read. Check access and plan limits.");
    // Free catalog results can appear separately from team listings.
    if (path === "properties" && Array.isArray(value.catalog_previews))
      return { ...value, data: [...(Array.isArray(value.data) ? value.data : []), ...value.catalog_previews] };
    return value;
  };
}
