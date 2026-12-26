export type ShareBasis = "gross_fee" | "after_costs";
export type PartnerShare = { bps: number; basis: ShareBasis };

export function validShare(s: PartnerShare | null | undefined): s is PartnerShare {
  return !!s && Number.isSafeInteger(s.bps) && s.bps >= 0 && s.bps < 10000 &&
    (s.basis === "gross_fee" || s.basis === "after_costs");
}

// Round the partner's share up to a cent to keep PORT's screen conservative.
export function partnerAmount(gross: number, costs: number, share: PartnerShare) {
  if (!validShare(share) || !Number.isSafeInteger(gross) || !Number.isSafeInteger(costs) || costs < 0)
    throw Error("Invalid partner allocation");
  const basis = Math.max(0, gross - (share.basis === "after_costs" ? costs : 0));
  return Math.ceil(basis * share.bps / 10000);
}
export function portNet(buyer: number, seller: number, costs: number, share: PartnerShare) {
  const gross = buyer - seller;
  return gross - costs - partnerAmount(gross, costs, share);
}
export function maximumSeller(buyer: number, costs: number, target: number, reserve: number, share: PartnerShare) {
  if (![buyer, costs, target, reserve].every(n => Number.isSafeInteger(n) && n >= 0) || !validShare(share))
    throw Error("Invalid partner screen");
  if (portNet(buyer, 0, costs, share) < target + reserve) return null;
  let low = 0, high = buyer;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (portNet(buyer, mid, costs, share) >= target + reserve) low = mid;
    else high = mid - 1;
  }
  return low;
}
