import {pool} from "../db/index.js";
import {randomUUID} from "node:crypto";
import {encryptRecord,decryptRecord} from "./encryption.js";
export class EmailQueueError extends Error{}
export function validateDraft(input:unknown){
 if(!input||typeof input!=="object")throw new EmailQueueError();
 const v=input as Record<string,unknown>;
 if(typeof v.id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v.id)||typeof v.subject!=="string"||!v.subject.trim()||v.subject.length>200||/[\r\n]/.test(v.subject)||typeof v.body!=="string"||!v.body.trim()||v.body.length>5000||typeof v.evidence!=="string"||!v.evidence.trim()||v.evidence.length>1000)throw new EmailQueueError();
 return {id:v.id,subject:v.subject.trim(),body:v.body.trim(),evidence:v.evidence.trim()};
}
export async function queueDraft(input:unknown){
 const v=validateDraft(input),client=await pool.connect();
 try{await client.query("BEGIN");await client.query("SELECT pg_advisory_xact_lock(7721902)");
 const r=(await client.query("SELECT payload,management_payload,lead_status,role FROM port_inquiries WHERE id=$1 FOR UPDATE",[v.id])).rows[0];
 if(!r||["archived","disqualified","converted"].includes(r.lead_status))throw new EmailQueueError();
 const p=decryptRecord(r.payload,"inquiry:"+v.id) as any;
 const m=r.management_payload?decryptRecord(r.management_payload,"management:"+v.id) as any:{notes:""};
 const email=String(r.role==="landowner"?m.contact?.email??p.email??"":p.email??"").trim().toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||m.contact?.doNotContact||p.buyer?.doNotContact||m.bouncedEmails?.includes(email)||m.lastOutreach?.outcome==="bounced")throw new EmailQueueError();
 if(r.role==="landowner"&&!m.contact?.verified)throw new EmailQueueError();
 const others=(await client.query("SELECT id,payload,management_payload,role FROM port_inquiries WHERE id<>$1",[v.id])).rows;
 for(const o of others){const op=decryptRecord(o.payload,"inquiry:"+o.id) as any;const om=o.management_payload?decryptRecord(o.management_payload,"management:"+o.id) as any:{};const oe=String(o.role==="landowner"?om.contact?.email??op.email??"":op.email??"").trim().toLowerCase();if(om.bouncedEmails?.includes(email)||oe===email&&(om.contact?.doNotContact||op.buyer?.doNotContact||om.lastOutreach?.outcome==="bounced"||om.emailDraft?.status==="pending_review"))throw new EmailQueueError();}
 const draft={...v,draftId:randomUUID(),recipient:email,sender:"nationwideport@gmail.com",status:"pending_review",createdAt:new Date().toISOString()};
 if(m.emailDraft?.status==="pending_review")throw new EmailQueueError();
 await client.query("UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",[v.id,encryptRecord({...m,emailDraft:draft},"management:"+v.id)]);
 await client.query("COMMIT");return {ok:true,draftId:draft.draftId};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}

export async function listDrafts(){
 const rows=(await pool.query("SELECT id,management_payload FROM port_inquiries WHERE management_payload IS NOT NULL")).rows;
 return rows.flatMap(r=>{const m=decryptRecord(r.management_payload,"management:"+r.id) as any;return m.emailDraft?[m.emailDraft]:[];}).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
export async function cancelDraft(input:unknown){
 const v=input as {id?:string;draftId?:string};
 if(!v||typeof v.id!=="string"||typeof v.draftId!=="string"||![v.id,v.draftId].every(x=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x)))throw new EmailQueueError();
 const client=await pool.connect();
 try{await client.query("BEGIN");const r=(await client.query("SELECT management_payload FROM port_inquiries WHERE id=$1 FOR UPDATE",[v.id])).rows[0];if(!r?.management_payload)throw new EmailQueueError();
 const m=decryptRecord(r.management_payload,"management:"+v.id) as any;
 if(m.emailDraft?.draftId!==v.draftId||m.emailDraft.status!=="pending_review")throw new EmailQueueError();
 await client.query("UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",[v.id,encryptRecord({...m,emailDraft:{...m.emailDraft,status:"cancelled",cancelledAt:new Date().toISOString()}},"management:"+v.id)]);
 await client.query("COMMIT");return {ok:true};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
