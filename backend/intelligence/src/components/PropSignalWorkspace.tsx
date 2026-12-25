import React, { useEffect, useRef, useState } from "react";
import "./propsignal.css";

type Market = { city: string; state: string };
type Match = { buyerId: string; buyerName: string; reasons: string[]; needs: string[] };
type Parcel = { id: string; state: string; town: string; apn: string; acres: number | null; publiclyListed: boolean };
type Property = { id: number; title: string; kind: string; city: string; area: string;
  price: number | null; currency: string; postedAt: string | null; intent: string; matches: Match[]; linkedParcel: Parcel | null };
type Source = { id: number; name: string; platform: string; followed: boolean | null;
  coverage: string; estimatedDailyCredits: number | null; readyProperties: number | null; readyBuyerIntents: number | null };
type Snapshot = { market: Market; checkedAt: string; properties: Property[]; sources: Source[];
  marketSummary: { locations: number | null; activeSources: number | null };
  propertyPageHasMore: boolean | null; sourcePageHasMore: boolean | null; parcelOptions: Parcel[];
  history?: { checkedAt: string; landPreviews: number; activeSources: number | null; locations: number | null }[] };
type Dashboard = { configured: boolean; oauth: { ready: boolean; connected: boolean; updatedAt: string | null }; polling: boolean; markets: Snapshot[] };

