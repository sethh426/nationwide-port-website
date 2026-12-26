import React, { useEffect, useState } from "react";
import type { PairKey } from "../lib/workspace-navigation";

type Match = PairKey & {
  name: string; buyerName: string; property: string; status: string;
  guide?: { next?: { title: string; instruction: string }; state: string };
};
type Board = {
  buyers: unknown[]; confirmations: { status: string }[];
  counts: { Priority: number; Matched: number; Review: number };
  matches: Match[]; warning?: string;
};
type Props = {
  onBuyers: () => void; onDiscovery: () => void; onPipeline: () => void;
  onOpen: (pair: PairKey) => void; onUnauthorized: () => void;
};

export function TodayWorkspace({ onBuyers, onDiscovery, onPipeline, onOpen, onUnauthorized }: Props) {
  const [board, setBoard] = useState<Board>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false); setBoard(undefined);
    async function load(filter: string) {
      const r = await fetch("/api/admin/pipeline", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ action: "board", all: true, ids: [], filter, page: 0 }),
      });
      if (r.status === 401) { onUnauthorized(); throw Error(); }
      if (!r.ok) throw Error();
      const data = await r.json();
      if (!Array.isArray(data.buyers) || !Array.isArray(data.confirmations) ||
          !Array.isArray(data.matches) || !data.counts) throw Error();
      return data as Board;
    }
    async function refresh() {
      try {
        let data = await load("Priority");
        if (!data.warning && !data.matches.length) {
          if (data.counts.Matched) data = await load("Matched");
          else if (data.counts.Review) data = await load("Review");
        }
        if (!controller.signal.aborted) setBoard(data);
      } catch { if (!controller.signal.aborted) setFailed(true); }
    }
    void refresh();
    return () => controller.abort();
  }, [attempt, onUnauthorized]);
  if (failed) return <section className="today-hero" role="alert">
    <h2>Today’s status is unavailable</h2><p>Retry to see current work.</p>
    <button className="port-action-primary" onClick={() => setAttempt(n => n + 1)}>Retry status</button>
  </section>;
  if (!board) return <section className="today-hero" aria-busy="true" role="status">
    <h2>Checking today’s work</h2><p>Loading the latest pipeline evidence.</p>
  </section>;
  const current = board.confirmations.filter(c => c.status === "Current").length;
  const first = board.matches[0];
  const next = first?.guide?.next?.title ?? "Review opportunity";
  return <section className="today-workspace" aria-label="Today’s workspace">
    <div className="today-hero">
      <small>YOUR NEXT ACTION</small>
      {board.warning ? <>
        <h2>Review buyers individually</h2><p>{board.warning}</p>
        <button className="port-action-primary" onClick={onBuyers}>Open buyers →</button>
      </> : !current ? <>
        <h2>{board.buyers.length ? "Confirm buyer criteria" : "Add buyer criteria"}</h2>
        <p>Verify the buyer’s area, budget and restrictions before matching land.</p>
        <button className="port-action-primary" onClick={onBuyers}>Open buyers →</button>
      </> : first ? <>
        <h2>{next}</h2><p>{first.property} · {first.buyerName}</p>
        {first.guide?.next && <p className="today-instruction">{first.guide.next.instruction}</p>}
        <button className="port-action-primary" onClick={() => onOpen({ seller: first.seller, buyer: first.buyer, index: first.index })}>Open review →</button>
      </> : <>
        <h2>Find candidate land</h2><p>Current buyer criteria are available. Search a supported market to find parcels for review.</p>
        <button className="port-action-primary" onClick={onDiscovery}>Open land search →</button>
      </>}
    </div>
    {!board.warning && <div className="today-stats" aria-label="Pipeline counts">
      <div><span>Priority comparisons</span><strong>{board.counts.Priority}</strong></div>
      <div><span>Matched</span><strong>{board.counts.Matched}</strong></div>
      <div><span>In review</span><strong>{board.counts.Review}</strong></div>
    </div>}
    {!board.warning && current > 0 && board.matches.length > 1 && <section className="today-list">
      <h2>More to review</h2>
      {board.matches.slice(1, 4).map(row => <button key={row.seller + row.buyer + row.index} onClick={() => onOpen({ seller: row.seller, buyer: row.buyer, index: row.index })}>
        <span><strong>{row.property}</strong><small>{row.buyerName} · {row.guide?.next?.title ?? row.status}</small></span>
        <span aria-hidden="true">→</span>
      </button>)}
    </section>}
    <button className="today-pipeline-link" onClick={onPipeline}>View full pipeline →</button>
    <p className="today-note">Counts represent buyer–property comparisons. Review does not authorize outreach or a contract.</p>
  </section>;
}
