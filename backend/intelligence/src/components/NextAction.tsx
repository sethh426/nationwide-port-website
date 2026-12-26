import React, { useEffect, useState } from "react";

export function focusWorkspace(id: string) {
  const element = document.getElementById(id);
  if (!element) return;
  element.scrollIntoView({ behavior: "smooth", block: "center" });
  element.focus({ preventScroll: true });
}

export function NextAction({ title, description, label, onAction, stage }: {
  title: string; description: string; label?: string; onAction?: () => void; stage: string;
}) {
  return <aside className="next-action" aria-label="Recommended next action">
    <div className="next-action-copy">
      <small>{stage}</small>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
    {label && onAction && <button type="button" onClick={onAction}>{label} <span aria-hidden="true">→</span></button>}
  </aside>;
}

type Overview = {
  buyers: unknown[]; confirmations: {status: string}[]; sellerCount: number;
  counts: {Priority: number}; warning?: string;
};

export function OverviewAction({ onBuyers, onDiscovery, onUnauthorized }: {
  onBuyers: () => void; onDiscovery: () => void; onUnauthorized: () => void;
}) {
  const [data, setData] = useState<Overview>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    setFailed(false); setData(undefined);
    fetch("/api/admin/pipeline", { method:"POST", credentials:"same-origin", cache:"no-store",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({action:"board", all:true, ids:[], filter:"Priority", page:0}), signal:c.signal })
      .then(async r => {
        if (r.status === 401) { onUnauthorized(); return; }
        if (!r.ok) throw Error();
        const d = await r.json();
        if (!Array.isArray(d.buyers) || !Array.isArray(d.confirmations) || !d.counts) throw Error();
        if (!c.signal.aborted) setData(d);
      }).catch(() => { if (!c.signal.aborted) setFailed(true); });
    return () => c.abort();
  }, [attempt, onUnauthorized]);
  if (failed) return <NextAction stage="STATUS UNAVAILABLE" title="Check workspace status"
    description="PORT could not verify the current pipeline. Retry before choosing the next step."
    label="Retry status" onAction={() => setAttempt(n => n + 1)}/>;
  if (!data) return <NextAction stage="CHECKING" title="Checking your next step"
    description="Loading current buyer and seller evidence."/>;
  const current = data.confirmations.filter(c => c.status === "Current").length;
  if (!current) return <NextAction stage="NEXT ACTION · 01" title={data.buyers.length ? "Review buyer confirmation" : "Add buyer criteria"}
    description="Confirm the buyer’s area, price and restrictions directly before using demand for matching."
    label="Open buyers" onAction={onBuyers}/>;
  if (data.warning) return <NextAction stage="NEXT ACTION" title="Review buyers individually"
    description={data.warning} label="Open buyers" onAction={onBuyers}/>;
  if (data.counts.Priority > 0) return <NextAction stage="NEXT ACTION · 03" title="Review priority matches"
    description={data.counts.Priority + " priority comparisons need evidence review. Check availability, ownership and pricing before outreach."}
    label="Review matches" onAction={onBuyers}/>;
  return <NextAction stage="NEXT ACTION · 02" title="Find candidate land"
    description={current + " current buyer criteria. Search a supported market, then verify each candidate’s off-market status."
    } label="Open land search" onAction={onDiscovery}/>;
}
