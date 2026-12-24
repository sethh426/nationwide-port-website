import {issueSession,sessionDeadline} from "./admin-security.js";
import { randomBytes, createHash } from "node:crypto";
import { generateAuthenticationOptions, verifyAuthenticationResponse } from "@simplewebauthn/server";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import { pool } from "../db/index.js";

const rpID = "nationwideport.com";
const origin = "https://nationwideport.com";
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const token = () => randomBytes(32).toString("base64url");

export async function beginLogin() {
  const credentials = await pool.query("SELECT credential_id FROM port_admin_credentials WHERE revoked_at IS NULL");
  if (!credentials.rowCount) throw new Error("Administrator enrollment required");
  const options = await generateAuthenticationOptions({ rpID, userVerification: "required", allowCredentials: credentials.rows.map(r => ({ id: r.credential_id })) });
  const attempt = token();
  await pool.query("INSERT INTO port_auth_challenges VALUES ($1,$2,now()+interval '5 minutes')", [hash(attempt), options.challenge]);
  return { attempt, options };
}

export async function finishLogin(attempt: string, response: AuthenticationResponseJSON) {
  const challenge = await pool.query("DELETE FROM port_auth_challenges WHERE token_hash=$1 AND expires_at>now() RETURNING challenge", [hash(attempt)]);
  if (!challenge.rowCount) throw new Error("Invalid or expired challenge");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query("SELECT * FROM port_admin_credentials WHERE credential_id=$1 AND revoked_at IS NULL FOR UPDATE", [response.id]);
    if (!result.rowCount) throw new Error("Unknown credential");
    const row = result.rows[0];
    const verification = await verifyAuthenticationResponse({ response, expectedChallenge: challenge.rows[0].challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true, credential: { id: row.credential_id, publicKey: new Uint8Array(row.public_key), counter: Number(row.counter) } });
    if (!verification.verified) throw new Error("Authentication failed");
    await client.query("UPDATE port_admin_credentials SET counter=$1 WHERE credential_id=$2", [verification.authenticationInfo.newCounter, row.credential_id]);
    const session = issueSession();
    await client.query("DELETE FROM port_admin_sessions WHERE expires_at<=now() OR credential_id=$1",[row.credential_id]);
    await client.query("DELETE FROM port_auth_challenges WHERE expires_at<=now()");
    await client.query("INSERT INTO port_admin_sessions VALUES ($1,$2,$3)", [hash(session), row.credential_id,sessionDeadline(session)]);
    await client.query("COMMIT");
    return session;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function requireSession(session: string) {
  const deadline=sessionDeadline(session);
  const result = await pool.query("UPDATE port_admin_sessions s SET expires_at=$2 FROM port_admin_credentials c WHERE c.credential_id=s.credential_id AND s.token_hash=$1 AND s.expires_at>now() AND c.revoked_at IS NULL", [hash(session),deadline]);
  if (!result.rowCount) throw new Error("Unauthorized");
}

export async function revokeSession(session: string) {
  await pool.query("DELETE FROM port_admin_sessions WHERE token_hash=$1", [hash(session)]);
}
