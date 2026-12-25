import {
  anchorFor,
  assessRows,
  nextResearch,
  originDomain,
  resolveIdentity,
  sourceOrigin,
  related,
  type Blocked,
  type Observation,
  type Verdict,
} from "./owner-identity.js";
import { enabled, type Source } from "./apify.js";
import { recent, reference, today } from "./evidence-policy.js";
import type { Facts } from "./matching.js";
import { Hold } from "./lookup.js";

type Case = { facts: Facts; name: string; history: any[] };

export function researchView(
  s: Case,
  subject: string | null,
  blocked: Blocked,
) {
  const anchor = anchorFor(s.facts, s.name, subject);
  if (!anchor) return null;
  const evidence: Observation[] = [];
  const verdicts: Verdict[] = [];
  const used = new Set<Source>();
  let attempts = 0,
    pending = false;
  for (const e of s.history) {
    if (e.action === "apify_lookup") {
      if (new Date(e.at).getTime() > Date.now() - 30 * 86400000) {
        attempts++;
        used.add(e.source);
        if (
          !e.clean ||
          e.status !== "SUCCEEDED" ||
          e.anchor?.key !== anchor.key
        )
          pending = true;
      }
      if (
        e.anchor?.key === anchor.key &&
        e.clean &&
        e.status === "SUCCEEDED" &&
        e.finding
      )
        evidence.push({
          source: e.source,
          on: e.on,
          finding: e.finding,
          origin:
            e.origin && sourceOrigin(e.source) === e.origin ? e.origin : null,
        });
    }
    if (e.action === "identity_review" && e.outcome === "wrong") {
      verdicts.push(e);
      continue;
    }
    if (e.key !== anchor.key) continue;
    if (e.action === "identity_record") evidence.push(e.record);
    if (e.action === "identity_review") verdicts.push(e);
  }
  const resolution = resolveIdentity(evidence, verdicts, blocked);
  let hold = pending
    ? "Review pending, failed or differently bound searches first."
    : nextResearch(resolution, attempts);
  const origins = resolution.records.map((r) => r.origin);
  const hasContact = !!(
    resolution.phone.candidates.length || resolution.email.candidates.length
  );
  // Once we have a usable channel, spend again only if an independent
  // comparison is possible. Zero-cost manual evidence remains available.
  const canCorroborate = resolution.records.some(
    (r) => r.grade === "Exact" && r.origin,
  );
  if (!hold && hasContact && !canCorroborate)
    hold =
      "Original source unknown. Compare free records before another paid search.";
  const sources = hold
    ? []
    : enabled().filter((source) => {
        const domain = sourceOrigin(source);
        return (
          !used.has(source) &&
          (!hasContact || !!domain) &&
          (!domain || !origins.some((o) => o && related(o, domain)))
        );
      });
  if (!hold && hasContact && !sources.length)
    hold =
      "No separate, reviewed source available. Compare an existing record.";
  return { anchor, resolution, attempts, hold, sources };
}

export type Research = NonNullable<ReturnType<typeof researchView>>;
export function manualRecord(
  view: Research,
  v: Record<string, unknown>,
  blocked: Blocked,
) {
  const origin = originDomain(v.origin);
  if (
    typeof v.name !== "string" ||
    typeof v.address !== "string" ||
    (v.phone != null && typeof v.phone !== "string") ||
    (v.email != null && typeof v.email !== "string") ||
    !origin ||
    !reference(v.reference) ||
    !recent(v.on, 30) ||
    v.authorized !== true
  )
    throw new Hold(
      "Record a current, permitted source and its original data domain",
    );
  if (
    view.resolution.records.some((r) => r.origin && related(r.origin, origin))
  )
    throw new Hold("This original source is already recorded");
  const finding = assessRows(view.anchor, [
    {
      fullName: v.name,
      currentAddress: v.address,
      phone: v.phone,
      email: v.email,
    },
  ]);
  if (finding.grade !== "Exact") throw new Hold(finding.reason);
  if (
    (!finding.phones.length && !finding.emails.length) ||
    (v.phone && !finding.phones.length) ||
    (v.email && !finding.emails.length)
  )
    throw new Hold("Use only complete, unmasked contact details");
  if (
    finding.phones.some((p) => blocked.dnc.has(p)) ||
    finding.emails.some((e) => blocked.addresses.has(e))
  )
    throw new Hold("Suppressed contact");
  return {
    key: view.anchor.key,
    reference: v.reference,
    record: { on: v.on, source: origin, origin, finding },
  };
}

export function reviewRecord(view: Research, v: Record<string, unknown>) {
  if (
    (v.field !== "phone" && v.field !== "email") ||
    (v.outcome !== "confirmed" && v.outcome !== "wrong") ||
    !reference(v.reference) ||
    !recent(v.on, 30) ||
    v.authorized !== true
  )
    throw new Hold("Document a direct confirmation or wrong-party report");
  const candidate = view.resolution[v.field].candidates.find(
    (c) => c.value === v.value,
  );
  if (!candidate) throw new Hold("Candidate expired, changed or suppressed");
  if (candidate.grade === "Confirmed" && v.outcome === "confirmed")
    throw new Hold("Already confirmed");
  return {
    key: view.anchor.key,
    field: v.field as Verdict["field"],
    value: candidate.value,
    outcome: v.outcome as Verdict["outcome"],
    on: v.on,
    reference: v.reference,
    reviewed: today(),
    grade: candidate.grade,
    sources: candidate.sources,
  };
}
