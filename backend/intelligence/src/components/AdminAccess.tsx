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
  const [view,setView]=useState<"records"|"discovery"|"coverage"|"plan">("records");
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const onUnauthorized = useCallback(() => { setAuthenticated(false); setMessage("Session expired. Sign in again."); }, []);
  useEffect(() => { const c = new AbortController(); fetch('/api/admin/status',{credentials:'same-origin',cache:'no-store',signal:c.signal}).then(r=>{if(r.ok&&!c.signal.aborted)setAuthenticated(true);}).catch(()=>{}); return ()=>c.abort(); }, []);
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
  return <main className={"port-shell "+(authenticated?"port-signed-in":"port-signed-out")}><section className="port-workspace"><header className="port-brand"><div className="port-wordmark"><span className="port-mark" aria-hidden="true">◈</span> PORT <small>PRIVATE INTELLIGENCE</small></div><div className="port-heading"><small>OPERATIONS / NATIONWIDE</small><h1>Command center</h1><p>Property intelligence · Acquisition operations</p></div></header>{authenticated ? <button className="port-signout" disabled={busy} onClick={async()=>{setBusy(true);try{await post("logout",{});setAuthenticated(false);setMessage("Signed out.");}catch{setMessage("Sign-out failed. Retry.");}finally{setBusy(false);}}}>Sign out</button> : <><button className="w-full rounded bg-emerald-700 p-3" disabled={busy} onClick={()=>run(false)}>Sign in with passkey</button><details><summary>Initial administrator setup</summary><input className="w-full border p-2" type="password" autoComplete="off" value={secret} onChange={e=>setSecret(e.target.value)} placeholder="Enrollment token" aria-label="Enrollment token"/><button disabled={busy || !secret} onClick={()=>run(true)}>Register passkey</button></details></>}{authenticated && <><nav className="port-primary" aria-label="Workspace"><span className="port-nav-label">WORKSPACE</span>{(["records","discovery","coverage","plan"] as const).map(v=><button key={v} aria-pressed={view===v} onClick={()=>{setOpenProperties(false);setView(v);}}><span aria-hidden="true" className="port-nav-icon">{{records:"▤",discovery:"⌖",coverage:"◎",plan:"▦"}[v]}</span>{{records:"Deal pipeline",discovery:"Find land",coverage:"Coverage",plan:"Master plan"}[v]}</button>)}</nav><div className="port-content">{view==="records"?<LiveRecords onUnauthorized={onUnauthorized} initialSection={openProperties?"properties":"inquiries"}/>:view==="discovery"?<ParcelDiscovery onUnauthorized={onUnauthorized} onViewPipeline={()=>{setOpenProperties(true);setView("records");}}/>:view==="coverage"?<NationalCoverage onUnauthorized={onUnauthorized}/>:<MasterPlan/>}</div></>}<p className="port-session-message" role="status">{message}</p></section></main>;
}
