import { it, expect } from "vitest";
import { releaseSummary } from "./ReleaseCheck";
const sha = "a".repeat(40);
const data = {
  commit: sha,
  access: { writable: true, parcels: true, inquiries: true, activity: true },
  discovery: true,
  paidFlag: false,
  deliveryFlag: false,
  checkedAt: new Date().toISOString(),
};
it("requires matching running API, admin build, access and paused spending for a pilot", () => {
  const status = releaseSummary(data, sha).label;
  expect(status).toBe("Ready for a no-spend pilot");
  for (const patch of [
    { commit: null },
    { commit: "b".repeat(40) },
    { discovery: false },
    { paidFlag: true },
    { deliveryFlag: true },
    ...Object.keys(data.access).map((key) => ({
      access: { ...data.access, [key]: false },
    })),
  ])
    expect(releaseSummary({ ...data, ...patch }, sha).label).not.toBe(status);
  expect(releaseSummary({ ...data, commit: null }, null).same).toBe(false);
});
