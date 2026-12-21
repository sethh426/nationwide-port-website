import React,{useState,useRef,useEffect} from "react";
type Evidence={status:string;value?:string|number;sourceUrl?:string};
type RecordRow=Record<string,Evidence>;
export function ParcelDiscovery({onUnauthorized}:{onUnauthorized:()=>void}){
 const [town,setTown]=useState("");const [rows,setRows]=useState<RecordRow[]>([]);const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 const [municipalities,setMunicipalities]=useState<{townId:number;town:Evidence;county:Evidence}[]>([]);const [lookupError,setLookupError]=useState("");
 useEffect(()=>{const c=new AbortController();fetch("/api/admin/discovery/ma/municipalities",{signal:c.signal,cache:"no-store",credentials:"same-origin"}).then(async r=>{if(r.status===401){onUnauthorized();return;}if(!r.ok)throw Error("Unavailable");const d=await r.json();if(!Array.isArray(d.municipalities))throw Error("Invalid response");setMunicipalities(d.municipalities.sort((a:{town:Evidence},b:{town:Evidence})=>String(a.town.value).localeCompare(String(b.town.value))));}).catch(()=>{if(!c.signal.aborted)setLookupError("Official municipality list unavailable.");});return ()=>c.abort();},[]);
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
 return <section className="rounded-xl border border-slate-700 p-4 space-y-3"><h2 className="text-xl font-semibold">Parcel discovery — Massachusetts</h2><p>Research candidates only. Ownership, availability and buildability are not verified.</p><label className="block">Municipality<select className="block w-full rounded bg-slate-800 p-2" value={town} onChange={e=>{setTown(e.target.value);setRows([]);setMessage("");}} disabled={busy||!municipalities.length}><option value="">Select municipality</option>{municipalities.map(m=><option key={m.townId} value={m.townId}>{m.town.value} — {m.county.value}</option>)}</select>{lookupError&&<p role="alert">{lookupError}</p>}</label><button className="rounded bg-emerald-700 p-3" disabled={busy||!/^\d{1,3}$/.test(town)||Number(town)<1||Number(town)>351} onClick={()=>void search()}>Search vacant land</button><p role="status">{message}</p>{rows.map((r,i)=><article key={String(r.statewideAssessmentId?.value??i)} className="rounded border border-slate-600 p-3"><strong>{r.siteAddress?.value??"Address unknown"}</strong>{["municipality","assessorPropertyId","acreage","useCode","assessedLandValue","assessmentFiscalYear","zoning"].map(k=><p key={k}>{k}: {r[k]?.value??"Unknown"}</p>)}<a className="underline" href="https://www.mass.gov/info-details/massgis-data-property-tax-parcels" target="_blank" rel="noreferrer">Official source documentation</a></article>)}</section>;
}
