import { identity, policyVersion } from "./strategy.js";
import { reconciled } from "./deal-engine.js";
import { reference } from "./evidence-policy.js";

export function rate(numerator: number, denominator: number) {
  if (!denominator)
    return { numerator, denominator, p: null, low: null, high: null };
  const p = numerator / denominator,
    z = 1.96,
    k = (z * z) / denominator;
  const center = (p + k / 2) / (1 + k),
    width = (z * Math.sqrt((p * (1 - p) + k / 4) / denominator)) / (1 + k);
  return {
    numerator,
    denominator,
    p,
    low: Math.max(0, center - width),
    high: Math.min(1, center + width),
  };
}
type Row = {
  seller: string;
  time: number;
  action: string;
  data: any;
  source: "inbound" | "research";
};
// Read the activity ledger, including losses and suppressed records. Never report contact details.
export function scorecard(rows: Row[], now = Date.now()) {
  const outreach = new Map<
      string,
      { first: number; reply?: number; source: string }
    >(),
    decisions = new Map<string, string>();
  const requests = new Map<string, { at: number; confirmed: boolean }>();
  const firstAsk = new Map<string, number>(),
    discounts: number[] = [];
  const qualified = new Set<string>(),
    signed = new Set<string>(),
    submitted = new Map<string, string>(),
    closed = new Set<string>();
  let charges = 0,
    unknownRuns = 0,
    starts = 0,
    realized = 0,
    expenses = 0;
  const offered = new Set<string>();
  const paidCases = new Set<string>();
  const reviews = new Map<
    string,
    { seller: string; outcome: string; grade: string }
  >();
  for (const { seller, time, action, data: d, source } of [...rows].sort(
    (a, b) => a.time - b.time,
  )) {
    if (!Number.isFinite(time) || time > now) continue;
    if (action === "outreach_recorded") {
      const r = outreach.get(seller);
      if (
        !r &&
        ["attempted", "sent", "no_answer", "connected"].includes(d.outcome)
      )
        outreach.set(seller, {
          first: time,
          source,
          ...(d.outcome === "connected" ? { reply: time } : {}),
        });
      else if (r && !r.reply && ["replied", "connected"].includes(d.outcome))
        r.reply = time;
    }
    if (action === "flow_facts" && d.facts?.intent) {
      const f = d.facts,
        subject = identity(f);
      if (!subject) continue;
      const pending = requests.get(subject);
      if (
        pending &&
        time > pending.at &&
        time - pending.at <= 30 * 86400000 &&
        ["ready", "open"].includes(f.intent.position) &&
        reference(f.intent.source)
      )
        pending.confirmed = true;
      if (
        ["ready", "open", "declined"].includes(f.intent.position) &&
        reference(f.intent.source)
      ) {
        decisions.set(subject, f.intent.position);
        if (
          f.intent.position !== "declined" &&
          Number.isSafeInteger(f.ask) &&
          f.ask > 0 &&
          f.intent.ask === f.ask &&
          !firstAsk.has(subject)
        )
          firstAsk.set(subject, f.ask);
      }
    }
    if (action === "flow_review" && d.policy === policyVersion && d.subject) {
      if (d.signal === "request" && !qualified.has(d.subject))
        requests.set(d.subject, { at: time, confirmed: false });
      qualified.add(d.subject);
    }
    if (action === "buyer_decision" && d.subject) {
      const key = JSON.stringify([d.subject, d.buyer]);
      if (d.outcome === "presented" || submitted.has(key))
        submitted.set(key, d.outcome);
    }
    if (
      action === "deal_updated" &&
      d.stage === "contract_review" &&
      d.policy === policyVersion &&
      d.subject
    )
      offered.add(d.subject);
    if (
      action === "transaction_updated" &&
      d.subject &&
      d.policy === policyVersion
    ) {
      if (
        d.stage === "under_contract" &&
        d.signedContract &&
        d.assignmentProof &&
        !signed.has(d.subject)
      ) {
        signed.add(d.subject);
        const ask = firstAsk.get(d.subject);
        if (ask && Number.isSafeInteger(d.sellerPrice))
          discounts.push((ask - d.sellerPrice) / ask);
      }
      if (reconciled(d) && !closed.has(d.subject)) {
        closed.add(d.subject);
        realized += d.statementFee - d.actualCosts;
      }
    }
    if (
      action === "identity_review" &&
      d.key &&
      d.value &&
      ["phone", "email"].includes(d.field) &&
      reference(d.reference) &&
      ["confirmed", "wrong"].includes(d.outcome)
    ) {
      const id = JSON.stringify([seller, d.key, d.field, d.value]);
      const previous = reviews.get(id);
      reviews.set(id, {
        seller,
        outcome: d.outcome,
        grade: previous?.grade ?? d.grade,
      });
    }
    if (action === "apify_lookup") {
      paidCases.add(seller);
      starts++;
      if (!Number.isSafeInteger(d.actualMicros) || d.actualMicros < 0)
        unknownRuns++;
      else charges += d.actualMicros;
    }
    if (
      action === "sourcing_cost" &&
      Number.isSafeInteger(d.cents) &&
      d.cents > 0
    )
      expenses += d.cents;
  }
  // Avoid classifying a yesterday send as a failed two-week attempt.
  const mature = [...outreach.values()].filter(
    (x) => now - x.first >= 14 * 86400000,
  );
  const response = (list: typeof mature) =>
    rate(
      list.filter(
        (x) => x.reply !== undefined && x.reply - x.first <= 14 * 86400000,
      ).length,
      list.length,
    );
  const median = (a: number[]) => {
    const n = a.length;
    a.sort((x, y) => x - y);
    return n ? (a[Math.floor((n - 1) / 2)] + a[Math.floor(n / 2)]) / 2 : null;
  };
  const matureRequests = [...requests.values()].filter(
    (x) => now - x.at >= 30 * 86400000,
  );
  const accepted = [...submitted.values()].filter(
    (v) => v === "accepted",
  ).length;
  const decisionsByChannel = [...reviews.values()];
  const confirmedPaid = new Set(
    decisionsByChannel
      .filter((r) => r.outcome === "confirmed" && paidCases.has(r.seller))
      .map((r) => r.seller),
  );
  const errorRate = (grade?: string) => {
    const group = decisionsByChannel.filter((r) => !grade || r.grade === grade);
    return rate(
      group.filter((r) => r.outcome === "wrong").length,
      group.length,
    );
  };
  return {
    identity: {
      wrong: errorRate(),
      high: errorRate("High"),
      moderate: errorRate("Moderate"),
      confirmedPaid: confirmedPaid.size,
      costMicros:
        unknownRuns || !confirmedPaid.size
          ? null
          : charges / confirmedPaid.size,
    },
    confirmedRequests: rate(
      matureRequests.filter((x) => x.confirmed).length,
      matureRequests.length,
    ),
    response: response(mature),
    pending: outreach.size - mature.length,
    inbound: response(mature.filter((r) => r.source === "inbound")),
    research: response(mature.filter((r) => r.source === "research")),
    willingness: rate(
      [...decisions.values()].filter((x) => x !== "declined").length,
      decisions.size,
    ),
    acceptance: rate(accepted, submitted.size),
    buyerPending: [...submitted.values()].filter((x) => x === "presented")
      .length,
    contract: rate(
      [...offered].filter((x) => signed.has(x)).length,
      offered.size,
    ),
    close: rate([...signed].filter((x) => closed.has(x)).length, signed.size),
    discount: median(discounts),
    negotiations: discounts.length,
    qualified: qualified.size,
    starts,
    unknownRuns,
    chargesMicros: charges,
    otherSourcingCents: expenses,
    costPerQualified:
      unknownRuns || !qualified.size
        ? null
        : (charges / 1e4 + expenses) / qualified.size,
    realized: closed.size ? realized : null,
    closed: closed.size,
  };
}
