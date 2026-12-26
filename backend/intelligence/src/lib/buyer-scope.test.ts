import { beforeEach, expect, it } from "vitest";
import { clearBuyerScope, readBuyerScope, readSearchProgress, saveBuyerScope, saveSearchProgress } from "./buyer-scope";
const buyer = "11111111-1111-1111-1111-111111111111";
const market = { buyer, index: 2, revision: "revision-a" };
beforeEach(() => sessionStorage.clear());
it("restores only valid buyer identifiers and clears them on sign out", () => {
  saveBuyerScope({ all: false, ids: [buyer], market });
  expect(readBuyerScope()).toEqual({ all: false, ids: [buyer], market });
  saveSearchProgress(market, { start: 12, end: 50 }, "18003");
  expect(readSearchProgress(market)).toEqual({ cursor: { start: 12, end: 50 }, county: "18003" });
  expect(readSearchProgress({ ...market, revision: "changed" })).toBeNull();
  clearBuyerScope();
  expect(readBuyerScope()).toEqual({ all: true, ids: [] });
  expect(readSearchProgress(market)).toBeNull();
});
it("ignores malformed saved scope and progress", () => {
  saveBuyerScope({ all: false, ids: ["invalid"], market });
  expect(readBuyerScope().all).toBe(true);
  saveSearchProgress(market, { start: -1, end: 2 });
  expect(readSearchProgress(market)).toBeNull();
});
