import { it, expect, afterEach, vi } from "vitest";
import { randomBytes } from "node:crypto";
import {
  validRequest,
  sessionDeadline,
  issueSession,
  reviewAllowed,
} from "./admin-security.js";
import { decryptRecord, encryptRecord } from "./encryption.js";
import { reviewList } from "./list-review.js";
afterEach(() => vi.unstubAllEnvs());
it("requires same-origin fetch metadata and rejects document requests", () => {
  expect(
    validRequest(
      { "sec-fetch-site": "same-origin", "sec-fetch-dest": "empty" },
      "POST",
    ),
  ).toBe(true);
  for (const site of ["cross-site", "same-site", "none"])
    expect(validRequest({ "sec-fetch-site": site }, "GET")).toBe(false);
  expect(validRequest({ "sec-fetch-dest": "document" }, "GET")).toBe(false);
  expect(validRequest({ origin: "https://other.invalid" }, "POST")).toBe(false);
  expect(validRequest({}, "PUT")).toBe(false);
});
it("bounds idle extensions by absolute expiry and throttles repeated reviews", () => {
  const now = 1800000000000;
  const token = issueSession(now);
  expect(token).toHaveLength(43);
  expect(sessionDeadline(token, now).getTime()).toBe(now + 900000);
  expect(sessionDeadline(token, now + 28799000).getTime()).toBe(now + 28800000);
  expect(() => sessionDeadline(token, now + 28800000)).toThrow();
  expect(() => sessionDeadline(token, now - 1000)).toThrow();
  expect(() => sessionDeadline("invalid", now)).toThrow();
  expect(reviewAllowed("same", now)).toBe(true);
  expect(reviewAllowed("same", now + 100)).toBe(false);
  expect(reviewAllowed("same", now + 15000)).toBe(true);
});
it("reads old records after switching active keys and rejects tampering", () => {
  vi.stubEnv("PORT_DATA_KEY", randomBytes(32).toString("hex"));
  const old = encryptRecord("old", "x");
  vi.stubEnv("PORT_ACTIVE_DATA_VERSION", "v2");
  expect(() => encryptRecord("new", "x")).toThrow();
  vi.stubEnv("PORT_DATA_KEY_V2", randomBytes(32).toString("hex"));
  const next = encryptRecord("new", "x");
  expect(decryptRecord(old, "x")).toBe("old");
  expect(decryptRecord(next, "x")).toBe("new");
  for (const value of [
    next + "!",
    next.replace(/^v2/, "v1"),
    next.replace(/^v2/, "v3"),
  ])
    expect(() => decryptRecord(value, "x")).toThrow();
  expect(() => decryptRecord(next, "y")).toThrow();
});
it("suppresses historical numbers after edits and opt-outs across seller records", () => {
  vi.stubEnv("PORT_DATA_KEY", randomBytes(32).toString("hex"));
  const rows = ["a", "b"].map((id) => ({
    id,
    lead_status: "qualified",
    payload: encryptRecord({ name: "Test" }, "inquiry:" + id),
    management_payload: encryptRecord(
      { contact: { phone: id === "a" ? "2025550102" : "2025550101" } },
      "management:" + id,
    ),
  }));
  const event = {
    id: "c",
    inquiry_id: "a",
    action: "contact_updated",
    payload: encryptRecord(
      { contact: { phone: "2025550101", doNotContact: true } },
      "activity:c",
    ),
  };
  expect(reviewList(rows, [event]).held).toBe(2);
  expect(() => reviewList(rows, [{ ...event, id: "d" }])).toThrow();
});
