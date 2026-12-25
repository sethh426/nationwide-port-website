import { normalize, ownerChecked, recent } from "./evidence-policy.js";

// An operator records the documents they reviewed for the exact saved parcel.
// The attestation does not establish legal title or permission to contact.
export function indianaOwnerReview(input: any) {
  if (!input || input.confirmed !== true || !recent(input.on, 30)) return null;
  const name = (v: unknown) => typeof v === "string" && v.trim().length >= 3 && v.trim().length <= 150 ? v.trim() : "";
  const url = (v: unknown) => {
    if (typeof v !== "string" || v.length > 1000) return "";
    try { const u = new URL(v); return u.protocol === "https:" && !u.username && !u.password ? u.href : ""; }
    catch { return ""; }
  };
  const record = name(input.record), crossRecord = name(input.crossRecord);
  const source = url(input.source), crossSource = url(input.crossSource);
  if (!record || normalize(record) !== normalize(crossRecord) || !source || !crossSource ||
      new URL(source).hostname.replace(/^www\./, "") === new URL(crossSource).hostname.replace(/^www\./, "")) return null;
  const proof = { ownerRecord: record, ownerCrossRecord: crossRecord, ownerSource: source,
    ownerCrossSource: crossSource, ownerOn: input.on };
  return ownerChecked(proof, record) ? proof : null;
}
