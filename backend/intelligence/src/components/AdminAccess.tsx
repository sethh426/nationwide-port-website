import { ReleaseCheck } from "./ReleaseCheck";
import {AcquisitionFlow} from "./AcquisitionFlow";
import { ListReview } from "./ListReview";
import { RevenueDashboard } from "./RevenueDashboard";
import { MasterPlan } from "./MasterPlan";
import { ParcelDiscovery } from "./ParcelDiscovery";
import React, { useState, useCallback, useEffect } from "react";
import { NationalCoverage } from "./NationalCoverage";
import { LiveRecords } from "./LiveRecords";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";

async function post(path: string, body: unknown) {
  const response = await fetch("/api/admin/" + path, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error("Request failed");
  return response.json();
}
export function AdminAccess() {
  const [openProperties,setOpenProperties]=useState(false);
  const [view,setView]=useState<"overview"|"records"|"discovery"|"coverage"|"plan"|"list"|"flow">("overview");
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const onUnauthorized = useCallback(() => { setAuthenticated(false); setMessage("Session expired. Sign in again."); }, []);
  useEffect(() => { const c = new AbortController(); fetch('/api/admin/status',{credentials:'same-origin',cache:'no-store',signal:c.signal}).then(r=>{if(r.ok&&!c.signal.aborted)setAuthenticated(true);}).catch(()=>{}); return ()=>c.abort(); }, []);
  useEffect(()=>{
    if(!authenticated)return;
    const channel=typeof BroadcastChannel==="function"?new BroadcastChannel("port-admin-lock"):null;
    const lock=()=>{setOpenProperties(false);setView("overview");onUnauthorized()};
    if(channel)channel.onmessage=lock;
    let timer:ReturnType<typeof setTimeout>;
    const reset=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>{lock();channel?.postMessage("lock");void post("logout",{}).catch(()=>{})},15*60*1000);
    };
    reset();
    window.addEventListener("pointerdown",reset);
    window.addEventListener("keydown",reset);
    return ()=>{channel?.close();clearTimeout(timer);window.removeEventListener("pointerdown",reset);window.removeEventListener("keydown",reset)};
  },[authenticated,onUnauthorized]);
  async function run(enroll: boolean) {
    setBusy(true); setMessage("");
    try {
      const prefix = enroll ? "enroll" : "login";
      const data = await post(prefix + "/options", enroll ? { secret } : {});
      const response = enroll ? await startRegistration({ optionsJSON: data.options }) : await startAuthentication({ optionsJSON: data.options });
      await post(prefix + "/verify", { attempt: data.attempt, response, ...(enroll ? { secret } : {}) });
      setSecret("");
      if (enroll) setMessage("Passkey registered. Sign in to continue.");
      else { setAuthenticated(true); setMessage("Authenticated."); }
    } catch { setMessage("Unable to complete the request. Check your passkey or enrollment configuration."); }
    finally { setBusy(false); }
  }
  const navigation = [
    {id:"overview",label:"Overview",path:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"},
    {id:"records",label:"Pipeline",path:"M4 6h16 M4 12h12 M4 18h8 M18 10v4 M16 12h4"},
    {id:"discovery",label:"Find land",path:"M12 21s7-5 7-12a7 7 0 1 0-14 0c0 7 7 12 7 12z M12 7v4 M10 9h4"},
    {id:"coverage",label:"Coverage",path:"M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16"},
    {id:"plan",label:"Plan",path:"M5 4h14v16H5z M9 8h6 M9 12h6 M9 16h4"}
  ] as const;
  return <main className={"port-shell "+(authenticated?"port-signed-in":"port-signed-out")}><section className="port-workspace"><header className="port-brand"><div className="port-wordmark"><svg className="port-mark" aria-hidden="true" width="34" height="34" viewBox="0 0 34 34" fill="none"><circle cx="17" cy="17" r="16" stroke="currentColor"/><path d="M5 23 14 14l6 6 5-5 4 8H5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><circle cx="23" cy="10" r="2.5" fill="currentColor"/></svg> PORT <small>PRIVATE INTELLIGENCE</small></div><div className="port-heading"><small>OPERATIONS / NATIONWIDE</small><h1>{authenticated?({overview:"Command center",list:"Seller review",flow:"Acquisitions",records:"Deal pipeline",discovery:"Property discovery",coverage:"National coverage",plan:"Operational roadmap"}[view]):"Private workspace"}</h1><p>{authenticated?"Acquisition operations / PORT":"Sign in to review buyer demand and off-market parcels."}</p></div></header>{authenticated ? <button className="port-signout" disabled={busy} onClick={async()=>{setBusy(true);try{await post("logout",{});setAuthenticated(false);setView("overview");setOpenProperties(false);if(typeof BroadcastChannel==="function"){const bus=new BroadcastChannel("port-admin-lock");bus.postMessage("lock");bus.close()}setMessage("Signed out.");}catch{setMessage("Sign-out failed. Retry.");}finally{setBusy(false);}}}>Sign out</button> : <><button className="w-full rounded bg-emerald-700 p-3" disabled={busy} onClick={()=>run(false)}>Sign in with passkey</button><details><summary>Initial administrator setup</summary><input className="w-full border p-2" type="password" autoComplete="off" value={secret} onChange={e=>setSecret(e.target.value)} placeholder="Enrollment token" aria-label="Enrollment token"/><button disabled={busy || !secret} onClick={()=>run(true)}>Register passkey</button></details></>}{authenticated && <><nav className="port-primary" aria-label="Workspace"><span className="port-nav-label">WORKSPACE</span>{navigation.map(item=><button key={item.id} aria-pressed={view===item.id} onClick={()=>{setOpenProperties(false);setView(item.id);window.scrollTo({top:0});}}><svg className="port-nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={item.path}/></svg><span>{item.label}</span></button>)}</nav><div className="port-content">{view==="overview"?<section className="port-console port-overview"><div className="port-section-heading"><div><small>TRANSACTION INTELLIGENCE</small><h2>Business performance</h2><p>Recorded receipts, potential proceeds and closing deadlines.</p></div></div><div className="port-quick-actions"><button onClick={()=>{setOpenProperties(false);setView("records");}}>Review pipeline <span aria-hidden="true">↗</span></button><button onClick={()=>setView("discovery")}>Find opportunities <span aria-hidden="true">↗</span></button><button onClick={()=>setView("flow")}>Import buyers and match sellers ↗</button><button onClick={()=>setView("list")}>Review seller list <span aria-hidden="true">↗</span></button></div><ReleaseCheck onUnauthorized={onUnauthorized}/><RevenueDashboard onUnauthorized={onUnauthorized}/></section>:view==="flow"?<AcquisitionFlow close={()=>setView("overview")} onUnauthorized={onUnauthorized}/>:view==="list"?<ListReview onUnauthorized={onUnauthorized}/>:view==="records"?<LiveRecords onUnauthorized={onUnauthorized} initialSection={openProperties?"properties":"inquiries"}/>:view==="discovery"?<ParcelDiscovery onUnauthorized={onUnauthorized} onViewPipeline={()=>{setOpenProperties(true);setView("records");}}/>:view==="coverage"?<NationalCoverage onUnauthorized={onUnauthorized}/>:<MasterPlan/>}</div></>}<p className="port-session-message" role="status">{message}</p></section></main>;
}
