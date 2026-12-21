import React, { useState } from "react";

const statuses = [
 "new","contacted","qualified","matched",
 "negotiating","disqualified","archived"
];

export function LeadManager({record,onUnauthorized,onSaved}:{
 record:Record<string,unknown>;
 onUnauthorized:()=>void;
 onSaved?:()=>void;
}) {
 const management = record.management as
  {notes?:string} | undefined;

 const [status,setStatus]=useState(String(record.status??"new"));
 const [notes,setNotes]=useState(management?.notes??"");
 const [date,setDate]=useState(String(record.followUpDate??""));
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [history,setHistory]=useState<any[]>([]);

 async function save(){
  setBusy(true);
  setMessage("Saving...");
  try {
   const r=await fetch("/api/admin/leads/update",{
    method:"POST",
    credentials:"same-origin",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({
     id:record.id,status,notes,
     followUpDate:date||null
    })
   });
   if(r.status===401){onUnauthorized();return;}
   if(!r.ok)throw Error();
   setMessage("Changes saved.");
   setHistory([]);
   onSaved?.();
  } catch {
   setMessage("Save failed. Please retry.");
  } finally {setBusy(false);}
 }

 async function loadHistory(){
  setBusy(true);
  try {
   const r=await fetch(
    "/api/admin/leads/"+encodeURIComponent(String(record.id))+"/activity",
    {credentials:"same-origin",cache:"no-store"}
   );
   if(r.status===401){onUnauthorized();return;}
   if(!r.ok)throw Error();
   const data=await r.json();
   if(!Array.isArray(data))throw Error();
   setHistory(data);
   setMessage(data.length?"History loaded.":"No activity yet.");
  } catch {
   setMessage("Unable to load history.");
  } finally {setBusy(false);}
 }

 return <details className="port-manager">
  <summary>Manage lead · {status}</summary>
  <label>Lead status
   <select value={status}
    disabled={busy||record.status==="converted"}
    onChange={e=>setStatus(e.target.value)}>
    {record.status==="converted"&&
     <option value="converted">Converted</option>}
    {statuses.map(s=>
     <option key={s} value={s}>{s}</option>)}
   </select>
  </label>
  <label>Follow-up date
   <input type="date" value={date}
    disabled={busy}
    onChange={e=>setDate(e.target.value)}/>
  </label>
  <label>Private notes
   <textarea rows={4} maxLength={10000}
    value={notes} disabled={busy}
    placeholder="Contact history and next steps..."
    onChange={e=>setNotes(e.target.value)}/>
  </label>
  <div className="port-actions">
   <button disabled={busy||record.status==="converted"}
    onClick={save}>Save changes</button>
   <button disabled={busy}
    onClick={loadHistory}>Activity history</button>
  </div>
  <p role="status">{message}</p>
  {history.map(h=><div className="port-event" key={h.id}>
   <small>{new Date(h.createdAt).toLocaleString()}</small>
   <strong>{h.action==="outreach_recorded"?h.data?.channel+" · "+h.data?.outcome:h.data?.previousStatus&&h.data?.status?h.data.previousStatus+" → "+h.data.status:String(h.action??"Activity")}</strong>
   <p>{h.data?.notes}</p>
   <small>Follow-up: {h.data?.followUpDate||"None"}</small>
  </div>)}
 </details>;
}
