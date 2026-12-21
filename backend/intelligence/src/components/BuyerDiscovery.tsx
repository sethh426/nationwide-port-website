import React,{useState} from "react";
type Candidate={company:string;state:string;recordId:string;sourceUrl:string;retrievedAt:string};
const endpoint="/api/admin/buyer-discovery/chicago";
export function BuyerDiscovery({onUnauthorized,onSaved}:{onUnauthorized:()=>void;onSaved:()=>void}){
 const [rows,setRows]=useState<Candidate[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 async function request(candidate?:Candidate){
  setBusy(true);setMessage("");if(!candidate)setRows([]);
  try{
   const response=await fetch(endpoint+(candidate?"/review":""),{method:candidate?"POST":"GET",credentials:"same-origin",cache:"no-store",...(candidate?{headers:{"Content-Type":"application/json"},body:JSON.stringify({recordId:candidate.recordId,company:candidate.company})}:{})});
   if(response.status===401){onUnauthorized();return;}
   if(response.status===503){setMessage("Source unavailable or awaiting activation.");return;}
   if(response.status===429){setMessage("Request limit reached. Try again later.");return;}
   if(!response.ok)throw Error();
   const data=await response.json();
   if(candidate){setMessage(data.duplicate?"Buyer already exists.":"Candidate saved for research only.");setRows(old=>old.filter(r=>r.recordId!==candidate.recordId||r.company!==candidate.company));onSaved();}
   else{if(!Array.isArray(data.candidates))throw Error();setRows(data.candidates);setMessage(data.candidates.length?"Review source evidence before saving.":"No candidates returned.");}
  }catch{setMessage("Buyer discovery request failed.");}finally{setBusy(false);}
 }
 return <details className="port-manager"><summary>Discover buyer candidates — Chicago pilot</summary><p>Permit records indicate construction activity, not verified purchasing demand. Saved candidates are research-only and marked do not contact.</p><button type="button" disabled={busy} onClick={()=>void request()}>Retrieve candidates</button><p role="status">{message}</p>{rows.map(row=><article className="port-card" key={JSON.stringify([row.recordId,row.company])}><h3>{row.company}</h3><p>{row.state} · Demand unconfirmed</p><p>Source record: {row.recordId} · Retrieved: {row.retrievedAt}</p><p>{row.sourceUrl}</p><button type="button" disabled={busy} onClick={()=>void request(row)}>Save for research</button></article>)}</details>;
}
