import { pool } from "../db/index.js";
import { decryptRecord } from "./encryption.js";
import { reconciled } from "./deal-engine.js";
import { scorecard } from "./scorecard.js";
import { normalize } from "./evidence-policy.js";

export async function revenueSummary() {
  const c = await pool.connect();
  try {
    await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const rows = (
      await c.query(
        "SELECT id,payload,role,management_payload,lead_status,follow_up_date::text AS follow_up_date FROM port_inquiries LIMIT 5001",
      )
    ).rows;
    const logs = (
      await c.query(
        "SELECT id,inquiry_id,action,payload,created_at FROM port_lead_activity WHERE action IN ('flow_review','outreach_recorded','flow_facts','buyer_decision','transaction_updated','deal_updated','apify_lookup','identity_review','sourcing_cost') ORDER BY created_at,id LIMIT 20001",
      )
    ).rows;
    if (rows.length > 5000 || logs.length > 20000)
      throw Error("Review capacity exceeded");
    await c.query("COMMIT");
    let receivedCents = 0,
      closedCount = 0,
      openCount = 0,
      unknownNetCount = 0,
      potentialNetCents = 0,
      unverified = 0,
      realizedCents = 0;
    const deadlines: {
      id: string;
      property: string;
      date: string;
      kind: string;
    }[] = [];
    const receipts: {
      sellerId: string;
      buyerId: string;
      property: string;
      receivedCents: number;
      closingDate: string;
      titleCompany: string;
    }[] = [];
    const sources = new Map<string, "inbound" | "research">(),
      seen = new Set<string>(),
      credited = new Set<string>(),
      settled = new Set<string>(),
      forecast = new Map<string, number>();
    for (const r of rows) {
      const m = r.management_payload
        ? (decryptRecord(r.management_payload, "management:" + r.id) as any)
        : {};
      const p = decryptRecord(r.payload, "inquiry:" + r.id) as any;
      if (r.role === "landowner")
        sources.set(r.id, p.origin ? "research" : "inbound");
      const property = String(p.property ?? "Unknown property");
      const active =
        !["archived", "disqualified", "converted"].includes(r.lead_status) &&
        !m.contact?.doNotContact &&
        !p.buyer?.doNotContact;
      if (r.follow_up_date && active)
        deadlines.push({
          id: r.id,
          property,
          date: r.follow_up_date,
          kind: "Lead follow-up",
        });
      for (const d of Array.isArray(m.deals) ? m.deals : []) {
        if (d.stage === "closed") {
          if (
            !reconciled(d) ||
            credited.has(normalize(d.disbursementRef)) ||
            settled.has(d.subject)
          ) {
            unverified++;
            continue;
          }
          credited.add(normalize(d.disbursementRef));
          settled.add(d.subject);
          receivedCents += d.receivedCents;
          realizedCents += d.statementFee - d.actualCosts;
          closedCount++;
          receipts.push({
            sellerId: r.id,
            buyerId: d.buyerId,
            property,
            receivedCents: d.receivedCents,
            closingDate: d.closingDate,
            titleCompany: d.titleCompany,
          });
        } else if (d.stage !== "cancelled") {
          if (
            d.diligenceDue &&
            ["under_contract", "title_review"].includes(d.stage)
          )
            deadlines.push({
              id: r.id,
              property,
              date: d.diligenceDue,
              kind: "Diligence deadline",
            });
          if (d.closingDate)
            deadlines.push({
              id: r.id,
              property,
              date: d.closingDate,
              kind: "Closing",
            });
          if (!active) continue;
          openCount++;
          if (!d.subject || !Number.isSafeInteger(d.potentialNet))
            unknownNetCount++;
          else
            forecast.set(
              d.subject,
              Math.max(forecast.get(d.subject) ?? -Infinity, d.potentialNet),
            );
        }
      }
    }
    for (const [key, n] of forecast)
      if (!settled.has(key) && !seen.has(key)) {
        seen.add(key);
        potentialNetCents += n;
      }
    const metrics = scorecard(
      logs
        .filter((x) => sources.has(x.inquiry_id))
        .map((x) => ({
          seller: x.inquiry_id,
          time: x.created_at.getTime(),
          action: x.action,
          data: decryptRecord(x.payload, "activity:" + x.id),
          source: sources.get(x.inquiry_id)!,
        })),
    );
    return {
      metrics,
      receivedCents,
      realizedCents,
      unverified,
      closedCount,
      openCount,
      unknownNetCount,
      potentialNetCents,
      deadlines: deadlines.sort((a, b) => a.date.localeCompare(b.date)),
      receipts: receipts.sort((a, b) =>
        b.closingDate.localeCompare(a.closingDate),
      ),
    };
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
