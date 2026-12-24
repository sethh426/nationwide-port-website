import {OutreachLog} from "./OutreachLog";
import {RevenueDashboard} from "./RevenueDashboard";
import {DealWorkspace} from "./DealWorkspace";
import {BuyerIntelligence} from "./BuyerIntelligence";
import {SellerContact} from "./SellerContact";
import {SavedParcels} from "./SavedParcels";
import { LeadManager } from "./LeadManager";
import React, { useEffect, useState } from "react";

import type { LeadFilter, PipelineSection } from "./WorkflowCenter";

const sections: Record<PipelineSection, string> = {
 inquiries: "Seller & buyer leads",
 properties: "Saved parcels",
 buyers: "Buyers",
 opportunities: "Opportunities",
 revenue: "Revenue",
};

export function LiveRecords({
 onUnauthorized, section, leadFilter, onSectionChange, onLeadFilterChange,
}: {
 onUnauthorized: () => void;
 section: PipelineSection;
 leadFilter: LeadFilter;
 onSectionChange: (section: PipelineSection) => void;
 onLeadFilterChange: (filter: LeadFilter) => void;
}) {
 const [rows,setRows]=useState<Record<string,unknown>[]>([]);
 const [status,setStatus]=useState("Loading");
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
  if(section!=="inquiries") return;
  const controller=new AbortController();
  setRows([]);setStatus("Loading");
  fetch("/api/admin/inquiries",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async r=>{if(r.status===401){onUnauthorized();return;}if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data))throw Error();if(!controller.signal.aborted){setRows(data);setStatus(data.length?"Showing up to 100 stored records":"No stored records");}})
   .catch(()=>{if(!controller.signal.aborted)setStatus("Database unavailable. No sample data substituted.");});
  return ()=>controller.abort();
 },[section,refresh,onUnauthorized]);

 const [search,setSearch]=useState("");
 const [archived,setArchived]=useState(false);const [deleting,setDeleting]=useState("");
 async function removeLead(r:Record<string,unknown>){if(!window.confirm("Remove this lead from the active pipeline? It will remain in Archived leads."))return;setDeleting(String(r.id));try{const response=await fetch("/api/admin/leads/update",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:r.id,status:"archived",notes:(r.management as {notes?:string}|undefined)?.notes??"",followUpDate:r.followUpDate||null})});if(response.status===401){onUnauthorized();return;}if(!response.ok)throw Error();setRefresh(n=>n+1);}catch{setStatus("Could not remove lead. Retry.");}finally{setDeleting("");}}
 const visible=rows.filter(r=>
  ((r.status==="archived")===archived&&(leadFilter==="all"||r.role===leadFilter))
  && Object.values(r).some(v=>String(v??"").toLowerCase().includes(search.toLowerCase()))
 );
 const activeRows=rows.filter(r=>r.status!=="archived");
 return <section className="port-console">
  <h2>{sections[section]}</h2>
  <nav className="port-tabs" aria-label="Pipeline records">
   {(Object.keys(sections) as PipelineSection[]).map((item)=><button key={item}
    aria-pressed={section===item}
    onClick={()=>onSectionChange(item)}>
    {sections[item]}</button>)}
  </nav>
  {section==="properties"?<SavedParcels onUnauthorized={onUnauthorized}/>:section==="buyers"?<BuyerIntelligence onUnauthorized={onUnauthorized}/>:section==="opportunities"?<DealWorkspace onUnauthorized={onUnauthorized}/>:section==="revenue"?<RevenueDashboard onUnauthorized={onUnauthorized}/>:<>
  <div className="port-stats">
   {[
    ["Active leads (loaded)",activeRows.length],
    ["Landowners",activeRows.filter(r=>r.role==="landowner").length],
    ["Buyers",activeRows.filter(r=>r.role==="builder").length]
   ].map(([label,n])=><div key={label}>
    <small>{label}</small><strong>{n}</strong>
   </div>)}
  </div>
  <div className="port-tools">
   <input aria-label="Search records" placeholder="Search records..."
    value={search} onChange={e=>setSearch(e.target.value)}/>
   <select aria-label="Lead type"
    value={leadFilter} onChange={e=>onLeadFilterChange(e.target.value as LeadFilter)}>
    <option value="all">All leads</option>
    <option value="landowner">Landowners</option>
    <option value="builder">Buyers</option>
   </select>
   <button onClick={()=>{setArchived(v=>!v);setRefresh(n=>n+1);}}>{archived?"Active leads":"Archived leads"}</button><button onClick={()=>setRefresh(n=>n+1)}>Refresh</button>
  </div>
  <p role="status" className="port-muted">{status} · {visible.length} displayed</p>
  <div className="port-grid">
   {visible.map((r,i)=>{
    const lines=String(r.details??"").split(/\r?\n/).filter(Boolean);
    const phone=lines.find(x=>/^(owner phone|phone):/i.test(x))
     ?.split(":").slice(1).join(":").replace(/[^0-9+]/g,"");
    const email=String(r.email??"");const restricted=(r.management as any)?.contact?.doNotContact||(r.buyer as any)?.doNotContact||["archived","converted","disqualified"].includes(String(r.status));
    return <article className="port-card" key={String(r.id??i)}>
      <span className={"port-type "+(r.role==="landowner"?"seller":"buyer")}>
       {r.origin==="parcel_research"?"SELLER PROSPECT · RESEARCH":r.role==="landowner"?"LANDOWNER · INBOUND":"BUYER / BUILDER"}
      </span>
      <h3>{String(r.property??"Location not provided")}</h3>
      <strong>{String(r.name??"Unknown contact")}</strong>
      <p className="port-muted">{email||"Contact not verified"}</p>
      <div className="port-details">
       {lines.map((line,j)=>{
        const k=line.indexOf(":");
        return <div key={j}>
         <small>{k>0?line.slice(0,k):"Details"}</small>
         <strong>{k>0?line.slice(k+1).trim()||"Not provided":line}</strong>
        </div>;
       })}
      </div>
      <div className="port-actions">
       {!restricted&&r.role!=="landowner"&&phone&&/^\+?\d{7,15}$/.test(phone)&&<a href={"tel:"+phone}>Call contact</a>}
       {!restricted&&r.role!=="landowner"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&<a href={"mailto:"+email}>Email contact</a>}
      </div>
      <small>{new Date(String(r.createdAt)).toLocaleString()}</small>
      {r.role==="landowner"&&<SellerContact record={r} onUnauthorized={onUnauthorized} onSaved={()=>setRefresh(n=>n+1)}/>}<OutreachLog record={r} onUnauthorized={onUnauthorized} onSaved={()=>setRefresh(n=>n+1)}/><LeadManager record={r} onUnauthorized={onUnauthorized} onSaved={()=>setRefresh(n=>n+1)}/>{!archived&&r.status!=="converted"&&<button className="port-danger" disabled={!!deleting} onClick={()=>void removeLead(r)}>Delete from pipeline</button>}
     <details><summary>Record reference</summary>{String(r.id??"")}</details>
    </article>;
   })}
  </div>
  <p className="port-muted">Stored records are not independently verified.</p></>}
 </section>;
}
