import { randomUUID, timingSafeEqual, createHash } from "node:crypto";
import { pool } from "../db/index.js";
import { encryptRecord, decryptRecord } from "./encryption.js";
const digest = (s: string) => createHash("sha256").update(s).digest();
export function authorizeInquiry(value: string) {
  const expected = process.env.PORT_INQUIRY_TOKEN;
  return (
    !!expected &&
    expected.length >= 43 &&
    timingSafeEqual(digest(value), digest(expected))
  );
}
export async function storeInquiry(input: unknown) {
  if (!input || typeof input !== "object") throw Error("Invalid inquiry");
  const v = input as Record<string, unknown>;
  const limits = { name: 100, email: 254, property: 240, details: 1500 };
  if (v.role !== "landowner" && v.role !== "builder")
    throw Error("Invalid role");
  for (const [k, n] of Object.entries(limits))
    if (typeof v[k] !== "string" || (v[k] as string).length > n)
      throw Error("Invalid field");
  if (
    !(v.name as string).trim() ||
    !(v.property as string).trim() ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email as string)
  )
    throw Error("Invalid inquiry");
  const id = randomUUID();
  const payload = Object.fromEntries(Object.keys(limits).map((k) => [k, v[k]]));
  await pool.query(
    "INSERT INTO port_inquiries(id,role,payload) VALUES($1,$2,$3)",
    [id, v.role, encryptRecord(payload, "inquiry:" + id)],
  );
  return { id };
}

export async function listInquiries() {
  const r = await pool.query(
    "SELECT id,role,payload,created_at,lead_status,management_payload,follow_up_date::text AS follow_up_date,updated_at FROM port_inquiries ORDER BY created_at DESC LIMIT 100",
  );
  const eligible = r.rows.some(
    (x) =>
      x.role === "landowner" &&
      ["qualified", "matched", "negotiating"].includes(x.lead_status),
  )
    ? await (await import("./pipeline.js")).reviewableSellers()
    : new Set<string>();
  return r.rows.map((x) => {
    const p = decryptRecord(x.payload, "inquiry:" + x.id) as any;
    const management = x.management_payload
      ? (decryptRecord(x.management_payload, "management:" + x.id) as any)
      : { notes: "" };
    const reviewCurrent = eligible.has(x.id);
    return {
      ...p,
      reviewCurrent,
      id: x.id,
      role: x.role,
      createdAt: x.created_at,
      status: x.lead_status,
      followUpDate: x.follow_up_date,
      updatedAt: x.updated_at,
      management,
    };
  });
}
