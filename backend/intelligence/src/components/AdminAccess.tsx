import { NextAction, focusWorkspace } from "./NextAction";
import { TodayWorkspace } from "./TodayWorkspace";
import { readPosition, savePosition, clearPosition, type WorkspaceView, type PairKey } from "../lib/workspace-navigation";
import { PropSignalWorkspace } from "./PropSignalWorkspace";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { ReleaseCheck } from "./ReleaseCheck";
import { AcquisitionFlow } from "./AcquisitionFlow";
import { ListReview } from "./ListReview";
import { RevenueDashboard } from "./RevenueDashboard";
import { MasterPlan } from "./MasterPlan";
import { BuyerLandWorkspace } from "./BuyerLandWorkspace";
import { allBuyers, readBuyerScope, saveBuyerScope, clearBuyerScope } from "../lib/buyer-scope";
import { NationalCoverage } from "./NationalCoverage";
import { LiveRecords } from "./LiveRecords";

type View = WorkspaceView;
const titles: Record<View, string> = {
  overview: "Today",
  flow: "Buyers & matches",
  discovery: "Find land",
  records: "Deal pipeline",
  list: "Seller review",
  coverage: "National coverage",
  plan: "Operational roadmap",
  propsignal: "PropSignal intelligence",
};
const primary: { id: View; label: string; path: string }[] = [
  { id: "overview", label: "Today", path: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z" },
  { id: "flow", label: "Buyers", path: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 21v-2a4 4 0 0 0-3-3.9 M16 3.2a4 4 0 0 1 0 7.6" },
  { id: "discovery", label: "Find land", path: "M12 21s7-5 7-12a7 7 0 1 0-14 0c0 7 7 12 7 12z M12 7v4 M10 9h4" },
  { id: "records", label: "Pipeline", path: "M4 6h16 M4 12h12 M4 18h8 M18 10v4 M16 12h4" },
];
const moreItems: View[] = ["propsignal", "list", "coverage", "plan"];

async function post(path: string, body: unknown) {
  const response = await fetch("/api/admin/" + path, {
    method: "POST", credentials: "same-origin",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Request failed");
  return response.json();
}

function NavIcon({ path }: { path: string }) {
  return <svg className="port-nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>;
}

export function AdminAccess() {
  const [buyerScope, setBuyerScope] = useState(readBuyerScope);
  const [landRequest, setLandRequest] = useState(0);
  const [propertiesRequest, setPropertiesRequest] = useState(0);
  const [restored] = useState(readPosition);
  const [view, setView] = useState<View>(restored.view);
  const [selectedPair, setSelectedPair] = useState<PairKey | null>(restored.pair);
  const [openRequest, setOpenRequest] = useState<{ key: number; pair: PairKey } | null>(
    restored.pair ? { key: 0, pair: restored.pair } : null);
  const requestCounter = useRef(0);
  const [parcelRequest, setParcelRequest] = useState<{key:number; assessmentId:string} | null>(null);
  const [visited, setVisited] = useState<View[]>(() => Array.from(new Set<View>([
    ...(restored.pair ? ["flow" as View] : []),
    ...(restored.view !== "overview" ? [restored.view] : []),
  ])));
  const onSelectionChange = useCallback((pair: PairKey | null) => setSelectedPair(pair), []);

  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const onUnauthorized = useCallback(() => {
    clearPosition(); clearBuyerScope(); setBuyerScope(allBuyers()); setSelectedPair(null); setOpenRequest(null); setParcelRequest(null);
    setAuthenticated(false);
    setVisited([]); setView("overview"); setPropertiesRequest(0); setMoreOpen(false);
    setMessage("Session expired. Sign in again.");
  }, []);

  useEffect(() => {
    if (authenticated) savePosition({ view, pair: selectedPair });
  }, [authenticated, view, selectedPair]);
  useEffect(() => {
    if (authenticated) saveBuyerScope(buyerScope);
  }, [authenticated, buyerScope]);

  useEffect(() => {
    const c = new AbortController();
    fetch("/api/admin/status", { credentials: "same-origin", cache: "no-store", signal: c.signal })
      .then(r => { if (r.ok && !c.signal.aborted) setAuthenticated(true); }).catch(() => {});
    return () => c.abort();
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("port-admin-lock") : null;
    const lock = () => { setPropertiesRequest(0); setView("overview"); setVisited([]); setMoreOpen(false); onUnauthorized(); };
    if (channel) channel.onmessage = lock;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        lock(); channel?.postMessage("lock"); void post("logout", {}).catch(() => {});
      }, 15 * 60 * 1000);
    };
    reset();
    window.addEventListener("pointerdown", reset);
    window.addEventListener("keydown", reset);
    return () => {
      channel?.close(); clearTimeout(timer);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [authenticated, onUnauthorized]);

  useEffect(() => {
    if (!authenticated) return;
    let controller: AbortController | undefined;
    const cover = () => { document.documentElement.dataset.portPrivateHidden = "true"; };
    const resume = async () => {
      controller?.abort();
      cover();
      if (document.hidden) return;
      const current = new AbortController();
      controller = current;
      try {
        const response = await fetch("/api/admin/status", {
          credentials: "same-origin", cache: "no-store", signal: current.signal,
        });
        if (!response.ok) throw Error("Session unavailable");
        if (!current.signal.aborted) delete document.documentElement.dataset.portPrivateHidden;
      } catch {
        if (!current.signal.aborted) {
          onUnauthorized();
          delete document.documentElement.dataset.portPrivateHidden;
        }
      }
    };
    if (document.hidden) cover();
    document.addEventListener("visibilitychange", resume);
    return () => {
      controller?.abort();
      document.removeEventListener("visibilitychange", resume);
      delete document.documentElement.dataset.portPrivateHidden;
    };
  }, [authenticated, onUnauthorized]);

  useEffect(() => {
    if (!moreOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
        moreRef.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [moreOpen]);

  function navigate(next: View, properties = false) {
    if (next === "discovery") setLandRequest(n => n + 1);
    if (next === "records" && properties) setPropertiesRequest(n => n + 1);
    if (next !== "overview") setVisited(old => old.includes(next) ? old : [...old, next]);
    setView(next);
    setMoreOpen(false);
    window.scrollTo({ top: 0 });
  }

  function openOpportunity(pair: PairKey) {
    setParcelRequest(null);
    setOpenRequest({ key: ++requestCounter.current, pair });
    navigate("flow");
  }

  function openParcel(assessmentId: string) {
    setOpenRequest(null);
    setSelectedPair(null);
    setParcelRequest({ key: ++requestCounter.current, assessmentId });
    navigate("flow");
  }

  async function run(enroll: boolean) {
    setBusy(true); setMessage("");
    try {
      const prefix = enroll ? "enroll" : "login";
      const data = await post(prefix + "/options", enroll ? { secret } : {});
      const response = enroll
        ? await startRegistration({ optionsJSON: data.options })
        : await startAuthentication({ optionsJSON: data.options });
      await post(prefix + "/verify", { attempt: data.attempt, response, ...(enroll ? { secret } : {}) });
      setSecret("");
      if (enroll) setMessage("Passkey registered. Sign in to continue.");
      else { setAuthenticated(true); setMessage("Authenticated."); }
    } catch {
      setMessage("Unable to complete the request. Check your passkey or enrollment configuration.");
    } finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    try {
      await post("logout", {});
      clearPosition(); clearBuyerScope(); setBuyerScope(allBuyers()); setSelectedPair(null); setOpenRequest(null); setParcelRequest(null);
      setAuthenticated(false); setView("overview"); setVisited([]); setPropertiesRequest(0); setMoreOpen(false);
      if (typeof BroadcastChannel === "function") {
        const bus = new BroadcastChannel("port-admin-lock"); bus.postMessage("lock"); bus.close();
      }
      setMessage("Signed out.");
    } catch { setMessage("Sign-out failed. Retry."); }
    finally { setBusy(false); }
  }

  return (
    <main className={"port-shell " + (authenticated ? "port-signed-in" : "port-signed-out")}>
      <section className="port-workspace">
        <header className="port-brand">
          <div className="port-wordmark">
            <svg className="port-mark" aria-hidden="true" width="34" height="34" viewBox="0 0 34 34" fill="none">
              <circle cx="17" cy="17" r="16" stroke="currentColor"/>
              <path d="M5 23 14 14l6 6 5-5 4 8H5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
              <circle cx="23" cy="10" r="2.5" fill="currentColor"/>
            </svg>
            PORT <small>PRIVATE INTELLIGENCE</small>
          </div>
          <div className="port-heading">
            <small>OPERATIONS / NATIONWIDE</small>
            <h1>{authenticated ? titles[view] : "Private workspace"}</h1>
            <p>{authenticated ? "Acquisition operations / PORT" : "Sign in to review buyer demand and off-market parcels."}</p>
          </div>
        </header>
        {authenticated ? <button className="port-signout" disabled={busy} onClick={() => void signOut()}>Sign out</button> : <>
          <button className="w-full rounded bg-emerald-700 p-3" disabled={busy} onClick={() => void run(false)}>Sign in with passkey</button>
          <details>
            <summary>Initial administrator setup</summary>
            <input className="w-full border p-2" type="password" autoComplete="off" value={secret}
              onChange={e => setSecret(e.target.value)} placeholder="Enrollment token" aria-label="Enrollment token"/>
            <button disabled={busy || !secret} onClick={() => void run(true)}>Register passkey</button>
          </details>
        </>}
        {authenticated && <>
          <nav className="port-primary" aria-label="Workspace">
            <span className="port-nav-label">WORKSPACE</span>
            {primary.map(item => <button key={item.id} aria-current={view === item.id ? "page" : undefined}
              aria-pressed={view === item.id} onClick={() => navigate(item.id)}>
              <NavIcon path={item.path}/><span>{item.label}</span>
            </button>)}
            <div className="port-more" ref={moreRef}>
              <button aria-expanded={moreOpen} aria-controls="port-more-panel"
                aria-pressed={moreItems.includes(view)} onClick={() => setMoreOpen(v => !v)}>
                <NavIcon path="M5 12h.01 M12 12h.01 M19 12h.01"/><span>More</span>
              </button>
              {moreOpen && <div id="port-more-panel" className="port-more-panel">
                {moreItems.map(id => <button key={id} aria-current={view === id ? "page" : undefined}
                  onClick={() => navigate(id)}>{titles[id]}</button>)}
              </div>}
            </div>
          </nav>
          <div className="port-content">
            {view === "overview" && <section className="port-console port-overview">
              <TodayWorkspace onBuyers={() => navigate("flow")} onDiscovery={() => navigate("discovery")}
                onPipeline={() => navigate("records", true)} onOpen={openOpportunity} onUnauthorized={onUnauthorized}/>
              <details className="today-secondary"><summary>Revenue and system checks</summary>
                <ReleaseCheck onUnauthorized={onUnauthorized} onNext={() => navigate("flow")}/>
                <RevenueDashboard onUnauthorized={onUnauthorized}/>
              </details>
            </section>}
            {visited.length > 0 && <div className="workspace-resume" aria-label="Opened workspaces">
              <span>Open workspaces</span>
              {visited.map(id => <button key={id} aria-pressed={view === id} onClick={() => navigate(id)}>{titles[id]}</button>)}
            </div>}
            {view !== "overview" && <button className="port-back" onClick={() => navigate("overview")}><span aria-hidden="true">←</span> Today</button>}
            {visited.map(id => <div key={id} hidden={view !== id} style={view !== id ? {display:"none"} : undefined}>
              {id === "flow" ? <AcquisitionFlow close={() => navigate("overview")} onUnauthorized={onUnauthorized}
                openRequest={openRequest} parcelRequest={parcelRequest} onSelectionChange={onSelectionChange}
                buyerScope={buyerScope} onBuyerScopeChange={setBuyerScope} onFindLand={() => navigate("discovery")}/> : id === "discovery" ?
                <BuyerLandWorkspace scope={buyerScope} onScopeChange={setBuyerScope} onOpen={openOpportunity}
                  onBuyers={() => navigate("flow")} onPipeline={() => navigate("records", true)}
                  onUnauthorized={onUnauthorized} request={landRequest}/> :
                id === "records" ? <>
                  <NextAction stage="PIPELINE" title="Review saved records"
                    description="Check the evidence and current listing status before advancing any parcel. A tax record alone does not prove it is off-market."
                    label="Go to records" onAction={() => focusWorkspace("records-workspace")}/>
                  <div id="records-workspace" tabIndex={-1}><LiveRecords onUnauthorized={onUnauthorized} propertiesRequest={propertiesRequest} onContinue={openParcel} onOpenPair={openOpportunity}/></div>
                </> : id === "propsignal" ? <>
                  <NextAction stage="MARKET INTELLIGENCE" title="Review your PropSignal connection"
                    description="Check connection status and the available market signals before using them for decisions." label="Go to workspace" onAction={() => focusWorkspace("propsignal-workspace")}/>
                  <div id="propsignal-workspace" tabIndex={-1}><PropSignalWorkspace onUnauthorized={onUnauthorized}/></div>
                </> : id === "list" ? <>
                  <NextAction stage="SELLER REVIEW" title="Review seller evidence"
                    description="Check held records and resolve missing evidence before outreach." label="Go to seller review" onAction={() => focusWorkspace("seller-review-workspace")}/>
                  <div id="seller-review-workspace" tabIndex={-1}><ListReview onUnauthorized={onUnauthorized}/></div>
                </> : id === "coverage" ? <>
                  <NextAction stage="COVERAGE" title="Check available data sources"
                    description="Verify live coverage for the state you intend to search." label="Go to coverage" onAction={() => focusWorkspace("coverage-workspace")}/>
                  <div id="coverage-workspace" tabIndex={-1}><NationalCoverage onUnauthorized={onUnauthorized}/></div>
                </> : <MasterPlan/>}
            </div>)}
          </div>
        </>}
        <p className="port-session-message" role="status">{message}</p>
      </section>
    </main>
  );
}