export function PropSignalWorkspace({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [data, setData] = useState<Dashboard>();
  const [city, setCity] = useState(""), [state, setState] = useState("");
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [linking, setLinking] = useState<number | null>(null);
  const [parcelId, setParcelId] = useState("");
  async function request(body?: object) {
    const r = await fetch("/api/admin/propsignal", {
      method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
      ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {})
    });
    if (r.status === 401) { onUnauthorized(); throw Error("Sign in again."); }
    const result = await r.json();
    if (!r.ok) throw Error(result.error || "PropSignal workspace unavailable.");
    return result;
  }
  async function run(fn: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setMessage("");
    try { await fn(); } catch (e) { setMessage(e instanceof Error ? e.message : "Request failed."); }
    finally { pending.current = false; setBusy(false); }
  }
  async function reload() { setData(await request()); }
  useEffect(() => { void run(reload); }, []);
  async function oauth(action: "start" | "disconnect") {
    const r = await fetch("/api/admin/propsignal/oauth/" + action, { method: "POST",
      credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" });
    if (r.status === 401) { onUnauthorized(); throw Error("Sign in again."); }
    const result = await r.json();
    if (!r.ok) throw Error(result.error || "Connection failed.");
    if (action === "start") {
      const url = new URL(result.url);
      if (url.origin !== "https://propsignal.io" || url.pathname !== "/oauth/authorize") throw Error("Invalid authorization URL.");
      window.location.assign(url.toString());
    } else { await reload(); setMessage("PORT connection removed. Revoke access in PropSignal if needed."); }
  }
  function sync(market: Market) {
    void run(async () => {
      const result = await request({ action: "sync", market });
      await reload(); setMessage("Saved " + result.properties + " land previews and " + result.sources + " sources.");
      setCity(""); setState("");
    });
  }
  function remove(market: Market) {
    if (!window.confirm("Remove this saved PORT market snapshot? PropSignal is unchanged.")) return;
    void run(async () => { await request({ action: "remove", market }); await reload(); setMessage("Snapshot removed."); });
  }
  function link(market: Market, propertyId: number) {
    if (!parcelId || !window.confirm("Have you independently checked that this post refers to this exact parcel? This saves a research link only.")) return;
    void run(async () => {
      await request({ action: "link", market, propertyId, parcelId, reviewed: true });
      await reload(); setLinking(null); setParcelId(""); setMessage("Research link saved.");
    });
  }
  return <section className="port-console ps-workspace">
    <header><small>DISCOVERY & MARKET RESEARCH</small><h2>PropSignal intelligence</h2>
      <p>Review public land signals, source coverage and preliminary buyer matches.</p></header>
    <p role="status">{busy ? "Checking…" : message}</p>
    {data && <>
      <div className="ps-status">
        <strong>{data.oauth.connected ? "MCP authorization saved" : data.configured ? "API key configured" : "PropSignal not connected"}</strong>
        <span>{data.polling ? "Hourly check enabled · refreshes saved markets after 24 hours" : "Automatic refresh disabled"}</span>
      </div>
      {!data.oauth.ready && <p>Apply the PropSignal OAuth database migration to enable connection.</p>}
      {data.oauth.connected ? <button disabled={busy} onClick={() => { if (window.confirm("Remove PORT’s saved PropSignal authorization?")) void run(() => oauth("disconnect")); }}>Disconnect PORT</button> :
        <button disabled={busy || !data.oauth.ready} onClick={() => void run(() => oauth("start"))}>Connect PropSignal with OAuth</button>}
      <p>Approve read-only access on PropSignal. No API key is needed for OAuth. A saved authorization is verified by checking a market.</p>
      <form className="ps-form" onSubmit={e => { e.preventDefault(); sync({ city, state }); }}>
        <label>City<input required maxLength={100} value={city} onChange={e => setCity(e.target.value)} /></label>
        <label>State<input required minLength={2} maxLength={2} value={state} onChange={e => setState(e.target.value.toUpperCase())} /></label>
        <button disabled={busy || !data.configured || !city.trim() || state.length !== 2}>Check market</button>
      </form>
      <p>Public posts are research signals. PORT requires independent parcel and off-market verification before qualification. No outreach is triggered.</p>
      {!data.markets.length && <p>No saved markets yet.</p>}
      {data.markets.map(s => <article className="ps-market" key={s.market.state + s.market.city}>
        <header><h3>{s.market.city}, {s.market.state}</h3>
          <p>Checked {new Date(s.checkedAt).toLocaleString()} · city-level results, state unverified</p>
          <button disabled={busy || !data.configured} onClick={() => sync(s.market)}>Refresh</button>{" "}
          <button disabled={busy} onClick={() => remove(s.market)}>Remove snapshot</button>
        </header>
        <div className="ps-metrics">
          <div><strong>{s.properties.length}</strong><span>Land previews</span></div>
          <div><strong>{s.sources.length}</strong><span>Catalog sources</span></div>
          <div><strong>{s.properties.filter(p => p.matches.length).length}</strong><span>Preliminary buyer overlaps</span></div>
          <div><strong>{s.marketSummary.activeSources ?? "Unknown"}</strong><span>Active followed sources</span></div>
        </div>
        <p>Market summary covers visible source listings across property types. Counts reflect the returned page where indicated.</p>
        <details open><summary>Seller signals · {s.properties.length}</summary>
          {s.propertyPageHasMore && <p>Additional pages exist. This snapshot contains the first page only.</p>}
          {!s.properties.length && <p>No matching land previews returned.</p>}
          {s.properties.map(p => <div className="ps-item" key={p.id}>
            <strong><a href={"https://propsignal.io/properties/" + p.id} target="_blank" rel="noreferrer">{p.title || "Property " + p.id}</a></strong>
            <p>{p.intent} · {p.kind} · {p.price == null ? "Price unknown" : p.currency + " " + p.price.toLocaleString()} · {p.postedAt || "Date unknown"}</p>
            <p>Public listing · excluded from off-market qualification</p>
            {p.linkedParcel && <p>Research link: {p.linkedParcel.apn} · {p.linkedParcel.town}, {p.linkedParcel.state}</p>}
            {!!s.parcelOptions.length && (linking === p.id ? <div>
              <label>Existing PORT parcel
                <select value={parcelId} onChange={e => setParcelId(e.target.value)}>
                  <option value="">Select exact parcel</option>
                  {s.parcelOptions.map(x => <option key={x.id} value={x.id}>{x.apn} · {x.town} · {x.acres ?? "?"} acres{x.publiclyListed ? " · listed" : ""}</option>)}
                </select>
              </label>
              <button disabled={busy || !parcelId} onClick={() => link(s.market, p.id)}>Confirm research link</button>{" "}
              <button onClick={() => { setLinking(null); setParcelId(""); }}>Cancel</button>
            </div> : <button disabled={busy} onClick={() => { setLinking(p.id); setParcelId(""); }}>Link existing parcel</button>)}
            {p.matches.map((m, i) => <div className="ps-match" key={m.buyerId + i}>
              <strong>{m.buyerName} · preliminary overlap</strong>
              <p>{m.reasons.join(" · ")}</p><p>Review: {m.needs.join(" · ")}</p>
            </div>)}
          </div>)}
        </details>
        <details><summary>Source discovery · {s.sources.length}</summary>
          {s.sourcePageHasMore && <p>Additional catalog pages exist. Showing the first page.</p>}
          {!s.sources.length && <p>No sources returned for this city.</p>}
          {s.sources.map(x => <div className="ps-item" key={x.id}>
            <strong>{x.name || "Source " + x.id}</strong>
            <p>{x.platform || "Platform unknown"} · {x.followed === null ? "Follow status unknown" : x.followed ? "Followed" : "Not followed"}</p>
            <p>Catalog counts · {x.readyProperties ?? "Unknown"} properties / {x.readyBuyerIntents ?? "Unknown"} buyer requests</p>
            <p>{x.coverage || "Coverage not supplied"} · {x.estimatedDailyCredits === null ? "Collection cost unknown" : "Estimated " + x.estimatedDailyCredits + " credits/day"}</p>
          </div>)}
        </details>
        <details><summary>Market intelligence</summary>
          <p>Visible locations: {s.marketSummary.locations ?? "Unknown"}. Active followed sources: {s.marketSummary.activeSources ?? "Unknown"}.</p>
          <p>These are provider-reported activity counts. They do not establish market value or buyer demand.</p>
          {!!s.history?.length && <table><thead><tr><th>Snapshot</th><th>Land previews</th><th>Active sources</th></tr></thead>
            <tbody>{s.history.map(h => <tr key={h.checkedAt}><td>{h.checkedAt.slice(0, 10)}</td><td>{h.landPreviews}</td><td>{h.activeSources ?? "Unknown"}</td></tr>)}</tbody></table>}
        </details>
      </article>)}
    </>}
  </section>;
}
