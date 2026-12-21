import {pool} from "../db/index.js";
import {encryptRecord,decryptRecord} from "./encryption.js";
import {BuyerInputError,validateBuyer} from "./buyer-intelligence.js";
export function validateReconfirmation(input:unknown){
 if(!input||typeof input!=="object")throw new BuyerInputError();
 const {id,evidence,confirmed}=input as Record<string,unknown>;
 if(typeof id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)||typeof evidence!=="string"||!evidence.trim()||evidence.length>1000||confirmed!==true)throw new BuyerInputError();
 return {id,evidence:evidence.trim()};
}
export function reconfirmPayload(payload:any,evidence:string,now=new Date().toISOString()){
 const buyer=validateBuyer(payload.buyer);
 const history=Array.isArray(payload.criteriaHistory)?payload.criteriaHistory:[];
 if(history.length>=100)throw new BuyerInputError();
 return {...payload,buyer:{...buyer,demandConfirmed:true},criteriaRecordedAt:now,criteriaHistory:[...history,{recordedAt:now,evidence,previousRecordedAt:payload.criteriaRecordedAt??null,previousDemandConfirmed:buyer.demandConfirmed}]};
}
export async function reconfirmBuyer(input:unknown){
 const {id,evidence}=validateReconfirmation(input);
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const row=(await client.query("SELECT payload,management_payload FROM port_inquiries WHERE id=$1 AND role='builder' AND lead_status NOT IN ('archived','disqualified','converted') FOR UPDATE",[id])).rows[0];
  if(!row){await client.query("ROLLBACK");return null;}
  const payload=decryptRecord(row.payload,"inquiry:"+id) as any;
  const management=row.management_payload?decryptRecord(row.management_payload,"management:"+id) as any:{};
  if(!payload.buyer||payload.buyer.doNotContact||management.contact?.doNotContact)throw new BuyerInputError();
  const next=reconfirmPayload(payload,evidence);
  await client.query("UPDATE port_inquiries SET payload=$2 WHERE id=$1",[id,encryptRecord(next,"inquiry:"+id)]);
  await client.query("COMMIT");
  return {id,criteriaRecordedAt:next.criteriaRecordedAt};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
