import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { generateRegistrationOptions, verifyRegistrationResponse } from "@simplewebauthn/server";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { pool } from "../db/index.js";

const rpID = "nationwideport.com";
const origin = "https://nationwideport.com";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
function authorize(secret: string) {
  const expected = process.env.PORT_ENROLLMENT_TOKEN;
  if (!expected || expected.length < 43 || typeof secret !== "string" ||
      !timingSafeEqual(Buffer.from(hash(secret)), Buffer.from(hash(expected)))) {
    throw new Error("Enrollment unavailable");
  }
}
export async function beginEnrollment(secret: string) {
  authorize(secret);
  const existing = await pool.query("SELECT 1 FROM port_admin_credentials WHERE revoked_at IS NULL LIMIT 1");
  if (existing.rowCount) throw new Error("Enrollment unavailable");
  const options = await generateRegistrationOptions({
    rpName: "PORT", rpID, userName: "PORT administrator",
    userID: new TextEncoder().encode("port-admin-v1"),
    attestationType: "none",
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  const attempt = randomBytes(32).toString("base64url");
  await pool.query("INSERT INTO port_auth_challenges VALUES ($1,$2,now()+interval '5 minutes')", [hash("enroll:"+attempt), options.challenge]);
  return { attempt, options };
}
export async function finishEnrollment(secret: string, attempt: string, response: RegistrationResponseJSON) {
  authorize(secret);
  const challenge = await pool.query("DELETE FROM port_auth_challenges WHERE token_hash=$1 AND expires_at>now() RETURNING challenge", [hash("enroll:"+attempt)]);
  if (!challenge.rowCount) throw new Error("Invalid challenge");
  const result = await verifyRegistrationResponse({ response, expectedChallenge: challenge.rows[0].challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
  if (!result.verified || !result.registrationInfo) throw new Error("Enrollment failed");
  const credential = result.registrationInfo.credential;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("LOCK TABLE port_admin_credentials IN EXCLUSIVE MODE");
    const existing = await client.query("SELECT 1 FROM port_admin_credentials WHERE revoked_at IS NULL LIMIT 1");
    if (existing.rowCount) throw new Error("Enrollment unavailable");
    await client.query("INSERT INTO port_admin_credentials (credential_id,public_key,counter) VALUES ($1,$2,$3)", [credential.id, Buffer.from(credential.publicKey), credential.counter]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
