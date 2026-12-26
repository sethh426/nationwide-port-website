import React, { useEffect, useState } from "react";
import type { demandCard } from "../../server/buyer-review";
import { allBuyers, buyerPipeline, type BuyerScope } from "../lib/buyer-scope";
import { ParcelWorkbench } from "./ParcelWorkbench";
import { ParcelDiscovery } from "./ParcelDiscovery";
import type { PairKey } from "../lib/workspace-navigation";

type Card = ReturnType<typeof demandCard>;
export function BuyerLandWorkspace({ scope, onScopeChange, onOpen, onBuyers, onPipeline, onUnauthorized, request }: {
  scope: BuyerScope; onScopeChange: (scope: BuyerScope) => void;
  onOpen: (pair: PairKey) => void; onBuyers: () => void; onPipeline: () => void; onUnauthorized: () => void; request: number;
}) {
  const [rows, setRows] = useState<Card[]>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    buyerPipeline("buyerDirectory", {}, controller.signal).then(data => {
      if (!controller.signal.aborted) setRows(data.confirmations ?? []);
    }).catch(e => {
      if (controller.signal.aborted) return;
      if (e.message === "Sign in again") onUnauthorized();
      else setError(e.message || "Buyer list unavailable");
    });
    return () => controller.abort();
  }, [request, retry, onUnauthorized]);
  const current = new Map((rows ?? []).filter(r => r.status === "Current").map(r => [r.buyer, r.name]));
  const missing = !scope.all && scope.ids.some(id => !current.has(id));
  const selection = scope.all ? "all" : scope.ids.length === 1 ? scope.ids[0] : "batch";
  return <section className="port-console acq">
    <div className="buyer-workspace-heading"><div><small>LAND SEARCH</small>
      <h2>Find land for buyers</h2><p>Use current buyer criteria to search and review saved parcels.</p>
    </div></div>
    {!rows && !error && <p role="status">Loading buyer list…</p>}
    {error && <p role="alert">{error} <button onClick={() => setRetry(n => n + 1)}>Retry</button></p>}
    {rows && <>
      <label>Buyer list
        <select value={selection} onChange={e => onScopeChange(e.target.value === "all"
          ? allBuyers() : { all: false, ids: [e.target.value] })}>
          <option value="all">All current buyers</option>
          {selection === "batch" && <option value="batch" disabled>Selected buyer list</option>}
          {!scope.all && scope.ids.length === 1 && missing &&
            <option value={selection} disabled>Unavailable buyer</option>}
          {[...current].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      {missing ? <p role="alert">A selected buyer is no longer current or available.
        <button onClick={() => onScopeChange(allBuyers())}>Select all current buyers</button></p> :
        !current.size ? <p>No current buyer criteria. <button onClick={onBuyers}>Review buyers</button></p> :
        <ParcelWorkbench key={JSON.stringify([scope.all, scope.ids])}
          scope={scope} refreshKey={request} onMarketChange={market => onScopeChange({ ...scope, market })}
          call={async (...args) => {
            try { return await buyerPipeline(...args); }
            catch (e) { if (e instanceof Error && e.message === "Sign in again") onUnauthorized(); throw e; }
          }} onUnauthorized={onUnauthorized}
          onCreated={async (row, check) => onOpen({ seller: row.id, buyer: check.buyer, index: check.index })}/>}
    </>}
    <details><summary>Other parcel discovery tools</summary>
      <ParcelDiscovery onUnauthorized={onUnauthorized} onViewPipeline={onPipeline}/>
    </details>
  </section>;
}
