import { sourceOrigin, type Anchor, type Finding } from "./owner-identity.js";
import { normalize, contactChecked, today } from "./evidence-policy.js";
import { randomUUID } from "node:crypto";
import { pool } from "../db/index.js";
import { decryptRecord, encryptRecord } from "./encryption.js";
import {
  enabled,
  probe,
  start,
  collect,
  purge,
  inputFor,
  type Owner,
  type Source,
} from "./apify.js";
export class Hold extends Error {}
type Job = {
  actualMicros?: number | null;
  source: Source;
  owner: Owner;
  run?: string;
  status: string;
  numbers?: string[]; // Legacy cleanup checkpoint only
  anchor?: Anchor;
  origin?: string | null;
  finding?: Finding;
  collected?: boolean;
  on?: string;
  clean?: boolean;
};
// Cover a full monthly billing cycle regardless of its renewal day or DST.
// Use the database clock for both the preview and the locked reservation.
const ledgerLimit = 20000;
export function monthlyLimit() {
  const raw = process.env.PORT_APIFY_BUDGET_CENTS ?? "450";
  return /^\d{1,3}$/.test(raw) ? Math.min(450, Number(raw)) : 0;
}
export function ownerIdentity(o: Owner) {
  return [o.firstName, o.lastName, o.city, o.state].map(normalize).join("|");
}
export function budgetState(
  jobs: (Pick<Job, "status" | "actualMicros" | "clean"> & {
    inWindow?: boolean;
  })[],
) {
  const limitCents = monthlyLimit();
  let reservedCents = 0,
    missing = 0,
    over = 0,
    open = 0,
    knownMicros = 0;
  for (const j of jobs) {
    // Only the window totals age out. Unresolved jobs still stop new starts.
    const current = j.inWindow !== false;
    if (current) reservedCents += 5;
    if (!Number.isSafeInteger(j.actualMicros) || j.actualMicros! < 0) missing++;
    else {
      if (current) knownMicros += j.actualMicros!;
      if (j.actualMicros! > 50000) over++;
    }
    if (
      j.clean !== true ||
      !["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(j.status)
    )
      open++;
  }
  const hold =
    process.env.PORT_APIFY_BILLING_REVIEWED !== "true"
      ? "Confirm the provider hard limit and approved Actor pricing before any run"
      : reservedCents + 5 > limitCents
        ? "Rolling 31-day reservation limit reached"
        : missing || open || over
          ? "Reconcile pending, unknown or over-limit provider charges and cleanup first"
          : null;
  return {
    reservedCents,
    limitCents,
    knownMicros,
    missing,
    over,
    open,
    hold,
    availableStarts: hold ? 0 : Math.floor((limitCents - reservedCents) / 5),
  };
}
async function ledger(db: Pick<import("pg").PoolClient, "query">) {
  const entries = await db.query(
    `SELECT id, payload, created_at >= now() - interval '744 hours' AS in_window
       FROM port_lead_activity WHERE action='apify_lookup' LIMIT $1`,
    [ledgerLimit + 1],
  );
  // Status is encrypted. Never infer that unexamined older rows are settled.
  if (entries.rows.length > ledgerLimit)
    throw new Hold(
      "Review the complete lookup history before starting new runs",
    );
  return budgetState(
    entries.rows.map((item) => ({
      ...(decryptRecord(item.payload, "activity:" + item.id) as Job),
      inWindow: item.in_window,
    })),
  );
}
export async function provider() {
  const auth = await probe(),
    sources = enabled(),
    state = await ledger(pool);
  const hold =
    state.hold ??
    (auth !== "Authenticated"
      ? auth
      : !sources.length
        ? "No approved sources"
        : null);
  return {
    ...state,
    auth,
    sources,
    hold,
    availableStarts: hold ? 0 : state.availableStarts,
  };
}
export async function reserve(
  seller: string,
  anchor: Anchor,
  source: Source,
  eligible: () => Promise<boolean>,
  context: { buyer: string; subject: string; reviewId: string },
) {
  if (monthlyLimit() < 5) throw new Hold("Paid research disabled by budget");
  if (process.env.PORT_APIFY_BILLING_REVIEWED !== "true")
    throw new Hold(
      "Confirm the provider hard limit and approved Actor pricing before any run",
    );
  if (!enabled().includes(source) || (await probe()) !== "Authenticated")
    throw new Hold("Check Apify access and source approval");
  const owner = anchor.owner;
  inputFor(source, owner);
  const c = await pool.connect(),
    id = randomUUID();
  const job: Job = {
    owner,
    anchor,
    source,
    origin: sourceOrigin(source),
    on: today(),
    status: "Reserved",
    ...context,
  };
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(7721917)");
    const { hold } = await ledger(c);
    if (hold) throw new Hold(hold);
    await c.query(
      "SELECT id FROM port_inquiries WHERE id IN ($1,$2) ORDER BY id FOR UPDATE",
      [seller, context.buyer],
    );
    const row = (
      await c.query(
        "SELECT lead_status,management_payload FROM port_inquiries WHERE id=$1 AND role='landowner' FOR UPDATE",
        [seller],
      )
    ).rows[0];
    const m = row?.management_payload
      ? (decryptRecord(row.management_payload, "management:" + seller) as any)
      : {};
    if (
      !row ||
      !["qualified", "matched"].includes(row.lead_status) ||
      m.contact?.phone ||
      contactChecked(m.contact) ||
      m.contact?.doNotContact ||
      m.lastOutreach
    )
      throw new Hold("Existing contact or excluded seller");
    if (!(await eligible())) throw new Hold("Seller requires review");
    const recent = (
      await c.query(
        "SELECT id,payload,inquiry_id FROM port_lead_activity WHERE action='apify_lookup' AND created_at>now()-interval '30 days'",
      )
    ).rows;
    let attempts = 0;
    for (const r of recent) {
      const prev = decryptRecord(r.payload, "activity:" + r.id) as Job;
      if (
        r.inquiry_id !== seller &&
        ownerIdentity(prev.owner) !== ownerIdentity(owner)
      )
        continue;
      // A second source is only for the same anchored case. Do not share
      // contacts or repeat searches across possibly duplicate seller records.
      if (
        r.inquiry_id !== seller ||
        prev.anchor?.key !== anchor.key ||
        prev.source === source ||
        !prev.clean ||
        prev.status !== "SUCCEEDED"
      )
        throw new Hold("Check existing research before another lookup");
      if (++attempts >= 3)
        throw new Hold("Three searches used. Review manually.");
    }
    await c.query(
      "INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,'apify_lookup',$3)",
      [id, seller, encryptRecord(job, "activity:" + id)],
    );
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
  // Commit the reservation before the network call. Never retry a possibly billed start.
  try {
    job.run = await start(source, owner);
    job.status = "Running";
  } catch {
    job.status = "Unknown start · reconcile in Apify";
  }
  await save(id, job);
  return { id, status: job.status };
}
async function save(id: string, job: Job) {
  await pool.query(
    "UPDATE port_lead_activity SET payload=$2 WHERE id=$1 AND action='apify_lookup'",
    [id, encryptRecord(job, "activity:" + id)],
  );
}
export async function poll(id: string) {
  const r = (
    await pool.query(
      "SELECT payload FROM port_lead_activity WHERE id=$1 AND action='apify_lookup'",
      [id],
    )
  ).rows[0];
  if (!r) throw new Hold("Missing lookup");
  const job = decryptRecord(r.payload, "activity:" + id) as Job;
  if (!job.run || job.clean) return { status: job.status };
  if (!job.collected && !job.numbers) {
    const result = await collect(job.run, job.anchor);
    if (!result) return { status: "Running" };
    Object.assign(job, result, { collected: true });
    await save(id, job);
  }
  await purge(job.run);
  job.clean = true;
  await save(id, job);
  return { status: job.status };
}

// Resume encrypted jobs after restart. No worker can launch or retry a paid search.
let working = false;
export async function reconcile() {
  if (working || !process.env.APIFY_TOKEN) return;
  working = true;
  try {
    const rows = (
      await pool.query(
        "SELECT id,payload FROM port_lead_activity WHERE action='apify_lookup' AND created_at>now()-interval '31 days' ORDER BY created_at LIMIT 300",
      )
    ).rows;
    for (const row of rows) {
      const job = decryptRecord(row.payload, "activity:" + row.id) as Job;
      if (job.clean || !job.run) continue;
      try {
        await poll(row.id);
      } catch {
        console.warn("Apify cleanup or reconciliation pending");
      }
    }
  } finally {
    working = false;
  }
}
