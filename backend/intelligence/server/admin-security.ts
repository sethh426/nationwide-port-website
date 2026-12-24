import { randomBytes } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";

export const maxAge = 8 * 3600;
export const idleSeconds = 15 * 60;
// The entire token, including issuance time, is bound to the server-side hash.
export function issueSession(now = Date.now()) {
  return (
    Math.floor(now / 1000)
      .toString(16)
      .padStart(8, "0") +
    "_" +
    randomBytes(25).toString("base64url")
  );
}
export function sessionDeadline(value: string, now = Date.now()) {
  if (!/^[a-f0-9]{8}_[A-Za-z0-9_-]{34}$/.test(value))
    throw Error("Unauthorized");
  const issued = parseInt(value.slice(0, 8), 16) * 1000;
  if (issued > now || now >= issued + maxAge * 1000)
    throw Error("Unauthorized");
  return new Date(Math.min(issued + maxAge * 1000, now + idleSeconds * 1000));
}
export function validRequest(headers: IncomingHttpHeaders, method?: string) {
  const source = headers["sec-fetch-site"];
  if (source && source !== "same-origin") return false;
  if (headers.origin && headers.origin !== "https://nationwideport.com")
    return false;
  if (headers["sec-fetch-dest"] && headers["sec-fetch-dest"] !== "empty")
    return false;
  return method === "GET" || method === "POST";
}
export function reviewAllowed(session: string, now = Date.now()) {
  for (const [id, end] of cooldown) if (end <= now) cooldown.delete(id);
  if (cooldown.has(session) || cooldown.size >= 128) return false;
  cooldown.set(session, now + 15000);
  return true;
}
const cooldown = new Map<string, number>();
