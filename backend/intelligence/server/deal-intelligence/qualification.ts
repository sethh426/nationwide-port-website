import type { ParcelEvidence } from "../parcel-evidence.js";

export const checks = ["parcelIdentity","acreage","zoningCompatibility","minimumLot","setbacks","legalAccess","utilities","waterSewer","septic","flood","wetlands","terrain","environment","easements","taxes","ownership","sellerAuthority","title","buyerDemand","assignmentPermission","jurisdictionReview"] as const;
export type Check = typeof checks[number];
export type Finding = { status: "unknown" | "conflicting" | "professional_review" } | {
  status: "reported" | "calculated" | "preliminary" | "verified";
  outcome: "pass" | "concern" | "fail";
  sourceUrl: string;
  retrievedAt: string;
  note: string;
};
export interface QualificationInput {
  parcelId: string;
  parcel: ParcelEvidence;
  findings: Partial<Record<Check, Finding>>;
}
export interface BuyerDemandReference {
  buyerId: string;
  parcelId: string;
  evidenceId: string;
  status: "unverified" | "documented";
}
const critical = new Set<Check>(["parcelIdentity","zoningCompatibility","legalAccess","ownership","sellerAuthority","title","buyerDemand","assignmentPermission","jurisdictionReview"]);
function valid(f: Finding | undefined): boolean {
  if (!f || !("sourceUrl" in f)) return false;
  try {
    const u = new URL(f.sourceUrl);
    return u.protocol === "https:" && !u.username && !u.password &&
      Number.isFinite(Date.parse(f.retrievedAt)) && f.note.trim().length > 0;
  } catch { return false; }
}
export function qualify(input: QualificationInput) {
  if (!input.parcelId.trim()) throw new Error("Canonical parcel ID required");
  const missing: Check[] = [], blockers: Check[] = [], concerns: Check[] = [];
  for (const key of checks) {
    const f = input.findings[key];
    if (!valid(f) || !f || !("outcome" in f)) {
      missing.push(key);
      if (critical.has(key)) blockers.push(key);
      continue;
    }
    if (f.outcome !== "pass") {
      concerns.push(key);
      if (critical.has(key)) blockers.push(key);
    } else if (critical.has(key) && f.status !== "verified") blockers.push(key);
  }
  const p = input.parcel;
  const parcelFlags: string[] = [];
  if (!p.apn.trim() || !p.state.trim() || !p.county.trim()) parcelFlags.push("Incomplete parcel identity");
  if (p.legalAccess.status === "reported" && !p.legalAccess.value) parcelFlags.push("Reported lack of legal access");
  if (p.floodHazard.status === "reported" && p.floodHazard.value) parcelFlags.push("Reported flood hazard");
  if (p.wetlands.status === "reported" && p.wetlands.value) parcelFlags.push("Reported wetlands");
  if (p.acreage.status === "reported" && (!Number.isFinite(p.acreage.value) || p.acreage.value <= 0)) parcelFlags.push("Invalid acreage");
  return {
    parcelId: input.parcelId, missing, blockers, concerns, parcelFlags,
    status: blockers.length || parcelFlags.length ? "on_hold" : "due_diligence_required",
    buildabilityVerified: false as const,
    nextAction: blockers.length ? "Resolve critical evidence: " + blockers.join(", ") :
      "Obtain professional due diligence and review all remaining findings",
  };
}
