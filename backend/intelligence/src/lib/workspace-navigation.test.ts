// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { clearPosition, readPosition, savePosition, validPair } from "./workspace-navigation";
afterEach(() => sessionStorage.clear());
it("restores only valid navigation identifiers", () => {
  const pair = { seller: "11111111-1111-1111-1111-111111111111", buyer: "22222222-2222-2222-2222-222222222222", index: 2 };
  savePosition({ view: "flow", pair });
  expect(readPosition()).toEqual({ view: "flow", pair });
  expect(validPair({ ...pair, index: -1 })).toBe(false);
  clearPosition();
  expect(readPosition()).toEqual({ view: "overview", pair: null });
});
it("ignores malformed saved state", () => {
  sessionStorage.setItem("port-workspace-position-v1", "{broken");
  expect(readPosition().view).toBe("overview");
});
