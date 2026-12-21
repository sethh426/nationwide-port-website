import {pool} from "../db/index.js";
import {randomUUID} from "node:crypto";
import {encryptRecord,decryptRecord} from "./encryption.js";
export class DealInputError extends Error {}
export function validateDeal(input:unknown){
 if(!input||typeof input!=="object")throw new DealInputError();
 const v=input as Record<string,unknown>;
 const uuid=(x:unknown)=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
 if(!uuid(v.sellerId)||!uuid(v.buyerId)||typeof v.evidence!=="string"||v.evidence.length>2000||!v.evidence.trim())throw new DealInputError();
 const amount=(k:string)=>{const n=v[k];if(n===null)return null;if(typeof n!=="number"||!Number.isSafeInteger(n)||n<0||n>100000000000)throw new DealInputError();return n;};
 return {sellerId:String(v.sellerId),buyerId:String(v.buyerId),sellerPrice:amount("sellerPrice"),buyerOffer:amount("buyerOffer"),costs:amount("costs"),evidence:v.evidence.trim()};
}
export function calculateSpread(d:ReturnType<typeof validateDeal>){
 return d.sellerPrice===null||d.buyerOffer===null||d.costs===null?null:d.buyerOffer-d.sellerPrice-d.costs;
}
export async function saveDeal(input:unknown){
 const d=validateDeal(input),client=await pool.connect();
 try{await client.query("BEGIN");
 const seller=(await client.query("SELECT payload,management_payload,lead_status FROM port_inquiries WHERE id=$1 AND role='landowner' FOR UPDATE",[d.sellerId])).rows[0];
 const buyer=(await client.query("SELECT payload,management_payload,lead_status FROM port_inquiries WHERE id=$1 AND role='builder'",[d.buyerId])).rows[0];
 if(!seller||!buyer||[seller.lead_status,buyer.lead_status].some(s=>["archived","disqualified","converted"].includes(s)))throw new DealInputError();
 const m=seller.management_payload?decryptRecord(seller.management_payload,"management:"+d.sellerId) as any:{notes:""};
 const b=decryptRecord(buyer.payload,"inquiry:"+d.buyerId) as any;
 const bm=buyer.management_payload?decryptRecord(buyer.management_payload,"management:"+d.buyerId) as any:{};
 if(m.contact?.doNotContact||b.buyer?.doNotContact||bm.contact?.doNotContact)throw new DealInputError();
 const deals=Array.isArray(m.deals)?m.deals:[];
 const previous=deals.find((x:any)=>x.buyerId===d.buyerId);
 if(previous?.stage==="closed")throw new DealInputError();
 const next={...previous,...d,updatedAt:new Date().toISOString(),potentialNet:calculateSpread(d),stage:previous?.stage??"research"};
 await client.query("UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",[d.sellerId,encryptRecord({...m,deals:[...deals.filter((x:any)=>x.buyerId!==d.buyerId),next]},"management:"+d.sellerId)]);
 const id=randomUUID();await client.query("INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,$3,$4)",[id,d.sellerId,"deal_updated",encryptRecord(next,"activity:"+id)]);
 await client.query("COMMIT");return {ok:true};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}

export const transactionStages=["research","offer_discussion","contract_review","under_contract","title_review","closing_scheduled","closed","cancelled"] as const;
export function validateTransaction(input:unknown){
 if(!input||typeof input!=="object")throw new DealInputError();
 const v=input as Record<string,unknown>;
 const ids=validateDeal({...v,sellerPrice:null,buyerOffer:null,costs:null,evidence:v.evidence});
 if(!transactionStages.some(s=>s===v.stage)||typeof v.titleCompany!=="string"||v.titleCompany.length>200||typeof v.closingDate!=="string"||v.closingDate&&!/^\d{4}-\d{2}-\d{2}$/.test(v.closingDate))throw new DealInputError();
 if(v.closingDate){const date=new Date(v.closingDate+"T00:00:00Z");if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==v.closingDate)throw new DealInputError();}
 if(["closing_scheduled","closed"].includes(String(v.stage))&&(!v.titleCompany.trim()||!v.closingDate))throw new DealInputError();
 if(v.receivedCents!==null&&(typeof v.receivedCents!=="number"||!Number.isSafeInteger(v.receivedCents)||v.receivedCents<0||v.receivedCents>100000000000))throw new DealInputError();
 if(v.stage==="closed"&&v.receivedCents===null||v.stage!=="closed"&&v.receivedCents!==null)throw new DealInputError();
 return {sellerId:ids.sellerId,buyerId:ids.buyerId,stage:String(v.stage),titleCompany:v.titleCompany.trim(),closingDate:v.closingDate,transactionEvidence:ids.evidence,receivedCents:v.receivedCents};
}
export async function updateTransaction(input:unknown){
 const t=validateTransaction(input),client=await pool.connect();
 try{await client.query("BEGIN");
 const row=(await client.query("SELECT management_payload FROM port_inquiries WHERE id=$1 AND role='landowner' FOR UPDATE",[t.sellerId])).rows[0];
 if(!row?.management_payload)throw new DealInputError();
 const m=decryptRecord(row.management_payload,"management:"+t.sellerId) as any;
 const deals=Array.isArray(m.deals)?m.deals:[];
 const old=deals.find((x:any)=>x.buyerId===t.buyerId);
 if(!old||old.stage==="closed")throw new DealInputError();
 const next={...old,...t,updatedAt:new Date().toISOString()};
 await client.query("UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",[t.sellerId,encryptRecord({...m,deals:deals.map((x:any)=>x.buyerId===t.buyerId?next:x)},"management:"+t.sellerId)]);
 const id=randomUUID();await client.query("INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,$3,$4)",[id,t.sellerId,"transaction_updated",encryptRecord(next,"activity:"+id)]);
 await client.query("COMMIT");return {ok:true};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
