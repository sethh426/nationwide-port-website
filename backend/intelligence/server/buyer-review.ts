import { randomUUID } from "node:crypto";
import { pool } from "../db/index.js";
import { decryptRecord, encryptRecord } from "./encryption.js";
import { columns, parseBuyers, type Buyer } from "./matching.js";
import { Hold } from "./lookup.js";
import { demandState, reference, today, recent } from "./evidence-policy.js";
import { fingerprint } from "./dispatch.js";

export const ruleFields = [
  "state",
  "flCounty",
  "town",
  "zip",
  "section",
  "excludedSections",
  "minAcres",
  "maxAcres",
  "budget",
  "strictBudget",
  "expires",
  "notes",
] as const;

export function demandCard(b: Buyer, buyer: string, index: number) {
  return {
    buyer,
    index,
    name: b.name,
    status: demandState(b),
    confirmedOn: b.confirmedOn,
    revision: fingerprint(b),
    rules: Object.fromEntries(ruleFields.map((k) => [k, b[k] ?? ""])),
  };
}

export function reviewedBox(b: Buyer, input: any): Buyer {
  if (input.revision !== fingerprint(b) || b.doNotContact)
    throw new Hold("Criteria changed. Reload this buyer.");
  if (input.pause === true) {
    const { confirmedOn, ...rest } = b;
    return { ...rest, demandConfirmed: false };
  }
  if (
    !recent(input.confirmedOn, 30) ||
    !reference(input.source) ||
    input.confirmed !== true ||
    !input.rules ||
    !ruleFields.every((k) => typeof input.rules[k] === "string")
  )
    throw new Hold("Record current direct buyer confirmation and its source");
  const values: Record<string, unknown> = {
    ...b,
    source: input.source,
    confirmedOn: input.confirmedOn,
    demandConfirmed: true,
  };
  for (const field of ruleFields) values[field] = input.rules[field];
  const line = columns
    .split(",")
    .map((k) => '"' + String(values[k] ?? "").replaceAll('"', '""') + '"')
    .join(",");
  const box = parseBuyers(columns + "\n" + line)[0];
  if (demandState(box) !== "Current" || (box.expires && box.expires < today()))
    throw new Hold("Check confirmation and end date");
  return box;
}
export async function reviewDemand(v: any) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const r = (
      await c.query(
        "SELECT payload,management_payload FROM port_inquiries WHERE role='builder' AND id=$1 AND lead_status NOT IN ('archived','disqualified','converted') FOR UPDATE",
        [v.buyer],
      )
    ).rows[0];
    if (!r) throw new Hold("Buyer unavailable");
    const p = decryptRecord(r.payload, "inquiry:" + v.buyer) as any;
    const m = r.management_payload
      ? (decryptRecord(r.management_payload, "management:" + v.buyer) as any)
      : {};
    const boxes: Buyer[] = p.boxes ?? [p.buyer],
      previous = boxes[v.index];
    if (!Number.isInteger(v.index) || !previous || m.contact?.doNotContact)
      throw new Hold("Buyer unavailable");
    const next = reviewedBox(previous, v);
    boxes[v.index] = next;
    const primary = boxes[0];
    const updated = {
      ...p,
      buyer: primary,
      boxes,
      property: [primary.town, primary.state].filter(Boolean).join(", "),
      details: primary.notes,
    };
    await c.query(
      "UPDATE port_inquiries SET payload=$2,updated_at=now() WHERE id=$1",
      [v.buyer, encryptRecord(updated, "inquiry:" + v.buyer)],
    );
    const id = randomUUID();
    await c.query(
      "INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES ($1,$2,'demand_review',$3)",
      [
        id,
        v.buyer,
        encryptRecord({ index: v.index, previous, next }, "activity:" + id),
      ],
    );
    await c.query("COMMIT");
    return { status: demandState(next) };
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
