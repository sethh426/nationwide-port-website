import type { PoolClient } from "pg";
import { randomUUID } from "node:crypto";
import { pool } from "../db/index.js";
import { decryptRecord, encryptRecord } from "./encryption.js";
import { Hold } from "./lookup.js";

type Candidate = {
  state: string;
  jurisdiction_id: string;
  assessment_id: string;
  evidence: object;
};
type DB = Pick<PoolClient, "query">;

// The service has SELECT and INSERT on the assessor table. Serialize all PORT
// writers without requesting a table lock or rewriting the source evidence.
export async function addParcels(rows: Candidate[]) {
  if (!rows.length) return 0;
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(7721940)");
    const inserted = await c.query(
      `INSERT INTO port_parcel_candidates(id,state,jurisdiction_id,assessment_id,evidence)
    SELECT id,state,jurisdiction_id,assessment_id,evidence FROM
    jsonb_to_recordset($1::jsonb) AS items(id uuid,state text,jurisdiction_id text,assessment_id text,evidence jsonb)
    ON CONFLICT (state,jurisdiction_id,assessment_id) DO NOTHING`,
      [JSON.stringify(rows.map((row) => ({ ...row, id: randomUUID() })))],
    );
    if (
      (await c.query("SELECT count(*)::int AS n FROM port_parcel_candidates"))
        .rows[0].n > 5000
    )
      throw new Hold("This batch exceeds parcel capacity. Nothing saved.");
    await c.query("COMMIT");
    return inserted.rowCount ?? 0;
  } catch (err) {
    await c.query("ROLLBACK");
    throw err;
  } finally {
    c.release();
  }
}
export async function addParcel(
  state: string,
  jurisdiction_id: string,
  assessment_id: string,
  evidence: object,
) {
  const count = await addParcels([
    { state, jurisdiction_id, assessment_id, evidence },
  ]);
  return { saved: count === 1, duplicate: count === 0 };
}

// Each listing decision belongs to the buyer review which prompted it.
// The random parcel UUID makes the latest decision apply across all buyers.
// A recheck restores unknown status only. It never establishes off-market proof.
function decode(row: any) {
  const data = decryptRecord(row.payload, "activity:" + row.id) as any;
  if (
    row.action !== "listing:" + data.parcelId ||
    typeof data.listed !== "boolean"
  )
    throw new Hold("Check listing history");
  return {
    id: row.id,
    parcelId: data.parcelId,
    listedAt: data.listed ? row.created_at.toISOString() : undefined,
  };
}
export async function overlayListings(db: DB, parcels: any[]) {
  const result =
    await db.query(`SELECT DISTINCT ON (action) id,action,payload,created_at
 FROM port_lead_activity WHERE action LIKE 'listing:%' ORDER BY action,created_at DESC,id DESC LIMIT 5001`);
  if (result.rows.length > 5000)
    throw new Hold("Listing history exceeds capacity");
  const byId = new Map(parcels.map((x) => [x.id, x]));
  for (const row of result.rows) {
    const event = decode(row),
      p = byId.get(event.parcelId);
    if (!p) continue;
    p.listingId = event.id;
    if (event.listedAt) p.evidence.listedAt = event.listedAt;
  }
}
export async function listingState(db: DB, id: string) {
  const row = (
    await db.query(
      "SELECT id,action,payload,created_at FROM port_lead_activity WHERE action=$1 ORDER BY created_at DESC,id DESC LIMIT 1",
      ["listing:" + id],
    )
  ).rows[0];
  return row ? decode(row) : undefined;
}
export async function withListingLock<T>(
  parcelId: string,
  expected: string | undefined,
  fn: (c: PoolClient, listed: boolean) => Promise<T>,
) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1::text,7721941))",
      [parcelId],
    );
    const prior = await listingState(c, parcelId);
    if (prior?.id !== expected)
      throw new Hold("Listing decision changed. Refresh the parcel.");
    const result = await fn(c, !!prior?.listedAt);
    await c.query("COMMIT");
    return result;
  } catch (err) {
    await c.query("ROLLBACK");
    throw err;
  } finally {
    c.release();
  }
}
export async function recordListing(
  parcel: { id: string; listingId?: string; evidence: object },
  buyer: string,
  listed: boolean,
) {
  return withListingLock(parcel.id, parcel.listingId, async (c, held) => {
    const { rows } = await c.query(
      `SELECT evidence FROM port_parcel_candidates WHERE id=$1 AND status NOT IN ('archived','rejected')
  AND NOT EXISTS(SELECT 1 FROM port_inquiries WHERE id=$1)`,
      [parcel.id],
    );
    const { listedAt, ...source } = parcel.evidence as any;
    if (
      !rows[0] ||
      rows[0].evidence.listedAt ||
      held === listed ||
      JSON.stringify(rows[0].evidence) !== JSON.stringify(source)
    )
      throw new Hold(
        "Parcel changed or source still shows a listing. Review the source first.",
      );
    const id = randomUUID();
    await c.query(
      "INSERT INTO port_lead_activity(id,inquiry_id,action,payload,created_at) VALUES($1,$2,$3,$4,clock_timestamp())",
      [
        id,
        buyer,
        "listing:" + parcel.id,
        encryptRecord({ parcelId: parcel.id, listed }, "activity:" + id),
      ],
    );
    return { ok: true };
  });
}
