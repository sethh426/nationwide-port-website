import React, {useEffect,useState} from "react";
type StateEntry = {state:string;stage:string;productionEnabled:boolean};
const tileRows = [
  "AK . . . . . . . . . . ME",
  "WA ID MT ND MN WI . MI . VT NH MA",
  "OR NV WY SD IA IL IN OH PA NY CT RI",
  "CA UT CO NE MO KY WV VA MD NJ DE .",
  ". AZ NM KS AR TN . NC SC . . .",
  "HI . TX OK LA MS AL GA . . . .",
  ". . . . . . . . FL . . ."
];
const names:Record<string,string>={AK:"Alaska",AL:"Alabama",AR:"Arkansas",AZ:"Arizona",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",FL:"Florida",GA:"Georgia",HI:"Hawaii",IA:"Iowa",ID:"Idaho",IL:"Illinois",IN:"Indiana",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",MA:"Massachusetts",MD:"Maryland",ME:"Maine",MI:"Michigan",MN:"Minnesota",MO:"Missouri",MS:"Mississippi",MT:"Montana",NC:"North Carolina",ND:"North Dakota",NE:"Nebraska",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NV:"Nevada",NY:"New York",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VA:"Virginia",VT:"Vermont",WA:"Washington",WI:"Wisconsin",WV:"West Virginia",WY:"Wyoming"};
const group=(s:StateEntry)=>s.productionEnabled&&s.stage==="production_verified"?"live":s.stage==="unresearched"?"pending":"working";
const step=(s:StateEntry)=>group(s)==="live"?6:({unresearched:0,candidate_identified:1,metadata_reviewed:1,live_tested:5,production_verified:5}[s.stage]??0);
const label={live:"Operational",working:"In development",pending:"Not researched"};
export function NationalCoverage({onUnauthorized}:{onUnauthorized:()=>void}) {
  const [states,setStates]=useState<StateEntry[]>([]);
  const [status,setStatus]=useState("Loading coverage…");
  const [selected,setSelected]=useState("");
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      setStatus("Loading coverage…");
      try {
        const r=await fetch("/api/admin/coverage",{credentials:"same-origin",cache:"no-store",signal:controller.signal});
        if(r.status===401){onUnauthorized();return;}
        if(!r.ok)throw Error("Coverage unavailable");
        const data=await r.json();
        if(!Array.isArray(data.states)||data.states.length!==50||new Set(data.states.map((s:StateEntry)=>s.state)).size!==50||data.states.some((s:StateEntry)=>!Object.hasOwn(names,s.state)))throw Error("Invalid coverage");
        if(!controller.signal.aborted){setStates(data.states);setStatus("");setSelected(old=>old||data.states.find((s:StateEntry)=>group(s)==="live")?.state||"");}
      }catch{if(!controller.signal.aborted){setStates([]);setStatus("Coverage unavailable. Retry to refresh.");}}
    }
    void load();return()=>controller.abort();
  },[onUnauthorized,retry]);
  const byCode=new Map(states.map(s=>[s.state,s]));
  const chosen=byCode.get(selected);
  const live=states.filter(s=>group(s)==="live").length;
  const working=states.filter(s=>group(s)==="working").length;
  const pending=states.filter(s=>group(s)==="pending").length;
  return <section className="port-console port-coverage">
    <div className="port-section-heading"><div><small>DATA NETWORK / UNITED STATES</small><h2>National intelligence</h2><p>Evidence-backed availability of state-level discovery.</p></div><button onClick={()=>setRetry(n=>n+1)} disabled={status.startsWith("Loading")}>Refresh</button></div>
    {status&&<p role="status">{status}</p>}
    {states.length>0&&<>
      <div className="port-stats port-network-stats">{[["Operational",live],["In development",working],["Not researched",pending]].map(([name,n])=><div key={name}><small>{name}</small><strong>{n}<span className="port-stat-unit"> / 50</span></strong></div>)}</div>
      <div className="port-network-panel">
        <div className="port-network-top"><div><small>COVERAGE INDEX</small><h3>United States</h3></div><strong className="port-network-percent">{Math.round(live/states.length*100)}%<small> production verified</small></strong></div>
        <div className="port-network-meter" role="img" aria-label={live+" operational, "+working+" in development, "+pending+" not researched"}><span style={{width:(live/50*100)+"%",background:"var(--port-accent)"}}/><span style={{width:(working/50*100)+"%",background:"var(--port-gold)"}}/><span style={{width:(pending/50*100)+"%",background:"#33404b"}}/></div>
        <div className="port-network-map" aria-label="Schematic map of US states">{tileRows.flatMap((row,y)=>row.split(" ").map((code,x)=>{const s=byCode.get(code);return s?<button key={code} style={{gridColumn:x+1,gridRow:y+1}} className={"port-state-tile state-"+group(s)} aria-pressed={selected===code} aria-label={names[code]+", "+label[group(s)]} onClick={()=>setSelected(code)}>{code}</button>:null;}))}</div>
        <div className="port-map-legend">{(["live","working","pending"] as const).map(k=><span key={k}><i className={"state-"+k}/>{label[k]}</span>)}</div>
        <p className="port-muted">Schematic state layout, not geographic boundaries.</p>
        <label className="port-state-select">Inspect state<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select a state</option>{[...states].sort((a,b)=>names[a.state].localeCompare(names[b.state])).map(s=><option key={s.state} value={s.state}>{names[s.state]}</option>)}</select></label>
        {chosen&&<article className="port-state-detail" aria-live="polite"><div><small>STATE PROFILE / {chosen.state}</small><h3>{names[chosen.state]}</h3><span className={"port-state-status state-"+group(chosen)}>{label[group(chosen)]}</span></div><div><small>Highest evidenced milestone</small><strong className="port-milestone">{step(chosen)}<small> / 6</small></strong><p>{chosen.stage.replaceAll("_"," ")}</p></div></article>}
      </div>
      <p className="port-muted">Milestones are evidence levels, not a count of completed steps. Operational requires production verification and activation.</p>
    </>}
    <details className="port-manager"><summary>State completion criteria</summary><ol className="port-coverage-steps">{["Identify official sources","Review commercial-use permissions","Map counties and municipalities","Validate parcel identity and pagination","Test live queries and preserve evidence","Verify production and enable discovery"].map(item=><li key={item}>{item}</li>)}</ol></details>
  </section>;
}
