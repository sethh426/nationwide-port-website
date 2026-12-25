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

export function ReleaseCheck({
  onUnauthorized,
}: {
  onUnauthorized: () => void;
}) {
  const [data, setData] = useState<State>(),
    [error, setError] = useState(false),
    [run, retry] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    setError(false);
    setData(undefined);
    fetch("/api/admin/release", {
      credentials: "same-origin",
      cache: "no-store",
      signal: c.signal,
    })
      .then(async (r) => {
        if (c.signal.aborted) return;
        if (r.status === 401) {
          onUnauthorized();
          return;
        }
        if (!r.ok) throw Error();
        const d: State = await r.json();
        if (!d?.access || !Number.isFinite(Date.parse(d.checkedAt)))
          throw Error();
        if (!c.signal.aborted) setData(d);
      })
      .catch(() => {
        if (!c.signal.aborted) setError(true);
      });
    return () => c.abort();
  }, [run, onUnauthorized]);
  const state = data && releaseSummary(data, app);
  const flag = (v: boolean) =>
    v === true ? "Enabled" : v === false ? "Off" : "Unknown";
  const short = (value: string | null) =>
    value && /^[a-f0-9]{40}$/.test(value) ? value.slice(0, 12) : "Unavailable";
  return (
    <details className="port-manager strategy-card">
      <summary>
        Production check ·{" "}
        {state?.label ?? (error ? "Unavailable" : "Checking…")}
      </summary>
      {error && (
        <p role="alert">
          Unable to verify the private API and storage. Pause new acquisitions
          until checked.
        </p>
      )}
      {data && state && (
        <>
          <div className="strategy-row">
            Admin build<b>{short(app)}</b>
          </div>
          <div className="strategy-row">
            Running API<b>{short(data.commit)}</b>
          </div>
          <div className="strategy-row">
            Storage and encryption check<b>Passed</b>
          </div>
          <div className="strategy-row">
            Workflow database permissions
            <b>{state.writes ? "Passed" : "Review required"}</b>
          </div>
          {!state.writes && (
            <p>
              Check the writable database, parcel inserts, inquiry updates and
              activity records. Do not change permissions from this screen.
            </p>
          )}
          <div className="strategy-row">
            Florida discovery switch<b>{flag(data.discovery)}</b>
          </div>
          <div className="strategy-row">
            Apify billing approval<b>{flag(data.paidFlag)}</b>
          </div>
          <div className="strategy-row">
            Contract delivery switch<b>{flag(data.deliveryFlag)}</b>
          </div>
          <p>
            {new Date(data.checkedAt).toLocaleString()} · Read-only check.
            Verify a real buyer and parcel separately. No provider or delivery
            tests run here.
          </p>
        </>
      )}
      <button disabled={!data && !error} onClick={() => retry((n) => n + 1)}>
        Check again
      </button>
    </details>
  );
}
