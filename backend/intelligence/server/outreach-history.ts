import {pool} from "../db/index.js";
import {randomUUID} from "node:crypto";
import {encryptRecord,decryptRecord} from "./encryption.js";
import {emailKey} from "./email-review.js";
export class OutreachInputError extends Error{}
export function validateOutreach(input:unknown){
 if(!input||typeof input!=="object")throw new OutreachInputError();
 const v=input as Record<string,unknown>;
 if(typeof v.id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v.id)||!["email","phone","other"].includes(String(v.channel))||!["attempted","sent","connected","no_answer","replied","bounced","opted_out"].includes(String(v.outcome))||typeof v.notes!=="string"||!v.notes.trim()||v.notes.length>2000)throw new OutreachInputError();
 return {id:v.id,channel:String(v.channel),outcome:String(v.outcome),notes:v.notes.trim()};
}
export async function recordOutreach(input:unknown){
 const v=validateOutreach(input),client=await pool.connect();
 try{await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(7721902)");
  const r=(await client.query("SELECT payload,management_payload,lead_status,role FROM port_inquiries WHERE id=$1 FOR UPDATE",[v.id])).rows[0];
 if(!r)throw new OutreachInputError();
 const m=r.management_payload?decryptRecord(r.management_payload,"management:"+v.id) as any:{notes:""};
 const p=decryptRecord(r.payload,"inquiry:"+v.id) as any;
 if(["attempted","sent","connected","no_answer"].includes(v.outcome)&&(m.contact?.doNotContact||p.buyer?.doNotContact||["archived","converted","disqualified"].includes(r.lead_status)))throw new OutreachInputError();
 const recipient=v.channel==="email"?emailKey(r.role==="landowner"?m.contact?.email:p.email):"";
 const bouncedEmails=[...new Set([...(Array.isArray(m.bouncedEmails)?m.bouncedEmails:[]),...(recipient&&v.outcome==="bounced"?[recipient]:[])])];
 const id=randomUUID(),entry={...v,recipient,eventId:id,recordedAt:new Date().toISOString(),operatorRecorded:true};
 const contact={...m.contact,...(v.outcome==="opted_out"?{doNotContact:true}:{})};
 await client.query("UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",[v.id,encryptRecord({...m,contact,bouncedEmails,lastOutreach:entry},"management:"+v.id)]);
 await client.query("INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,$3,$4)",[id,v.id,"outreach_recorded",encryptRecord(entry,"activity:"+id)]);
 await client.query("COMMIT");return {ok:true};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
