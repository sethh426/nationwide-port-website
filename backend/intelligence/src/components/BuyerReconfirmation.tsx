import React,{useState} from "react";
export function BuyerReconfirmation({id,onSaved,onUnauthorized}:{id:string;onSaved:()=>void;onUnauthorized:()=>void}){
 const [evidence,setEvidence]=useState(""),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 async function save(){
  if(busy||!confirmed||!evidence.trim())return;
  setBusy(true);setMessage("");
  try{
   const response=await fetch("/api/admin/buyer-intelligence/reconfirm",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,evidence,confirmed})});
   if(response.status===401){onUnauthorized();return;}
   if(!response.ok)throw Error();
   setEvidence("");setConfirmed(false);setMessage("Confirmation recorded.");onSaved();
  }catch{setMessage("Unable to record confirmation. Check buyer restrictions and try again.");}finally{setBusy(false);}
 }
 return <details><summary>Record current buyer confirmation</summary><form onSubmit={e=>{e.preventDefault();void save();}}><label>Evidence reference and confirmation details<textarea required maxLength={1000} value={evidence} onChange={e=>{setEvidence(e.target.value);setConfirmed(false);}}/></label><label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Buyer directly reconfirmed existing criteria today</label><button disabled={busy||!confirmed||!evidence.trim()}>Record confirmation</button><p role="status">{message}</p></form></details>;
}
