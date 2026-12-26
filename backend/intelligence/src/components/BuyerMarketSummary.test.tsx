// @vitest-environment node
import { expect, it } from "vitest";
import { summarizeBuyerMarkets } from "./BuyerMarketSummary";
type Row = Parameters<typeof summarizeBuyerMarkets>[0][number];
const row = (buyer: string, status: string, zip: string, budget: string) =>
  ({ buyer, status, rules: { state: "FL", zip, budget } } as unknown as Row);
it("counts distinct current buyers by ZIP and never treats missing ceilings as zero", () => {
  expect(summarizeBuyerMarkets([
    row("a", "Current", "33935", "20000"), row("a", "Current", "33935", "25000"),
    row("b", "Current", "33935", ""), row("c", "Reconfirm", "33935", "50000"),
    row("d", "Current", "", "10000"),
  ])).toEqual([{ state: "FL", zip: "33935", buyers: 2, low: 20000, high: 25000 }]);
});
