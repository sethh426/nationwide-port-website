import { pageCache } from "./page-cache.js";
import { randomUUID } from "node:crypto";
import { pool } from "../db/index.js";
import { Hold } from "./lookup.js";
import { searchFlorida } from "./florida-search.js";
import type { Buyer } from "./matching.js";

const cachedPage = pageCache<Awaited<ReturnType<typeof searchFlorida>>>(
  16,
  10 * 60_000,
);
// A scan writes assessor records only. It never creates a lead, looks up a
// contact or changes an existing parcel, including archived and rejected ones.
export async function saveSearchPage(
  b: Buyer,
  cursor: { start: number; end: number },
) {
  const key = JSON.stringify([
    b.state,
    b.flCounty,
    b.zip,
    b.town,
    b.section,
    b.excludedSections,
    b.minAcres,
    b.maxAcres,
    cursor?.start,
    cursor?.end,
  ]);
  const { candidates, ...report } = await cachedPage(key, () =>
    searchFlorida(b, cursor),
  );
  if (!candidates.length) return { ...report, added: 0, existing: 0 };
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "LOCK TABLE port_parcel_candidates IN SHARE ROW EXCLUSIVE MODE",
    );
    const saved = await client.query(
      `
      INSERT INTO port_parcel_candidates (id,state,jurisdiction_id,assessment_id,evidence)
      SELECT id,'FL',jurisdiction_id,assessment_id,evidence FROM
        jsonb_to_recordset($1::jsonb) AS incoming(id uuid,jurisdiction_id text,assessment_id text,evidence jsonb)
      ON CONFLICT (state,jurisdiction_id,assessment_id) DO NOTHING
    `,
      [JSON.stringify(candidates.map((p) => ({ ...p, id: randomUUID() })))],
    );
    const count = await client.query(
      "SELECT COUNT(*)::int AS n FROM port_parcel_candidates",
    );
    if (count.rows[0].n > 5000)
      throw new Hold("This batch exceeds parcel capacity. Nothing saved.");
    await client.query("COMMIT");
    const added = saved.rowCount ?? 0;
    return { ...report, added, existing: candidates.length - added };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
