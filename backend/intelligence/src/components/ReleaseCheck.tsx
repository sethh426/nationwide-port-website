import React, { useEffect, useState } from "react";
import type { deploymentStatus } from "../../server/release-health";

declare const __PORT_BUILD__: string | null;
type State = Awaited<ReturnType<typeof deploymentStatus>>;
const app = typeof __PORT_BUILD__ === "string" ? __PORT_BUILD__ : null;
export function releaseSummary(data: State, build: string | null) {
  const same = !!build && /^[a-f0-9]{40}$/.test(build) && data.commit === build;
  const writes =
    data.access?.writable === true &&
    data.access?.parcels === true &&
    data.access?.inquiries === true &&
    data.access?.activity === true;
  const paused = data.paidFlag === false && data.deliveryFlag === false;
  const label = !same
    ? "Check release versions"
    : !writes
      ? "Check database access"
      : !paused
        ? "Review outbound settings"
        : data.discovery !== true
          ? "Florida search paused"
          : "Ready for a no-spend pilot";
  return { label, same, writes, paused };
}

type Audit = {
  database?: { status?: string };
  huggingface?: { status?: string; model?: string };
  apify?: { auth?: string; billingReviewed?: boolean };
  buyers?: { activeBuyerRecords?: number; currentWithBudgetAndArea?: number; matches?: number | null };
  docusign?: {
    deliveryEnabled?: boolean;
    templates?: Record<string, {
      status?: string;
      sellerRole?: boolean;
      signatureTab?: boolean;
      requiredTextTabsPresent?: boolean;
    }>;
  };
};

export function ReleaseCheck({
  onUnauthorized, onNext,
}: {
  onUnauthorized: () => void;
  onNext?: () => void;
}) {
  const [data, setData] = useState<State>();
  const [error, setError] = useState(false);
  const [run, retry] = useState(0);
  const [audit, setAudit] = useState<Audit>();
  const [checking, setChecking] = useState(false);
  const [auditError, setAuditError] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    setError(false);
    setData(undefined);
    fetch("/api/admin/release", {
      credentials: "same-origin", cache: "no-store", signal: c.signal,
    }).then(async r => {
      if (c.signal.aborted) return;
      if (r.status === 401) { onUnauthorized(); return; }
      if (!r.ok) throw Error();
      const d: State = await r.json();
      if (!d?.access || !Number.isFinite(Date.parse(d.checkedAt))) throw Error();
      if (!c.signal.aborted) setData(d);
    }).catch(() => { if (!c.signal.aborted) setError(true); });
    return () => c.abort();
  }, [run, onUnauthorized]);

  async function checkConnections() {
    if (checking) return;
    setChecking(true);
    setAudit(undefined);
    setAuditError(false);
    try {
      const r = await fetch("/api/admin/connections", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: "{}",
      });
      if (r.status === 401) { onUnauthorized(); return; }
      if (!r.ok) throw Error();
      const result: Audit = await r.json();
      if (!result || typeof result !== "object") throw Error();
      setAudit(result);
    } catch { setAuditError(true); }
    finally { setChecking(false); }
  }

  const state = data && releaseSummary(data, app);
  const flag = (v: boolean) => v === true ? "Enabled" : v === false ? "Off" : "Unknown";
  const short = (v: string | null) => v && /^[a-f0-9]{40}$/.test(v) ? v.slice(0, 12) : "Unavailable";
  const needsReview = !!audit && (
    audit.database?.status !== "connected" || audit.huggingface?.status !== "ready" || audit.apify?.auth !== "Authenticated" ||
    !audit.buyers?.currentWithBudgetAndArea
  );

  return (
    <section className="port-start-card" aria-labelledby="connection-title">
      <div className="port-start-heading">
        <small>WORKSPACE SETUP</small>
        <h2 id="connection-title">Check live connections</h2>
        <p>Verify the database, Apify, buyer records and contract settings before starting a pilot.</p>
      </div>
      <div className="port-start-actions">
        <button className={audit && onNext ? "port-action-secondary" : "port-action-primary"} disabled={checking} onClick={() => void checkConnections()}>
          {checking ? "Checking connections…" : audit ? "Verify again" : "Verify live connections"}
        </button>
        {audit && onNext && <button className="port-action-primary" onClick={onNext}>Next · Review buyers →</button>}
      </div>
      {auditError && <p role="alert">Connection check unavailable. Try again.</p>}
      {audit && <div className="port-check-results" aria-live="polite">
        <p className="port-check-note">{needsReview
          ? "Some setup needs review. You can still review buyer records."
          : "Connection check complete. Review the results before starting a pilot."}</p>
        <div className="strategy-row">Database <b>{audit.database?.status ?? "Unverified"}</b></div>
        <div className="strategy-row">Hugging Face tokenizer <b>{audit.huggingface?.status ?? "Unverified"}</b></div>
        <div className="strategy-row">Apify authentication <b>{audit.apify?.auth ?? "Unverified"}</b></div>
        <div className="strategy-row">Apify billing reviewed <b>{audit.apify?.billingReviewed === undefined ? "Unverified" : audit.apify.billingReviewed ? "Yes" : "No"}</b></div>
        <div className="strategy-row">Buyer records <b>{audit.buyers?.activeBuyerRecords ?? "Unverified"}</b></div>
        <div className="strategy-row">Current buyer criteria <b>{audit.buyers?.currentWithBudgetAndArea ?? "Unverified"}</b></div>
        <div className="strategy-row">Matched pairs <b>{audit.buyers?.matches ?? "Unverified"}</b></div>
        <div className="strategy-row">Contract delivery <b>{audit.docusign?.deliveryEnabled === undefined ? "Unverified" : audit.docusign.deliveryEnabled ? "Enabled" : "Off"}</b></div>
        {Object.entries(audit.docusign?.templates ?? {}).map(([region, item]) =>
          <div className="strategy-row" key={region}>DocuSign {region}
            <b>{item.status === "readable"
              ? item.sellerRole && item.signatureTab && item.requiredTextTabsPresent ? "Template readable" : "Template needs review"
              : item.status ?? "Unverified"}</b>
          </div>)}
        <p>Read-only check. No paid lookup or contract was created or sent.</p>
      </div>}
      <details className="port-release-details">
        <summary>Technical release details · {state?.label ?? (error ? "Unavailable" : "Checking…")}</summary>
        {error && <p role="alert">Unable to verify the private API and storage. Pause new acquisitions until checked.</p>}
        {data && state && <>
          <div className="strategy-row">Admin build <b>{short(app)}</b></div>
          <div className="strategy-row">Running API <b>{short(data.commit)}</b></div>
          <div className="strategy-row">Storage and encryption check <b>Passed</b></div>
          <div className="strategy-row">Workflow database permissions <b>{state.writes ? "Passed" : "Review required"}</b></div>
          {!state.writes && <p>Check writable database access, parcel inserts, inquiry updates and activity records.</p>}
          <div className="strategy-row">Florida discovery switch <b>{flag(data.discovery)}</b></div>
          <div className="strategy-row">Apify billing approval <b>{flag(data.paidFlag)}</b></div>
          <div className="strategy-row">Contract delivery switch <b>{flag(data.deliveryFlag)}</b></div>
          <p>{new Date(data.checkedAt).toLocaleString()} · Read-only release check.</p>
        </>}
        <button className="port-action-secondary" disabled={!data && !error} onClick={() => retry(n => n + 1)}>Refresh release details</button>
      </details>
    </section>
  );
}
