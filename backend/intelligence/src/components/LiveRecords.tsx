import {EmailReviewDraft} from "./EmailReviewDraft";
import {OutreachLog} from "./OutreachLog";
import {RevenueDashboard} from "./RevenueDashboard";
import {DealWorkspace} from "./DealWorkspace";
import {BuyerIntelligence} from "./BuyerIntelligence";
import {SellerContact} from "./SellerContact";
import {SavedParcels} from "./SavedParcels";
import { LeadManager } from "./LeadManager";
import React, { useEffect, useState } from "react";

const sections = ["inquiries", "properties", "buyers", "opportunities", "revenue", "automations"] as const;
type Section = typeof sections[number];
const columns: Record<Section,string[]> = {
 inquiries: ["id","role","name","email","property","details","createdAt"],
 properties: ["id","apn","county","state","status","source"],
 buyers: ["id","companyName","businessLocation","category","status"],
 opportunities: ["id","propertyId","priorityTier","estimatedNetProfit"],
 revenue: ["id","status","amount"],
 automations: ["id","name","status","frequency"]
};
export function LiveRecords({onUnauthorized,propertiesRequest=0,onContinue,onOpenPair}:{onUnauthorized:()=>void;propertiesRequest?:number;onContinue?:(assessmentId:string)=>void;onOpenPair?:(pair:{seller:string;buyer:string;index:number})=>void}) {
 const [section,setSection]=useState<Section>("inquiries");
 const [visited,setVisited]=useState<Set<Section>>(()=>new Set(["inquiries"]));
 function openSection(s:Section){setVisited(old=>new Set(old).add(s));setSection(s);setSearch("");setFilter("all");}
 useEffect(()=>{
  if(propertiesRequest>0){setVisited(old=>new Set(old).add("properties"));setSection("properties");setSearch("");setFilter("all");}
 },[propertiesRequest]);
 const [rows,setRows]=useState<Record<string,unknown>[]>([]);
 const [status,setStatus]=useState("Loading");
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
  if(section==="properties"||section==="buyers"||section==="opportunities"||section==="revenue"){setRows([]);return;}
  const controller=new AbortController();
  setRows([]);setStatus("Loading");
  fetch("/api/admin/"+section,{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async r=>{if(r.status===401){onUnauthorized();return;}if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data))throw Error();if(!controller.signal.aborted){setRows(data);setStatus(data.length?"Showing up to 100 stored records":"No stored records");}})
   .catch(()=>{if(!controller.signal.aborted)setStatus("Database unavailable. No sample data substituted.");});
  return ()=>controller.abort();
 },[section,refresh,onUnauthorized]);

 const [search,setSearch]=useState("");
 const [filter,setFilter]=useState("all");
 const [archived,setArchived]=useState(false);const [deleting,setDeleting]=useState("");
 async function removeLead(r:Record<string,unknown>){if(!window.confirm("Remove this lead from the active pipeline? It will remain in Archived leads."))return;setDeleting(String(r.id));try{const response=await fetch("/api/admin/leads/update",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:r.id,status:"archived",notes:(r.management as {notes?:string}|undefined)?.notes??"",followUpDate:r.followUpDate||null})});if(response.status===401){onUnauthorized();return;}if(!response.ok)throw Error();setRefresh(n=>n+1);}catch{setStatus("Could not remove lead. Retry.");}finally{setDeleting("");}}
 const visible=rows.filter(r=>
  (section!=="inquiries"||((r.status==="archived")===archived&&(filter==="all"||r.role===filter)))
  && Object.values(r).some(v=>String(v??"").toLowerCase().includes(search.toLowerCase()))
 );
 const activeRows=rows.filter(r=>r.status!=="archived");
 const labels=["Seller & buyer leads","Properties","Buyers","Opportunities","Revenue","Automations"];
 return <section className="port-console">
  <small>PORT / COMMAND CENTER</small>
  <h2>{labels[sections.indexOf(section)]}</h2>
  <nav className="port-tabs">
   {sections.map((s,i)=><button key={s}
    aria-pressed={section===s}
    onClick={()=>openSection(s)}>
    {labels[i]}</button>)}
  </nav>
  {visited.has("properties")&&<div className="port-record-panel" hidden={section!=="properties"}><SavedParcels onUnauthorized={onUnauthorized} onContinue={onContinue} onOpenPair={onOpenPair}/></div>}
  {visited.has("buyers")&&<div className="port-record-panel" hidden={section!=="buyers"}><BuyerIntelligence onUnauthorized={onUnauthorized}/></div>}
  {visited.has("opportunities")&&<div className="port-record-panel" hidden={section!=="opportunities"}><DealWorkspace onUnauthorized={onUnauthorized}/></div>}
  {visited.has("revenue")&&<div className="port-record-panel" hidden={section!=="revenue"}><RevenueDashboard onUnauthorized={onUnauthorized}/></div>}
  {(section==="inquiries"||section==="automations")&&<>
  {section==="inquiries"&&<div className="port-stats">
   {[
    ["Active leads (loaded)",activeRows.length],
    ["Landowners",activeRows.filter(r=>r.role==="landowner").length],
    ["Buyers",activeRows.filter(r=>r.role==="builder").length]
   ].map(([label,n])=><div key={label}>
    <small>{label}</small><strong>{n}</strong>
   </div>)}
  </div>}
  <div className="port-tools">
   <input aria-label="Search records" placeholder="Search records..."
    value={search} onChange={e=>setSearch(e.target.value)}/>
   {section==="inquiries"&&<select aria-label="Lead type"
    value={filter} onChange={e=>setFilter(e.target.value)}>
    <option value="all">All leads</option>
    <option value="landowner">Landowners</option>
    <option value="builder">Buyers</option>
   </select>}
   {section==="inquiries"&&<button onClick={()=>{setArchived(v=>!v);setRefresh(n=>n+1);}}>{archived?"Active leads":"Archived leads"}</button>}<button onClick={()=>setRefresh(n=>n+1)}>Refresh</button>
  </div>
  <p role="status" className="port-muted">{status} · {visible.length} displayed</p>
  <div className="port-grid">
   {visible.map((r,i)=>{
    const lines=String(r.details??"").split(/\r?\n/).filter(Boolean);
    const phone=lines.find(x=>/^(owner phone|phone):/i.test(x))
     ?.split(":").slice(1).join(":").replace(/[^0-9+]/g,"");
    const email=String(r.email??"");const restricted=(r.management as any)?.contact?.doNotContact||(r.buyer as any)?.doNotContact||["archived","converted","disqualified"].includes(String(r.status));
    return <article className="port-card" key={String(r.id??i)}>
     {section==="inquiries"?<>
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
      {r.role==="landowner"&&<SellerContact record={r} onUnauthorized={onUnauthorized} onSaved={()=>setRefresh(n=>n+1)}/>}<EmailReviewDraft record={r as any} onUnauthorized={onUnauthorized} onSaved={()=>setRefresh(n=>n+1)}/><OutreachLog record={r} onUnauthorized={onUnauthorized} onSaved={()=>setRefresh(n=>n+1)}/><LeadManager record={r} onUnauthorized={onUnauthorized} onSaved={()=>setRefresh(n=>n+1)}/>{!archived&&r.status!=="converted"&&<button className="port-danger" disabled={!!deleting} onClick={()=>void removeLead(r)}>Delete from pipeline</button>}
     </>:columns[section].filter(c=>c!=="id").map(c=>
      <div className="port-field" key={c}>
       <small>{c.replace(/([A-Z])/g," $1")}</small>
       <strong>{String(r[c]??"Not provided")}</strong>
      </div>)}
     <details><summary>Record reference</summary>{String(r.id??"")}</details>
    </article>;
   })}
  </div>
  <p className="port-muted">Stored records are not independently verified.</p></>}
 </section>;
}

