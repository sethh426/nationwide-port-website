import { wrongParty, type Verdict } from "./owner-identity.js";
import {contactChecked} from "./evidence-policy.js";
import { randomUUID } from "node:crypto";
import { pool } from "../db/index.js";
import { encryptRecord, decryptRecord } from "./encryption.js";

export const leadStatuses = [
 "new","contacted","qualified","matched",
 "negotiating","disqualified","archived"
] as const;

export class LeadInputError extends Error {}

export function validateLead(input: unknown) {
 if (!input || typeof input !== "object")
  throw new LeadInputError("Invalid request");

 const v = input as Record<string, unknown>;

 if (typeof v.id !== "string" ||
     !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v.id))
  throw new LeadInputError("Invalid lead ID");

 if (!leadStatuses.some(s => s === v.status))
  throw new LeadInputError("Invalid status");

 if (typeof v.notes !== "string" || v.notes.length > 10000)
  throw new LeadInputError("Invalid notes");

 if (v.followUpDate !== null) {
  if (typeof v.followUpDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(v.followUpDate))
   throw new LeadInputError("Invalid follow-up date");

  const d = new Date(v.followUpDate + "T00:00:00Z");
  if (!Number.isFinite(d.getTime()) ||
      d.toISOString().slice(0,10) !== v.followUpDate)
   throw new LeadInputError("Invalid follow-up date");
 }

 return {
  id: v.id,
  status: v.status as string,
  notes: v.notes,
  followUpDate: v.followUpDate as string | null
 };
}

export async function updateLead(input: unknown) {
 const v = validateLead(input);
 const client = await pool.connect();

 try {
  await client.query("BEGIN");

  const old = await client.query(
   "SELECT lead_status,management_payload,follow_up_date::text FROM port_inquiries WHERE id=$1 FOR UPDATE",
   [v.id]
  );

  if (!old.rowCount) {
   await client.query("ROLLBACK");
   return null;
  }

  if (old.rows[0].lead_status === "converted")
   throw new LeadInputError("Converted lead is locked");

  const payload = encryptRecord(
   {...(old.rows[0].management_payload?decryptRecord(old.rows[0].management_payload,"management:"+v.id) as object:{}),notes:v.notes},"management:"+v.id
  );

  await client.query(
   "UPDATE port_inquiries SET lead_status=$2,management_payload=$3,follow_up_date=$4,updated_at=now() WHERE id=$1",
   [v.id,v.status,payload,v.followUpDate]
  );

  const activityId = randomUUID();

  const activity = encryptRecord({
   previousStatus:old.rows[0].lead_status,
   previousManagement:old.rows[0].management_payload,
   previousFollowUp:old.rows[0].follow_up_date,
   status:v.status,
   notes:v.notes,
   followUpDate:v.followUpDate
  },"activity:"+activityId);

  await client.query(
   "INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,$3,$4)",
   [activityId,v.id,"lead_updated",activity]
  );

  await client.query("COMMIT");
  return {ok:true,id:v.id};
 } catch(error) {
  await client.query("ROLLBACK");
  throw error;
 } finally {
  client.release();
 }
}

export async function listLeadActivity(id:string) {
 if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))
  throw new LeadInputError("Invalid lead ID");

 const result = await pool.query(
  "SELECT id,action,payload,created_at FROM port_lead_activity WHERE inquiry_id=$1 AND action NOT IN ('identity_record','identity_review','apify_lookup','flow_facts','flow_sales','flow_send','flow_draft') ORDER BY created_at DESC LIMIT 100",
  [id]
 );

 return result.rows.map(r=>({
  id:r.id,
  action:r.action,
  createdAt:r.created_at,
  data:decryptRecord(r.payload,"activity:"+r.id)
 }));
}

export function validateSellerContact(input:unknown){
 if(!input||typeof input!=="object")throw new LeadInputError("Invalid contact");
 const v=input as Record<string,unknown>;
 if(typeof v.id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v.id))throw new LeadInputError("Invalid lead");
 if(typeof v.phone!=="string"||v.phone.length>32||typeof v.email!=="string"||v.email.length>254||typeof v.source!=="string"||v.source.length>1000||typeof v.verified!=="boolean"||typeof v.doNotContact!=="boolean")throw new LeadInputError("Invalid contact");
 const phone=v.phone.replace(/[ ()-]/g,""),email=v.email.trim(),source=v.source.trim();
 if(phone&&!/^\+?\d{7,15}$/.test(phone)||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||v.verified&&(!source||(!phone&&!email)))throw new LeadInputError("Invalid contact evidence");
 const contact={id:v.id,phone,email,source,verified:v.verified,doNotContact:v.doNotContact};
 if(!v.verified||v.doNotContact)return contact;
 const proof={...contact,crossSource:typeof v.crossSource==="string"?v.crossSource.trim():"",
   verifiedOn:typeof v.verifiedOn==="string"?v.verifiedOn:"",
   crossPhone:phone&&typeof v.crossPhone==="string"?v.crossPhone:"",
   crossEmail:email&&typeof v.crossEmail==="string"?v.crossEmail:""};
 if(!contactChecked(proof))throw new LeadInputError("Independently corroborate each contact channel");
 return proof;
}
export async function updateSellerContact(input:unknown){
 const {id,...contact}=validateSellerContact(input);
 const client=await pool.connect();
 try{
 await client.query("BEGIN");
 const old=(await client.query("SELECT management_payload,lead_status FROM port_inquiries WHERE id=$1 AND role='landowner' FOR UPDATE",[id])).rows[0];
 if(!old){await client.query("ROLLBACK");return null;}
 if(old.lead_status==="converted")throw new LeadInputError("Converted lead locked");
 const management=old.management_payload?decryptRecord(old.management_payload,"management:"+id) as object:{notes:""};
 if(!contact.doNotContact && (management as {contact?:{doNotContact?:boolean}}).contact?.doNotContact)
  throw new LeadInputError("Opt-out cannot be removed by editing contact information");
 if(!contact.doNotContact){
   const reports=await client.query("SELECT id,payload FROM port_lead_activity WHERE inquiry_id=$1 AND action='identity_review'",[id]);
   if(reports.rows.some(r=>wrongParty(contact,decryptRecord(r.payload,"activity:"+r.id) as Verdict)))
     throw new LeadInputError("Previously identified as the wrong party");
 }
 await client.query("UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",[id,encryptRecord({...management,contact},"management:"+id)]);
 const activityId=randomUUID();
 await client.query("INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,$3,$4)",[activityId,id,"contact_updated",encryptRecord({contact},"activity:"+activityId)]);
 await client.query("COMMIT");return {ok:true};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
