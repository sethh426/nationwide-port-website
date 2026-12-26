// @vitest-environment node
import { describe, expect, it } from "vitest";
import { maximumSeller, partnerAmount, portNet, validShare } from "./partner-share.js";
describe("PORT partner allocations", () => {
  const half = { bps: 5000, basis: "gross_fee" as const };
  it("accounts for a gross split before PORT costs", () => {
    expect(portNet(6000000, 5000000, 100000, half)).toBe(400000);
    expect(maximumSeller(6000000, 100000, 400000, 0, half)).toBe(5000000);
    expect(portNet(6000000, 5000001, 100000, half)).toBeLessThan(400000);
  });
  it("supports costs before the split and rounds conservatively", () => {
    const net = { bps: 5000, basis: "after_costs" as const };
    expect(partnerAmount(1000001, 100000, net)).toBe(450001);
    expect(portNet(6000000, 5000000, 100000, net)).toBe(450000);
    expect(maximumSeller(6000000, 100000, 450000, 0, net)).toBe(5000000);
  });
  it("rejects missing terms and impossible economics", () => {
    expect(validShare(undefined)).toBe(false);
    expect(validShare({ ...half, bps: 10000 })).toBe(false);
    expect(maximumSeller(100, 100, 1, 0, half)).toBeNull();
  });
});
