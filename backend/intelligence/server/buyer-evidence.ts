// Pure, opt-in qualification policy; no persistence or network side effects.
export const stages = ["discovered","research_qualified","contact_verified","criteria_confirmed","actively_buying","parcel_interest","written_offer","transaction_completed"] as const;
export type Stage = typeof stages[number];
export type BuyerEvidence = { kind: Stage; source: string; retrievedAt: string; parcelId?: string; };
export function qualification(evidence: readonly BuyerEvidence[], parcelId?: string, now = Date.now()): Stage | null {
  const valid = evidence.filter(e => {
    if (!stages.includes(e.kind) || typeof e.source !== "string" || !e.source.trim() || e.source.length > 1000) return false;
    const time = Date.parse(e.retrievedAt);
    if (!Number.isFinite(time) || time > now) return false;
    if (e.kind === "actively_buying" && now - time > 90 * 86400000) return false;
    if (stages.indexOf(e.kind) >= 5 && (!parcelId || e.parcelId !== parcelId)) return false;
    return true;
  });
  let result: Stage | null = null;
  for (const stage of stages) {
    if (!valid.some(e => e.kind === stage)) break;
    result = stage;
  }
  return result;
}
