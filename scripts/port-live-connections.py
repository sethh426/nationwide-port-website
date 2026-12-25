#!/usr/bin/env python3
"""Read-only probe of the running PORT service. Never print credentials or records."""
import json
import os
import pwd
import subprocess
import sys

NODE = r'''
import { pool } from "./db/index.ts";
import { storageCheck } from "./server/release-health.ts";
import { probe, enabled } from "./server/apify.ts";
import { provider } from "./server/lookup.ts";
import { pipeline } from "./server/pipeline.ts";
import { deliveryConfig } from "./server/dispatch.ts";
console.log = console.warn = console.error = () => {};
const out = { checkedAt: new Date().toISOString() };
async function check(key, fn) {
  try { out[key] = await fn(); } catch { out[key] = { status: "unverified" }; }
}
await check("service", async () => {
  const r = await fetch("http://127.0.0.1:8788/internal/release/ready", {
    headers: { Authorization: process.env.PORT_INQUIRY_TOKEN || "" },
    redirect: "error", signal: AbortSignal.timeout(4000)
  });
  if (!r.ok) return { status: "unverified", http: r.status };
  const data = await r.json();
  return { status: data.ok === true ? "ready" : "unverified",
    commit: /^[a-f0-9]{40}$/.test(data.commit) ? data.commit : null };
});
await check("database", async () => ({ status: "connected", access: await storageCheck() }));
await check("apify", async () => {
  const auth = await probe();
  let ledger = null;
  try {
    const p = await provider();
    ledger = { limitCents: p.limitCents, reservedCents: p.reservedCents,
      availableStarts: p.availableStarts, hold: p.hold };
  } catch {}
  return { auth, approvedSources: enabled(),
    billingReviewed: process.env.PORT_APIFY_BILLING_REVIEWED === "true", ledger };
});
await check("buyers", async () => {
  const b = await pipeline({ action: "board", ids: [], all: true, filter: "Matched" });
  const statuses = {};
  for (const c of b.confirmations) statuses[c.status] = (statuses[c.status] || 0) + 1;
  const currentWithBudgetAndArea = b.confirmations.filter(c =>
    c.status === "Current" && Number(c.rules.budget) > 0 &&
    !!(c.rules.town || c.rules.zip)).length;
  return { activeBuyerRecords: b.buyers.length, criteriaRows: b.confirmations.length,
    criteriaByStatus: statuses, currentWithBudgetAndArea,
    sellerRecords: b.sellerCount, comparisonComplete: !b.warning,
    matches: b.warning ? null : b.counts.Matched };
});
await check("docusign", async () => {
  const states = new Set(["FL", "IN", "MA", ...Object.keys(process.env)
    .filter(k => /^PORT_DS_TEMPLATE_[A-Z]{2}$/.test(k)).map(k => k.slice(-2))]);
  const templates = {};
  for (const state of states) {
    let cfg;
    try { cfg = deliveryConfig(state); } catch {
      templates[state] = { status: "not_configured" }; continue;
    }
    try {
      const r = await fetch("https://" + cfg.host + "/restapi/v2.1/accounts/" +
        cfg.account + "/templates/" + cfg.template + "/recipients?include_tabs=true", {
          headers: { Authorization: "Bearer " + process.env.PORT_DS_TOKEN },
          redirect: "error", signal: AbortSignal.timeout(4000)
        });
      if (!r.ok) { templates[state] = { status: "read_failed", http: r.status }; continue; }
      const body = await r.json(), signers = Array.isArray(body.signers) ? body.signers : [];
      const seller = signers.find(s => s.roleName === "Seller");
      const labels = new Set((seller?.tabs?.textTabs || []).map(t => t.tabLabel));
      const required = ["state","name","email","parcel","property","price","title","closing","deposit","inspection","assignment"];
      templates[state] = { status: "readable", sellerRole: !!seller,
        signatureTab: !!seller?.tabs?.signHereTabs?.length,
        requiredTextTabsPresent: required.every(k => labels.has(k)),
        environment: cfg.host.startsWith("demo.") ? "demo" : "production" };
    } catch { templates[state] = { status: "unverified" }; }
  }
  return { deliveryEnabled: process.env.PORT_DS_SEND === "enabled", templates };
});
await pool.end();
process.stdout.write(JSON.stringify(out) + "\n");
'''
def main():
    pid = int(subprocess.run(["systemctl", "show", "port-intelligence.service",
        "-p", "MainPID", "--value"], check=True, capture_output=True, text=True).stdout.strip())
    if pid <= 1:
        raise RuntimeError()
    with open(f"/proc/{pid}/environ", "rb") as f:
        env = dict(item.split(b"=", 1) for item in f.read().split(b"\0") if b"=" in item)
    env = {os.fsdecode(k): os.fsdecode(v) for k, v in env.items()}
    executable = os.readlink(f"/proc/{pid}/exe")
    user = pwd.getpwnam("portintelligence")
    def drop_privileges():
        os.setgroups([])
        os.setgid(user.pw_gid)
        os.setuid(user.pw_uid)
    result = subprocess.run([executable, "--import", "tsx", "--input-type=module", "-e", NODE],
        cwd="/opt/port-intelligence", env=env, preexec_fn=drop_privileges,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60, text=True)
    if result.returncode != 0:
        raise RuntimeError()
    data = json.loads(result.stdout)
    print(json.dumps(data, indent=2, sort_keys=True))
if __name__ == "__main__":
    try:
        main()
    except Exception:
        print('{"status":"probe_unavailable","detail":"Live service probe could not complete"}')
        sys.exit(1)
