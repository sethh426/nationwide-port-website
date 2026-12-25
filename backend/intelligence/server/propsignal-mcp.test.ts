import { beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => {
  const state = { payload: "" };
  const query = vi.fn(async (sql: string, values?: unknown[]) => {
    if (sql.startsWith("SELECT updated_at")) return { rows: state.payload ? [{ updated_at: new Date() }] : [] };
    if (sql.startsWith("INSERT INTO port_propsignal_oauth")) { state.payload = String(values?.[0]); return { rows: [] }; }
    if (sql.startsWith("SELECT payload")) return { rows: state.payload ? [{ payload: state.payload }] : [] };
    if (sql.startsWith("UPDATE port_propsignal_oauth")) { state.payload = String(values?.[0]); return { rows: [] }; }
    return { rows: [] };
  });
  return { state, query, connect: vi.fn(async () => ({ query, release: vi.fn() })) };
});
vi.mock("../db/index.js", () => ({ pool: db }));
vi.mock("./auth.js", () => ({ requireSession: vi.fn(async () => true) }));
import { beginOAuth, finishOAuth, marketReader, oauthStatus } from "./propsignal-mcp.js";

beforeEach(() => {
  db.state.payload = "";
  vi.stubEnv("PORT_DATA_KEY", "ab".repeat(32));
});
describe("PropSignal MCP OAuth", () => {
  it("uses PKCE, binds the callback once, encrypts tokens and only calls allowed read tools", async () => {
    const calls: any[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string | URL, init: RequestInit) => {
      const path = String(url);
      if (path.endsWith("/oauth/register")) return Response.json({ client_id: "client" });
      if (path.endsWith("/oauth/token")) return Response.json({ access_token: "secret-access",
        refresh_token: "secret-refresh", token_type: "Bearer", expires_in: 3600 });
      if (path.endsWith("/mcp/propsignal")) {
        const request = JSON.parse(String(init.body)); calls.push(request);
        if (request.method === "notifications/initialized") return new Response(null, { status: 202 });
        const result = request.method === "initialize" ? { protocolVersion: "2025-03-26" }
          : { structuredContent: { data: [], meta: { has_more: false } } };
        return new Response("event: message\ndata: " + JSON.stringify({ jsonrpc: "2.0", id: request.id, result }) + "\n\n",
          { headers: { "Content-Type": "text/event-stream", "Mcp-Session-Id": "session" } });
      }
      throw Error("Unexpected request");
    }));
    const start = await beginOAuth("admin-session");
    const url = new URL(start.url);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")).toBe("mcp:use");
    const callback = new URLSearchParams({ state: url.searchParams.get("state")!, code: "code", iss: "https://propsignal.io" });
    await finishOAuth(callback);
    await expect(finishOAuth(callback)).rejects.toThrow();
    expect(db.state.payload).not.toContain("secret-access");
    expect((await oauthStatus()).connected).toBe(true);
    const read = await marketReader();
    await read("properties", { city: "Spring Hill" });
    await read("sources/discover", { city: "Spring Hill" });
    await read("market/summary", { city: "Spring Hill" });
    await expect(read("follow_source", {})).rejects.toThrow();
    expect(calls.filter(x => x.method === "tools/call").map(x => x.params.name))
      .toEqual(["search_properties", "discover_sources", "get_market_summary"]);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  it("rejects an unexpected issuer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ client_id: "client" })));
    const url = new URL((await beginOAuth("admin-session")).url);
    await expect(finishOAuth(new URLSearchParams({ state: url.searchParams.get("state")!, code: "code", iss: "https://evil.example" }))).rejects.toThrow();
    vi.unstubAllGlobals(); vi.unstubAllEnvs();
  });
});
