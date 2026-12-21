import React, {useEffect,useState} from "react";
type StateEntry = {state:string;stage:string;productionEnabled:boolean};
export function NationalCoverage({onUnauthorized}:{onUnauthorized:()=>void}) {
  const [states,setStates]=useState<StateEntry[]>([]);
  const [status,setStatus]=useState("Loading coverage...");
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      try {
        const r=await fetch("/api/admin/coverage",{credentials:"same-origin",cache:"no-store",signal:controller.signal});
        if(r.status===401){onUnauthorized();return;}
        if(!r.ok)throw Error("Coverage unavailable");
        const data=await r.json();
        if(!Array.isArray(data.states)||data.states.length!==50)throw Error("Invalid coverage");
        if(!controller.signal.aborted){setStates(data.states);setStatus("");}
      }catch{if(!controller.signal.aborted)setStatus("Coverage unavailable. Reload to retry.");}
    }
    void load();return()=>controller.abort();
  },[onUnauthorized]);
  const group=(s:StateEntry)=>s.productionEnabled&&s.stage==="production_verified"?"live":s.stage==="unresearched"?"pending":"working";
  return <section className="rounded-xl border border-slate-700 p-4 space-y-3">
    <h2 className="text-xl font-semibold">National intelligence coverage</h2>
    <p role="status">{status}</p>
    {states.length>0&&<><p>{states.length} states registered · {states.filter(s=>s.productionEnabled&&s.stage==="production_verified").length} production verified</p>
    <div className="port-coverage-legend">{[["live","Operational"],["working","In development"],["pending","Not researched"]].map(([key,label])=><div key={key} className={"coverage-"+key}>{label}: {states.filter(s=>group(s)===key).length}</div>)}</div><div className="port-coverage-grid">{states.map(s=><div key={s.state} className={"coverage-"+group(s)} title={s.stage.replaceAll("_"," ")}><strong>{s.state}</strong><span className="block text-xs break-words">{s.stage==="metadata_reviewed"?"Mapped":s.stage==="candidate_identified"?"Candidate":s.stage==="production_verified"&&s.productionEnabled?"Live" :s.stage==="live_tested"?"Tested":s.stage==="unresearched"?"Unresearched":"In progress"}</span></div>)}</div>
    <p className="text-sm text-slate-300">Registered states are coverage targets, not evidence of live parcel availability.</p></>}
  <h3>State completion checklist</h3><ol className="port-coverage-steps">{["Identify official sources","Review commercial-use permissions","Map counties and municipalities","Validate parcel identity and pagination","Test live queries and preserve evidence","Verify production and enable discovery"].map(step=><li key={step}>{step}</li>)}</ol></section>;
}
