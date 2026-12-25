import { readFileSync } from "node:fs";
import { pool } from "../db/index.js";
import { encryptRecord, decryptRecord } from "./encryption.js";

// Capture the boot identity once. Switching a filesystem pointer must not make
// the old process report a successful restart.
function bootIdentity() {
  try {
    const sha = readFileSync(
      new URL("../../COMMIT", import.meta.url),
      "ascii",
    ).trim();
    if (/^[a-f0-9]{40}$/.test(sha)) return sha;
  } catch {
    /* Local development does not have a packaged release. */
  }
  return null;
}
const commit = bootIdentity();
export async function storageCheck() {
  const c = await pool.connect();
  try {
    await c.query("BEGIN READ ONLY");
    await c.query("SET LOCAL statement_timeout = '1500ms'");
    await c.query(
      "SELECT id,lead_status,management_payload,updated_at FROM port_inquiries LIMIT 0",
    );
    await c.query(
      "SELECT id,inquiry_id,action,payload FROM port_lead_activity LIMIT 0",
    );
    await c.query(
      "SELECT id,state,jurisdiction_id,assessment_id,status,evidence FROM port_parcel_candidates LIMIT 0",
    );
    await c.query(
      "SELECT credential_id,expires_at FROM port_admin_sessions LIMIT 0",
    );
    const row = (
      await c.query(
        "SELECT id,payload FROM port_inquiries ORDER BY created_at DESC LIMIT 1",
      )
    ).rows[0];
    if (row) decryptRecord(row.payload, "inquiry:" + row.id);
    if (
      decryptRecord(encryptRecord("ready", "readiness"), "readiness") !==
      "ready"
    )
      throw Error("Unavailable");
    const access = (
      await c.query(`
      SELECT
        NOT pg_is_in_recovery() AND current_setting('default_transaction_read_only')='off' AS writable,
        has_table_privilege('port_parcel_candidates','INSERT') AS parcels,
        has_table_privilege('port_inquiries','INSERT') AND
        has_table_privilege('port_inquiries','UPDATE') AS inquiries,
        has_table_privilege('port_lead_activity','INSERT') AND
        has_column_privilege('port_lead_activity','payload','UPDATE') AS activity
    `)
    ).rows[0];
    await c.query("COMMIT");
    return {
      writable: access.writable === true,
      parcels: access.parcels === true,
      inquiries: access.inquiries === true,
      activity: access.activity === true,
    };
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export async function releaseHealth() {
  if (!commit) throw Error("Unpackaged release");
  await storageCheck();
  return { ok: true, commit };
}

// Operator-only release evidence. No vendor requests, credential data or lead counts.
export async function deploymentStatus() {
  const access = await storageCheck();
  return {
    commit,
    access,
    checkedAt: new Date().toISOString(),
    discovery: process.env.PORT_ENABLE_FL_DISCOVERY === "true",
    paidFlag: process.env.PORT_APIFY_BILLING_REVIEWED === "true",
    deliveryFlag: process.env.PORT_DS_SEND === "enabled",
  };
}
