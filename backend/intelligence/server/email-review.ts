import { randomUUID } from "node:crypto";
import { pool } from "../db/index.js";
import { encryptRecord, decryptRecord } from "./encryption.js";
import { contactChecked, reference } from "./evidence-policy.js";

export class EmailReviewError extends Error {}
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function emailKey(value: unknown): string {
  if (typeof value !== "string") return "";
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}
export function validateEmailDraft(input: unknown) {
  if (!input || typeof input !== "object") throw new EmailReviewError();
  const v = input as Record<string, unknown>;
  if (typeof v.id !== "string" || !uuid.test(v.id) ||
      typeof v.subject !== "string" || !v.subject.trim() || v.subject.length > 200 || /[\r\n]/.test(v.subject) ||
      typeof v.body !== "string" || !v.body.trim() || v.body.length > 5000 || !reference(v.evidence))
    throw new EmailReviewError();
  return { id: v.id, subject: v.subject.trim(), body: v.body.trim(), evidence: v.evidence.trim() };
}
type Person = { id: string; role: string; status: string; p: any; m: any };
export function recipient(person: Person) {
  return emailKey(person.role === "landowner" ? person.m.contact?.email : person.p.email);
}
// Preserve restrictions across subsequent events and across duplicate lead records.
export function suppressedAddresses(people: Person[], events: { inquiryId: string; data: any }[]) {
  const blocked = new Set<string>();
  const byId = new Map(people.map(p => [p.id, p]));
  const add = (v: unknown) => { const key = emailKey(v); if (key) blocked.add(key); };
  for (const p of people) {
    for (const address of Array.isArray(p.m.bouncedEmails) ? p.m.bouncedEmails : []) add(address);
    if (p.m.contact?.doNotContact || p.p.buyer?.doNotContact || p.p.boxes?.some((b: any) => b.doNotContact) ||
        p.m.lastOutreach?.outcome === "opted_out" || p.m.lastOutreach?.outcome === "bounced" && p.m.lastOutreach?.channel === "email") {
      add(recipient(p)); add(p.p.email); add(p.m.contact?.email);
      add(p.m.lastOutreach?.recipient);
    }
  }
  for (const event of events) {
    const p = byId.get(event.inquiryId), e = event.data;
    if (e?.outcome === "opted_out" || e?.channel === "email" && e?.outcome === "bounced") {
      if (e.recipient) add(e.recipient);
      // Older events did not capture the address. Conservatively hold current addresses too.
      else if (p) { add(recipient(p)); add(p.p.email); add(p.m.contact?.email); }
    }
    if (e?.contact?.doNotContact && p) { add(recipient(p)); add(e.contact.email); add(p.p.email); }
  }
  return blocked;
}
export function canDraft(p: Person, blocked: Set<string>) {
  const address = recipient(p);
  return !!address && !blocked.has(address) &&
    !["archived", "disqualified", "converted"].includes(p.status) &&
    !p.m.contact?.doNotContact && !p.p.buyer?.doNotContact &&
    !p.p.boxes?.some((b: any) => b.doNotContact) &&
    (p.role === "landowner" ? contactChecked(p.m.contact) : p.role === "builder");
}
async function readPeople(client: any): Promise<Person[]> {
  const rows = (await client.query("SELECT id,role,lead_status,payload,management_payload FROM port_inquiries ORDER BY id LIMIT 5001")).rows;
  if (rows.length > 5000) throw new EmailReviewError("Review capacity reached");
  return rows.map((r: any) => ({ id: r.id, role: r.role, status: r.lead_status,
    p: decryptRecord(r.payload, "inquiry:" + r.id),
    m: r.management_payload ? decryptRecord(r.management_payload, "management:" + r.id) : {} }));
}
export async function queueEmailDraft(input: unknown) {
  const v = validateEmailDraft(input), c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(7721902)");
    const people = await readPeople(c);
    const p = people.find(x => x.id === v.id);
    if (!p) throw new EmailReviewError();
    // Lock and reread the target before writing its encrypted management record.
    const locked = (await c.query("SELECT payload,management_payload,role,lead_status FROM port_inquiries WHERE id=$1 FOR UPDATE", [v.id])).rows[0];
    if (!locked) throw new EmailReviewError();
    p.p = decryptRecord(locked.payload, "inquiry:" + v.id);
    p.m = locked.management_payload ? decryptRecord(locked.management_payload, "management:" + v.id) : {};
    p.role = locked.role; p.status = locked.lead_status;
    const logs = (await c.query("SELECT id,inquiry_id,payload FROM port_lead_activity WHERE action IN ('outreach_recorded','contact_updated') ORDER BY created_at DESC LIMIT 20001")).rows;
    if (logs.length > 20000) throw new EmailReviewError("Review capacity reached");
    const events = logs.map((r: any) => ({ inquiryId: r.inquiry_id, data: decryptRecord(r.payload, "activity:" + r.id) }));
    const blocked = suppressedAddresses(people, events);
    if (!canDraft(p, blocked) || people.some(x => recipient(x) === recipient(p) && x.m.emailDraft?.status === "pending_review"))
      throw new EmailReviewError("Contact restricted or draft already pending");
    const draft = { ...v, draftId: randomUUID(), recipient: recipient(p), status: "pending_review", createdAt: new Date().toISOString() };
    await c.query("UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",
      [v.id, encryptRecord({ ...p.m, emailDraft: draft }, "management:" + v.id)]);
    const id = randomUUID();
    await c.query("INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,'email_draft_queued',$3)",
      [id, v.id, encryptRecord({ draftId: draft.draftId }, "activity:" + id)]);
    await c.query("COMMIT"); return { ok: true, draftId: draft.draftId };
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
export async function cancelEmailDraft(input: unknown) {
  const v = input as { id?: unknown; draftId?: unknown } | null;
  if (!v || typeof v.id !== "string" || typeof v.draftId !== "string" || !uuid.test(v.id) || !uuid.test(v.draftId))
    throw new EmailReviewError();
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(7721902)");
    const row = (await c.query("SELECT management_payload FROM port_inquiries WHERE id=$1 FOR UPDATE", [v.id])).rows[0];
    if (!row?.management_payload) throw new EmailReviewError();
    const m = decryptRecord(row.management_payload, "management:" + v.id) as any;
    if (m.emailDraft?.draftId !== v.draftId || m.emailDraft.status !== "pending_review") throw new EmailReviewError();
    await c.query("UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",
      [v.id, encryptRecord({ ...m, emailDraft: { ...m.emailDraft, status: "cancelled", cancelledAt: new Date().toISOString() } }, "management:" + v.id)]);
    const id = randomUUID();
    await c.query("INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,'email_draft_cancelled',$3)",
      [id, v.id, encryptRecord({ draftId: v.draftId }, "activity:" + id)]);
    await c.query("COMMIT"); return { ok: true };
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
