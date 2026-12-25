import { checks, type Check, type Finding, type QualificationInput } from "./qualification.js";
import type { Evidence, SiteInput } from "./site-feasibility.js";

import { siteKeys, type SiteKey } from "../../shared/site-fields.js";
export type EvidenceRow = {
  key: string; value?: unknown; sourceUrl: string; checkedOn: string; note: string;
  status?: "reported" | "preliminary" | "verified";
  outcome?: "pass" | "concern" | "fail";
  reviewed: true;
};
export type SiteRecord = {
  version: 1; parcelId: string; buyerId: string; revision: string;
  proposedUse: string; apn: string; county: string; rows: EvidenceRow[];
};
const text = (v: unknown, max: number) =>
  typeof v === "string" && v.trim().length > 0 && v.trim().length <= max ? v.trim() : null;
function safeUrl(v: unknown) {
  try {
    const u = new URL(String(v));
    return typeof v === "string" && v.length <= 1000 && u.protocol === "https:" &&
      !u.username && !u.password && !u.hash ? u.href : null;
  } catch { return null; }
}
function checkedDate(v: unknown, now: string) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const t = Date.parse(v);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v &&
    v <= now.slice(0, 10);
}
function siteValue(key: SiteKey, v: unknown) {
  if (key === "allowedUses") return Array.isArray(v) && v.length > 0 && v.length <= 20 &&
    v.every(x => typeof x === "string" && !!text(x, 80));
  if (key === "setbacksFt") {
    if (!v || typeof v !== "object" || Array.isArray(v)) return false;
    return ["front", "rear", "left", "right"].every(k => {
      const n = (v as Record<string, unknown>)[k];
      return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 10000;
    });
  }
  if (key === "water" || key === "sewer") return v === "available" || v === "unavailable";
  if (["rectangularLot", "legalAccess", "physicalAccess", "septicApproval", "environmentalRestriction"].includes(key))
    return typeof v === "boolean";
  return typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 1e12;
}

// The server supplies the parcel, buyer and revision. Browser identities are never trusted.
export function parseSiteRecord(
  input: unknown, binding: { parcelId: string; buyerId: string; revision: string }, now: string,
): SiteRecord {
  if (!input || typeof input !== "object" || !Number.isFinite(Date.parse(now)) ||
      !binding.parcelId || !binding.buyerId || !binding.revision) throw Error("Invalid site review");
  const v = input as Record<string, unknown>;
  const proposedUse = text(v.proposedUse, 80);
  const apn = v.apn ? text(v.apn, 100) : "";
  const county = v.county ? text(v.county, 100) : "";
  if (!proposedUse || apn === null || county === null || !!apn !== !!county ||
      !Array.isArray(v.rows) || !v.rows.length || v.rows.length > siteKeys.length + checks.length)
    throw Error("Provide proposed use and valid evidence rows");
  const seen = new Set<string>();
  const rows: EvidenceRow[] = v.rows.map((r: any) => {
    if (!r || typeof r.key !== "string" || seen.has(r.key) || r.reviewed !== true)
      throw Error("Review each unique evidence row");
    seen.add(r.key);
    const sourceUrl = safeUrl(r.sourceUrl), note = text(r.note, 1000);
    if (!sourceUrl || !note || !checkedDate(r.checkedOn, now))
      throw Error("Use a valid HTTPS source, checked date and review note");
    if (r.key.startsWith("site:")) {
      const key = r.key.slice(5) as SiteKey;
      if (!siteKeys.includes(key) || !siteValue(key, r.value)) throw Error("Invalid site value: " + key);
      return { key: r.key, value: r.value, sourceUrl, note, checkedOn: r.checkedOn, reviewed: true };
    }
    if (r.key.startsWith("check:")) {
      const key = r.key.slice(6) as Check;
      if (!checks.includes(key) || !["reported", "preliminary", "verified"].includes(r.status) ||
          !["pass", "concern", "fail"].includes(r.outcome))
        throw Error("Invalid qualification finding: " + key);
      return { key: r.key, sourceUrl, note, checkedOn: r.checkedOn, reviewed: true,
        status: r.status, outcome: r.outcome };
    }
    throw Error("Unknown evidence field");
  });
  if (rows.some(r => r.key === "check:parcelIdentity" && r.status === "verified" && r.outcome === "pass") &&
      (!apn || !county)) throw Error("Verified parcel identity needs the documented APN and county");
  return { version: 1, ...binding, proposedUse, apn, county, rows };
}

export function applySiteRecord(
  base: QualificationInput, record: SiteRecord | null | undefined,
  binding: { parcelId: string; buyerId: string; revision: string }, asOf: string,
): { qualification: QualificationInput; site: SiteInput | null } {
  if (!record || record.version !== 1 || record.parcelId !== base.parcelId ||
      record.parcelId !== binding.parcelId || record.buyerId !== binding.buyerId ||
      record.revision !== binding.revision) return { qualification: base, site: null };
  let clean: SiteRecord;
  try { clean = parseSiteRecord(record, binding, asOf); }
  catch { return { qualification: base, site: null }; }
  const qualification = { ...base, parcel: { ...base.parcel }, findings: { ...base.findings } };
  const site: SiteInput = { parcelId: base.parcelId, asOf, proposedUse: clean.proposedUse };
  for (const r of clean.rows) {
    const retrievedAt = r.checkedOn + "T00:00:00.000Z";
    // Old evidence remains in the audit history but cannot clear the current review.
    const volatile = ["check:ownership", "check:sellerAuthority", "check:title",
      "check:buyerDemand", "check:assignmentPermission", "check:jurisdictionReview"].includes(r.key);
    if (Date.parse(asOf) - Date.parse(retrievedAt) > (volatile ? 30 : 365) * 86400000) continue;
    if (r.key.startsWith("site:")) {
      const key = r.key.slice(5) as SiteKey;
      const e: Evidence<unknown> = { value: r.value, sourceUrl: r.sourceUrl, retrievedAt, parcelId: base.parcelId };
      Object.assign(site, { [key]: e });
    } else {
      const key = r.key.slice(6) as Check;
      const finding: Finding = { status: r.status!, outcome: r.outcome!, sourceUrl: r.sourceUrl,
        retrievedAt, note: r.note };
      qualification.findings[key] = finding;
    }
  }
  const id = qualification.findings.parcelIdentity;
  if (id?.status === "verified" && id.outcome === "pass" && clean.apn && clean.county) {
    qualification.parcel.apn = clean.apn;
    qualification.parcel.county = clean.county;
  }
  const access = site.legalAccess;
  const accessFinding = qualification.findings.legalAccess;
  if (access?.value === false && accessFinding && "outcome" in accessFinding && accessFinding.outcome === "pass")
    qualification.findings.legalAccess = { status: "conflicting" };
  return { qualification, site };
}
