import React,{useState,useRef,useEffect} from "react";
type Evidence={status:string;value?:string|number;sourceUrl?:string};
type RecordRow=Record<string,Evidence>;
export function ParcelDiscovery({onUnauthorized}:{onUnauthorized:()=>void}){
 const [town,setTown]=useState("");const [rows,setRows]=useState<RecordRow[]>([]);const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 async function search(){
 if(!/^\d{1,3}$/.test(town)||Number(town)<1||Number(town)>351)return;
 const c=new AbortController();request.current=c;setBusy(true);setRows([]);setMessage("Searching...");
 try{const r=await fetch("/api/admin/discovery/ma?town="+encodeURIComponent(town),{credentials:"same-origin",cache:"no-store",signal:c.signal});
 if(r.status===401){onUnauthorized();return;}
 if(r.status===503){setMessage("Source unavailable or awaiting activation.");return;}
 if(!r.ok)throw Error("Search failed");const d=await r.json();if(!Array.isArray(d.records))throw Error("Invalid results");setRows(d.records);setMessage(d.records.length+" assessment candidates returned.");
 }catch{if(!c.signal.aborted)setMessage("Search failed. Try again later.");}finally{if(!c.signal.aborted)setBusy(false);}
 }
 return <section className="rounded-xl border border-slate-700 p-4 space-y-3"><h2 className="text-xl font-semibold">Parcel discovery — Massachusetts</h2><p>Research candidates only. Ownership, availability and buildability are not verified.</p><label className="block">MassGIS municipality ID (1–351)<input className="block w-full rounded bg-slate-800 p-2" inputMode="numeric" value={town} onChange={e=>setTown(e.target.value)}/></label><button className="rounded bg-emerald-700 p-3" disabled={busy||!/^\d{1,3}$/.test(town)||Number(town)<1||Number(town)>351} onClick={()=>void search()}>Search vacant land</button><p role="status">{message}</p>{rows.map((r,i)=><article key={String(r.statewideAssessmentId?.value??i)} className="rounded border border-slate-600 p-3"><strong>{r.siteAddress?.value??"Address unknown"}</strong>{["municipality","assessorPropertyId","acreage","useCode","assessedLandValue","assessmentFiscalYear","zoning"].map(k=><p key={k}>{k}: {r[k]?.value??"Unknown"}</p>)}<a className="underline" href="https://www.mass.gov/info-details/massgis-data-property-tax-parcels" target="_blank" rel="noreferrer">Official source documentation</a></article>)}</section>;
}
