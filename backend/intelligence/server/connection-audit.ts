import { readFileSync } from "node:fs";
import { storageCheck } from "./release-health.js";
import { probe, enabled } from "./apify.js";
import { provider } from "./lookup.js";
import { pipeline } from "./pipeline.js";
import { deliveryConfig } from "./dispatch.js";

function bootCommit() {
  try {
    const commit = readFileSync(new URL("../../COMMIT", import.meta.url), "ascii").trim();
    return /^[a-f0-9]{40}$/.test(commit) ? commit : null;
  } catch { return null; }
}
async function check(fn: () => Promise<unknown>) {
  try { return await fn(); } catch { return { status: "unverified" }; }
}
export async function connectionAudit() {
  const result: Record<string, unknown> = { commit: bootCommit(), checkedAt: new Date().toISOString() };
  result.database = await check(async () => ({ status: "connected", access: await storageCheck() }));
  result.apify = await check(async () => {
    let auth: string, ledger = null;
    try {
      const p = await provider();
      auth = p.auth;
      ledger = { limitCents: p.limitCents, reservedCents: p.reservedCents,
        availableStarts: p.availableStarts, hold: p.hold };
    } catch { auth = await probe(); }
    return { auth, approvedSources: enabled(),
      billingReviewed: process.env.PORT_APIFY_BILLING_REVIEWED === "true", ledger };
  });
  result.huggingface = await check(async () => {
    const { countBuyerTokens, TOKENIZER_REVISION } = await import("./buyer-tokenizer.js");
    const count = countBuyerTokens("PORT buyer criteria");
    return { status: count > 0 ? "ready" : "unverified", model: "Qwen2.5-0.5B-Instruct", revision: TOKENIZER_REVISION };
  });
  result.buyers = await check(async () => {
    const b = await pipeline({ action: "board", ids: [], all: true, filter: "Matched" });
    const statuses: Record<string, number> = {};
    for (const c of b.confirmations) statuses[c.status] = (statuses[c.status] || 0) + 1;
    const currentWithBudgetAndArea = b.confirmations.filter((c: any) =>
      c.status === "Current" && Number(c.rules.budget) > 0 && !!(c.rules.town || c.rules.zip)).length;
    return { activeBuyerRecords: b.buyers.length, criteriaRows: b.confirmations.length,
      criteriaByStatus: statuses, currentWithBudgetAndArea, sellerRecords: b.sellerCount,
      comparisonComplete: !b.warning, matches: b.warning ? null : b.counts.Matched };
  });
  result.docusign = await check(async () => {
    const states = new Set(["FL", "IN", "MA", ...Object.keys(process.env)
      .filter(k => /^PORT_DS_TEMPLATE_[A-Z]{2}$/.test(k)).map(k => k.slice(-2))]);
    const templates: Record<string, unknown> = {};
    await Promise.all([...states].map(async state => {
      let cfg;
      try { cfg = deliveryConfig(state); } catch {
        templates[state] = { status: "not_configured" }; return;
      }
      try {
        const r = await fetch("https://" + cfg.host + "/restapi/v2.1/accounts/" +
          cfg.account + "/templates/" + cfg.template + "/recipients?include_tabs=true", {
          headers: { Authorization: "Bearer " + process.env.PORT_DS_TOKEN },
          redirect: "error", signal: AbortSignal.timeout(4000),
        });
        if (!r.ok) { templates[state] = { status: "read_failed", http: r.status }; return; }
        const body = await r.json();
        const seller = (Array.isArray(body.signers) ? body.signers : []).find((s: any) => s.roleName === "Seller");
        const labels = new Set((seller?.tabs?.textTabs || []).map((t: any) => t.tabLabel));
        const required = ["state","name","email","parcel","property","price","title","closing","deposit","inspection","assignment"];
        templates[state] = { status: "readable", sellerRole: !!seller,
          signatureTab: !!seller?.tabs?.signHereTabs?.length,
          requiredTextTabsPresent: required.every(k => labels.has(k)),
          environment: cfg.host.startsWith("demo.") ? "demo" : "production" };
      } catch { templates[state] = { status: "unverified" }; }
    }));
    return { deliveryEnabled: process.env.PORT_DS_SEND === "enabled", templates };
  });
  return result;
}
