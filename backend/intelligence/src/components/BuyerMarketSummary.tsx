import React from "react";
import type { demandCard } from "../../server/buyer-review";
type Card = ReturnType<typeof demandCard>;

export function summarizeBuyerMarkets(rows: Card[]) {
  const groups = new Map<string, { state: string; zip: string; buyers: Set<string>; ceilings: number[] }>();
  for (const row of rows) {
    const { state, zip, budget } = row.rules;
    if (row.status !== "Current" || typeof state !== "string" || typeof zip !== "string" ||
        !/^[A-Z]{2}$/.test(state) || !/^\d{5}$/.test(zip)) continue;
    const key = state + ":" + zip;
    const group = groups.get(key) ?? { state, zip, buyers: new Set<string>(), ceilings: [] as number[] };
    group.buyers.add(row.buyer);
    const value = Number(budget);
    if (budget && Number.isFinite(value) && value > 0) group.ceilings.push(value);
    groups.set(key, group);
  }
  return [...groups.values()].map(g => ({
    state: g.state, zip: g.zip, buyers: g.buyers.size,
    low: g.ceilings.length ? Math.min(...g.ceilings) : null,
    high: g.ceilings.length ? Math.max(...g.ceilings) : null,
  })).sort((a, b) => b.buyers - a.buyers || a.state.localeCompare(b.state) || a.zip.localeCompare(b.zip));
}
const money = (n: number | null) => n === null ? "Unknown" : n.toLocaleString("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 0,
});
export function BuyerMarketSummary({ rows }: { rows: Card[] }) {
  const markets = summarizeBuyerMarkets(rows);
  return <details className="port-manager">
    <summary>ZIP demand summary</summary>
    <p>Counts distinct buyers with current confirmed criteria. Ceilings are stated limits, not offers.</p>
    {!markets.length ? <p>No current confirmed ZIP criteria.</p> :
      <div style={{ overflowX: "auto" }}><table><thead><tr><th>Market</th><th>Buyers</th><th>Stated ceilings</th></tr></thead>
        <tbody>{markets.map(m => <tr key={m.state + m.zip}><td>{m.zip}, {m.state}</td><td>{m.buyers}</td>
          <td>{money(m.low)}{m.high !== m.low ? " – " + money(m.high) : ""}</td></tr>)}</tbody></table></div>}
  </details>;
}
