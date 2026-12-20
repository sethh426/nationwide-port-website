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
   {notes:v.notes},"management:"+v.id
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
  "SELECT id,action,payload,created_at FROM port_lead_activity WHERE inquiry_id=$1 ORDER BY created_at DESC LIMIT 100",
  [id]
 );

 return result.rows.map(r=>({
  id:r.id,
  action:r.action,
  createdAt:r.created_at,
  data:decryptRecord(r.payload,"activity:"+r.id)
 }));
}
