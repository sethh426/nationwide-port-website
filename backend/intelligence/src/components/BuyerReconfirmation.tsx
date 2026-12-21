import React,{useState} from "react";
export function BuyerReconfirmation({id,buyer,onSaved,onUnauthorized}:{id:string;buyer:{state:string;town:string;minAcres:number|null;maxAcres:number|null;budget:number|null};onSaved:()=>void;onUnauthorized:()=>void}){
 const [evidence,setEvidence]=useState(""),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [edit,setEdit]=useState(false),[criteria,setCriteria]=useState({state:buyer.state,town:buyer.town,minAcres:String(buyer.minAcres??""),maxAcres:String(buyer.maxAcres??""),budget:String(buyer.budget??"")});
 async function save(){
  if(busy||!confirmed||!evidence.trim())return;
  setBusy(true);setMessage("");
  try{
   const response=await fetch(edit?"/api/admin/buyer-intelligence/criteria":"/api/admin/buyer-intelligence/reconfirm",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,evidence,confirmed,...(edit?{criteria:{...criteria,minAcres:criteria.minAcres?Number(criteria.minAcres):null,maxAcres:criteria.maxAcres?Number(criteria.maxAcres):null,budget:criteria.budget?Number(criteria.budget):null}}:{})})});
   if(response.status===401){onUnauthorized();return;}
   if(!response.ok)throw Error();
   setEvidence("");setConfirmed(false);setMessage("Confirmation recorded.");onSaved();
  }catch{setMessage("Unable to record confirmation. Check buyer restrictions and try again.");}finally{setBusy(false);}
 }
 return <details><summary>Record current buyer confirmation</summary><form onSubmit={e=>{e.preventDefault();void save();}}><label><input type="checkbox" checked={edit} onChange={e=>{setEdit(e.target.checked);setConfirmed(false);}}/> Update acquisition criteria</label>{edit&&Object.entries(criteria).map(([key,value])=><label key={key}>{({state:"Target state",town:"Target town",minAcres:"Minimum acres",maxAcres:"Maximum acres",budget:"Maximum budget"} as Record<string,string>)[key]}<input type={["state","town"].includes(key)?"text":"number"} step="any" value={value} onChange={e=>{setCriteria(c=>({...c,[key]:e.target.value}));setConfirmed(false);}}/></label>)}<label>Evidence reference and confirmation details<textarea required maxLength={1000} value={evidence} onChange={e=>{setEvidence(e.target.value);setConfirmed(false);}}/></label><label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Buyer directly confirmed the displayed acquisition criteria today</label><button disabled={busy||!confirmed||!evidence.trim()}>Record confirmation</button><p role="status">{message}</p></form></details>;
}
