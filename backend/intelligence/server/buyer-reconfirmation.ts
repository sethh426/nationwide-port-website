import {pool} from "../db/index.js";
import {encryptRecord,decryptRecord} from "./encryption.js";
import {BuyerInputError,validateBuyer} from "./buyer-intelligence.js";
export function validateReconfirmation(input:unknown){
 if(!input||typeof input!=="object")throw new BuyerInputError();
 const {id,evidence,confirmed}=input as Record<string,unknown>;
 if(typeof id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)||typeof evidence!=="string"||!evidence.trim()||evidence.length>1000||confirmed!==true)throw new BuyerInputError();
 return {id,evidence:evidence.trim()};
}
export function validateCriteriaUpdate(input:unknown){
 const base=validateReconfirmation(input);
 const v=input as Record<string,unknown>;
 if(!v.criteria||typeof v.criteria!=="object")throw new BuyerInputError();
 const x=v.criteria as Record<string,unknown>;
 const checked=validateBuyer({name:"Validation",email:"",phone:"",source:"Validation",notes:"",state:x.state,town:x.town,minAcres:x.minAcres,maxAcres:x.maxAcres,budget:x.budget,demandConfirmed:true,doNotContact:false});
 return {...base,criteria:{state:checked.state,town:checked.town,minAcres:checked.minAcres,maxAcres:checked.maxAcres,budget:checked.budget}};
}
export function reconfirmPayload(payload:any,evidence:string,now=new Date().toISOString()){
 const buyer=validateBuyer(payload.buyer);
 const history=Array.isArray(payload.criteriaHistory)?payload.criteriaHistory:[];
 if(history.length>=100)throw new BuyerInputError();
 return {...payload,buyer:{...buyer,demandConfirmed:true},criteriaRecordedAt:now,criteriaHistory:[...history,{recordedAt:now,evidence,previousRecordedAt:payload.criteriaRecordedAt??null,previousDemandConfirmed:buyer.demandConfirmed}]};
}
export async function reconfirmBuyer(input:unknown,edit=false){
 const update=edit?validateCriteriaUpdate(input):null;
 const {id,evidence}=update??validateReconfirmation(input);
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const row=(await client.query("SELECT payload,management_payload FROM port_inquiries WHERE id=$1 AND role='builder' AND lead_status NOT IN ('archived','disqualified','converted') FOR UPDATE",[id])).rows[0];
  if(!row){await client.query("ROLLBACK");return null;}
  const payload=decryptRecord(row.payload,"inquiry:"+id) as any;
  const management=row.management_payload?decryptRecord(row.management_payload,"management:"+id) as any:{};
  if(!payload.buyer||payload.buyer.doNotContact||management.contact?.doNotContact)throw new BuyerInputError();
  const next=reconfirmPayload(payload,evidence);
  if(update){const previous=validateBuyer(payload.buyer);next.buyer={...previous,...update.criteria,demandConfirmed:true};next.property=[next.buyer.town,next.buyer.state].filter(Boolean).join(", ");next.criteriaHistory[next.criteriaHistory.length-1].previousCriteria={state:previous.state,town:previous.town,minAcres:previous.minAcres,maxAcres:previous.maxAcres,budget:previous.budget};}
  await client.query("UPDATE port_inquiries SET payload=$2 WHERE id=$1",[id,encryptRecord(next,"inquiry:"+id)]);
  await client.query("COMMIT");
  return {id,criteriaRecordedAt:next.criteriaRecordedAt};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
