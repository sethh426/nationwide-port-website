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
  return <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6"><section className="w-full max-w-5xl space-y-5"><h1 className="text-3xl font-bold">PORT Intelligence</h1><p>Private administrator access</p>{authenticated ? <button disabled={busy} onClick={async()=>{setBusy(true);try{await post("logout",{});setAuthenticated(false);setMessage("Signed out.");}catch{setMessage("Sign-out failed. Retry.");}finally{setBusy(false);}}}>Sign out</button> : <><button className="w-full rounded bg-emerald-700 p-3" disabled={busy} onClick={()=>run(false)}>Sign in with passkey</button><details><summary>Initial administrator setup</summary><input className="w-full border p-2" type="password" autoComplete="off" value={secret} onChange={e=>setSecret(e.target.value)} placeholder="Enrollment token" aria-label="Enrollment token"/><button disabled={busy || !secret} onClick={()=>run(true)}>Register passkey</button></details></>}{authenticated && <><NationalCoverage onUnauthorized={onUnauthorized}/><ParcelDiscovery onUnauthorized={onUnauthorized}/><LiveRecords onUnauthorized={onUnauthorized}/></>}<p role="status">{message}</p></section></main>;
}
