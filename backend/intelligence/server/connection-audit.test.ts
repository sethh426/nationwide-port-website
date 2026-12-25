import { describe, expect, it, vi } from "vitest";
vi.mock("./release-health.js", () => ({ storageCheck: async () => ({ writable: true }) }));
vi.mock("./lookup.js", () => ({ provider: async () => ({
  auth: "Authenticated", limitCents: 450, reservedCents: 0, availableStarts: 90, hold: null,
}) }));
vi.mock("./apify.js", () => ({ probe: async () => "Authenticated", enabled: () => [] }));
vi.mock("./pipeline.js", () => ({ pipeline: async () => ({
  buyers: [{ name: "Private fixture" }], confirmations: [
    { status: "Current", rules: { budget: 20000, town: "Fixture" } },
  ], sellerCount: 2, counts: { Matched: 1 },
}) }));
vi.mock("./dispatch.js", () => ({ deliveryConfig: () => { throw Error("Not configured"); } }));
import { connectionAudit } from "./connection-audit.js";

describe("connection audit", () => {
  it("returns aggregate status without buyer identities or documents", async () => {
    const result = await connectionAudit();
    expect(result.buyers).toMatchObject({ activeBuyerRecords: 1, criteriaRows: 1, matches: 1 });
    expect(result.huggingface).toMatchObject({ status: "ready", model: "Qwen2.5-0.5B-Instruct" });
    expect(result.apify).toMatchObject({ auth: "Authenticated" });
    expect(JSON.stringify(result)).not.toContain("Private fixture");
    expect(result.docusign).toMatchObject({ templates: { FL: { status: "not_configured" } } });
  });
});
