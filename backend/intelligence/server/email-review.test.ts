// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
vi.mock("../db/index.js", () => ({ pool: {} }));
import { canDraft, emailKey, suppressedAddresses, validateEmailDraft } from "./email-review.js";

const id = "12345678-1234-1234-1234-123456789abc";
const buyer = { id, role: "builder", status: "new", p: { email: "Buyer@Example.com" }, m: {} };
describe("email review", () => {
  it("validates drafts and rejects header injection and placeholder evidence", () => {
    const draft = { id, subject: "Land inquiry", body: "Hello", evidence: "Inbound inquiry reference 123" };
    expect(validateEmailDraft(draft)).toEqual(draft);
    expect(() => validateEmailDraft({ ...draft, subject: "Hello\r\nBcc: other@example.com" })).toThrow();
    expect(() => validateEmailDraft({ ...draft, evidence: "unknown" })).toThrow();
    expect(() => validateEmailDraft({ ...draft, body: "x".repeat(5001) })).toThrow();
    expect(emailKey("not-an-email")).toBe("");
  });
  it("keeps bounced addresses blocked after later events and across duplicate records", () => {
    const duplicate = { ...buyer, id: "other" };
    const blocked = suppressedAddresses([buyer, duplicate], [
      { inquiryId: id, data: { channel: "email", outcome: "bounced", recipient: "buyer@example.com" } },
      { inquiryId: id, data: { channel: "phone", outcome: "connected" } },
    ]);
    expect(canDraft(duplicate, blocked)).toBe(false);
    expect(canDraft({ ...buyer, p: { email: "different@example.com" } }, blocked)).toBe(true);
  });
  it("holds legacy bounces and opt-outs and requires verified seller contact", () => {
    const blocked = suppressedAddresses([buyer], [{ inquiryId: id, data: { outcome: "opted_out" } }]);
    expect(canDraft(buyer, blocked)).toBe(false);
    expect(canDraft({ ...buyer, role: "landowner", m: { contact: { email: "seller@example.com" } } }, new Set())).toBe(false);
    expect(canDraft({ ...buyer, status: "archived" }, new Set())).toBe(false);
    expect(canDraft(buyer, new Set())).toBe(true);
  });
});
