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
export function LiveRecords({onUnauthorized}:{onUnauthorized:()=>void}) {
 const [section,setSection]=useState<Section>("inquiries");
 const [rows,setRows]=useState<Record<string,unknown>[]>([]);
 const [status,setStatus]=useState("Loading");
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  setRows([]);setStatus("Loading");
  fetch("/api/admin/"+section,{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async r=>{if(r.status===401){onUnauthorized();return;}if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data))throw Error();if(!controller.signal.aborted){setRows(data);setStatus(data.length?"Showing up to 100 stored records":"No stored records");}})
   .catch(()=>{if(!controller.signal.aborted)setStatus("Database unavailable. No sample data substituted.");});
  return ()=>controller.abort();
 },[section,refresh,onUnauthorized]);
 return <section className="space-y-4"><h2 className="text-xl font-bold">Operational records</h2><p>Database records are not independently verified by this screen.</p><div className="flex flex-wrap gap-2">{sections.map(s=><button key={s} className="border rounded p-2" aria-pressed={section===s} onClick={()=>setSection(s)}>{s}</button>)}<button onClick={()=>setRefresh(n=>n+1)}>Refresh</button></div><p role="status">{status}</p><div className="overflow-auto"><table className="w-full text-left"><thead><tr>{columns[section].map(c=><th key={c} className="p-2">{c}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={String(r.id??i)}>{columns[section].map(c=><td key={c} className="p-2 border-t">{r[c]==null?"—":String(r[c])}</td>)}</tr>)}</tbody></table></div></section>;
}
