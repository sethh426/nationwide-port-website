import { validShare, portNet, partnerAmount, type PartnerShare } from "./deal-intelligence/partner-share.js";
import { listingState } from "./parcel-store.js";
import {
  contactChecked,
  recent,
  dateValid,
  normalize,
  reference,
  today,
} from "./evidence-policy.js";
import { offerCurrent, policyVersion } from "./strategy.js";
import type { PoolClient } from "pg";
import { pool } from "../db/index.js";
import { randomUUID } from "node:crypto";
import { encryptRecord, decryptRecord } from "./encryption.js";
export class DealInputError extends Error {}
export function validateDeal(input: unknown) {
  if (!input || typeof input !== "object") throw new DealInputError();
  const v = input as Record<string, unknown>;
  const uuid = (x: unknown) =>
    typeof x === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
  if (
    !uuid(v.sellerId) ||
    !uuid(v.buyerId) ||
    typeof v.evidence !== "string" ||
    v.evidence.length > 2000 ||
    !v.evidence.trim()
  )
    throw new DealInputError();
  const amount = (k: string) => {
    const n = v[k];
    if (n === null) return null;
    if (
      typeof n !== "number" ||
      !Number.isSafeInteger(n) ||
      n < 0 ||
      n > 100000000000
    )
      throw new DealInputError();
    return n;
  };
  return {
    sellerId: String(v.sellerId),
    buyerId: String(v.buyerId),
    sellerPrice: amount("sellerPrice"),
    buyerOffer: amount("buyerOffer"),
    costs: amount("costs"),
    evidence: v.evidence.trim(),
  };
}
export function calculateSpread(d: ReturnType<typeof validateDeal>) {
  return d.sellerPrice === null || d.buyerOffer === null || d.costs === null
    ? null
    : d.buyerOffer - d.sellerPrice - d.costs;
}
type Deal = ReturnType<typeof validateDeal>;
type Approval = {
  policy: string;
  subject: string;
  revision: string;
  index: number;
  reviewId: string;
  decisionId: string;
  titleCompany: string;
  closingDate: string;
  offerRef: string;
  offerOn: string;
  offerExpires: string;
  assignmentRef: string;
  legalRef: string;
  funds: number;
  upfront: number;
  proofOfFunds: string;
  partnerShare: PartnerShare;
  partnerShareSource: string;
  partnerShareOn: string;
};
const validAmount = (v: any) =>
  Number.isSafeInteger(v) && v >= 0 && v <= 100000000000;
const invalid = (message: string): never => {
  throw new DealInputError(message);
};
const persist = async (
  c: PoolClient,
  id: string,
  m: any,
  next: any,
  action: string,
) => {
  const deals = (m.deals ?? []).filter((x: any) => x.buyerId !== next.buyerId);
  await c.query(
    "UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",
    [id, encryptRecord({ ...m, deals: [...deals, next] }, "management:" + id)],
  );
  const key = randomUUID();
  await c.query(
    "INSERT INTO port_lead_activity(id,inquiry_id,action,payload,created_at) VALUES($1,$2,$3,$4,clock_timestamp())",
    [key, id, action, encryptRecord(next, "activity:" + key)],
  );
};
export function validateApproval(a: Approval, d: Deal) {
  if (
    a.policy !== policyVersion ||
    !a.subject ||
    !a.revision ||
    !a.reviewId ||
    !Number.isSafeInteger(a.index) ||
    a.index < 0 ||
    ![
      a.offerRef,
      a.assignmentRef,
      a.legalRef,
      a.proofOfFunds,
      a.titleCompany,
    ].every(reference) ||
    !offerCurrent(a) ||
    !validShare(a.partnerShare) ||
    !reference(a.partnerShareSource) || !recent(a.partnerShareOn, 30) ||
    !dateValid(a.closingDate) ||
    a.closingDate <= today() ||
    !validAmount(a.funds) ||
    !validAmount(a.upfront) ||
    a.upfront > a.funds ||
    d.costs == null ||
    a.upfront > d.costs ||
    !d.sellerPrice ||
    !d.buyerOffer ||
    !(calculateSpread(d)! > 0) ||
    (d.buyerOffer != null && d.sellerPrice != null && d.costs != null &&
      portNet(d.buyerOffer, d.sellerPrice, d.costs, a.partnerShare) <= 0)
  )
    invalid(
      "Check dated offer, assignment, funds, legal review and proposed closing",
    );
}
// Only the internal pipeline provides the second argument. Public worksheet input cannot self-promote.
export async function saveDeal(
  input: unknown,
  approval?: Approval,
  recheck?: () => Promise<boolean>,
) {
  const d = validateDeal(input),
    c = await pool.connect();
  try {
    await c.query("BEGIN");
    const rows = (
      await c.query(
        "SELECT id,role,payload,management_payload,lead_status FROM port_inquiries WHERE id IN ($1,$2) ORDER BY id FOR UPDATE",
        [d.sellerId, d.buyerId],
      )
    ).rows;
    if (
      rows.length !== 2 ||
      rows.some(
        (r) =>
          r.role !== (r.id === d.sellerId ? "landowner" : "builder") ||
          ["archived", "disqualified", "converted"].includes(r.lead_status),
      )
    )
      invalid("Unavailable parties");
    let m: any = {};
    for (const r of rows) {
      const management = r.management_payload
        ? (decryptRecord(r.management_payload, "management:" + r.id) as any)
        : {};
      const data = decryptRecord(r.payload, "inquiry:" + r.id) as any;
      if (data.buyer?.doNotContact || management.contact?.doNotContact)
        invalid("Suppressed record");
      if (r.id === d.sellerId) m = management;
    }
    const old = m.deals?.find((x: any) => x.buyerId === d.buyerId);
    if (
      old &&
      ![
        "research",
        "offer_discussion",
        ...(approval ? ["contract_review"] : []),
      ].includes(old.stage)
    )
      invalid("Use the approved transaction workflow");
    if (approval) {
      validateApproval(approval, d);
      if (!recheck || !(await recheck()))
        invalid("Evidence changed before approval");
    }
    const next = {
      ...d,
      updatedAt: new Date().toISOString(),
      potentialNet: approval && d.buyerOffer !== null && d.sellerPrice !== null && d.costs !== null
        ? portNet(d.buyerOffer, d.sellerPrice, d.costs, approval.partnerShare) : null,
      stage: approval ? "contract_review" : (old?.stage ?? "research"),
      ...approval,
    };
    await persist(c, d.sellerId, m, next, "deal_updated");
    await c.query("COMMIT");
    return { ok: true };
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export const transactionStages = [
  "research",
  "offer_discussion",
  "contract_review",
  "under_contract",
  "title_review",
  "closing_scheduled",
  "closed",
  "cancelled",
] as const;
const transitions: Record<string, string> = {
  research: "offer_discussion",
  contract_review: "under_contract",
  under_contract: "title_review",
  title_review: "closing_scheduled",
  closing_scheduled: "closed",
};
export function validateTransaction(input: unknown) {
  if (!input || typeof input !== "object") throw new DealInputError();
  const v = input as any,
    t = validateDeal({
      ...v,
      sellerPrice: null,
      buyerOffer: null,
      costs: null,
    });
  if (
    !transactionStages.includes(v.stage) ||
    typeof v.titleCompany !== "string" ||
    v.titleCompany.length > 200 ||
    typeof v.closingDate !== "string" ||
    (v.closingDate && !dateValid(v.closingDate))
  )
    invalid("Invalid transaction fields");
  if (
    v.stage === "closed"
      ? !validAmount(v.receivedCents)
      : v.receivedCents !== null
  )
    invalid("Only closing records can include received funds");
  return {
    sellerId: t.sellerId,
    buyerId: t.buyerId,
    stage: v.stage as string,
    titleCompany: v.titleCompany.trim(),
    closingDate: v.closingDate,
    transactionEvidence: t.evidence,
    receivedCents: v.receivedCents,
  };
}
export function reconciled(d: any) {
  return (
    d?.stage === "closed" &&
    d.policy === policyVersion &&
    !!d.subject &&
    [
      d.signedContract,
      d.assignmentProof,
      d.titleProof,
      d.placementProof,
      d.settlementRef,
      d.disbursementRef,
      d.costRef,
    ].every(reference) &&
    normalize(d.settlementRef) !== normalize(d.disbursementRef) &&
    dateValid(d.closingDate) &&
    d.closingDate <= today() &&
    d.reconciled === true &&
    d.receivedCents > 0 &&
    validAmount(d.actualCosts) &&
    validAmount(d.receivedCents) &&
    validAmount(d.statementFee) &&
    validAmount(d.withheld) &&
    d.receivedCents + d.withheld === d.statementFee &&
    d.actualCosts >= d.withheld &&
    validShare(d.partnerShare) && reference(d.partnerShareSource) &&
    dateValid(d.partnerShareOn) && d.partnerShareOn <= d.closingDate &&
    validAmount(d.partnerPaidCents) && d.partnerPaidCents <= d.actualCosts &&
    d.partnerPaidCents === partnerAmount(d.statementFee, d.actualCosts - d.partnerPaidCents, d.partnerShare)
  );
}
export function transition(old: any, input: any) {
  const t = validateTransaction(input);
  if (
    !old ||
    t.buyerId !== old.buyerId ||
    t.sellerId !== old.sellerId ||
    !reference(t.transactionEvidence) ||
    ["closed", "cancelled"].includes(old.stage) ||
    (t.stage !== "cancelled" && transitions[old.stage] !== t.stage)
  )
    invalid("Invalid stage transition");
  const next = { ...old, ...t, updatedAt: new Date().toISOString() };
  if (["cancelled", "offer_discussion"].includes(t.stage)) return next;
  if (
    old.policy !== policyVersion ||
    !old.subject ||
    !reference(t.titleCompany) ||
    !dateValid(t.closingDate) ||
    input.confirmed !== true
  )
    invalid("Review the approved contract and milestone");
  if (t.stage === "under_contract") {
    if (
      !validShare(old.partnerShare) || !reference(old.partnerShareSource) ||
      !recent(old.partnerShareOn, 30) ||
      !reference(input.signedContract) ||
      !reference(input.assignmentProof) ||
      !offerCurrent(old) ||
      t.titleCompany !== old.titleCompany ||
      t.closingDate !== old.closingDate ||
      !dateValid(input.diligenceDue) ||
      input.diligenceDue > t.closingDate ||
      input.diligenceDue < today()
    )
      invalid(
        "Confirm executed purchase rights, assignment terms and diligence deadline",
      );
    Object.assign(next, {
      signedContract: input.signedContract,
      assignmentProof: input.assignmentProof,
      diligenceDue: input.diligenceDue,
    });
  } else if (t.stage === "title_review") {
    if (!reference(input.titleProof))
      invalid("Record title file and review evidence");
    next.titleProof = input.titleProof;
  } else if (t.stage === "closing_scheduled") {
    if (
      !reference(input.placementProof) ||
      !reference(input.clearance) ||
      t.closingDate < today()
    )
      invalid("Confirm buyer placement and title clearance");
    Object.assign(next, {
      placementProof: input.placementProof,
      clearance: input.clearance,
    });
  } else if (t.stage === "closed") {
    for (const k of [
      "settlementRef",
      "disbursementRef",
      "costRef",
      "actualCosts",
      "withheld",
      "statementFee",
      "partnerPaidCents",
    ])
      next[k] = input[k];
    next.reconciled = true;
    if (!reconciled(next))
      invalid(
        "Reconcile final fee, withheld costs, actual credit and supporting documents",
      );
    next.realizedProfit = next.statementFee - next.actualCosts;
  }
  return next;
}
export async function updateTransaction(input: unknown) {
  const t = validateTransaction(input),
    c = await pool.connect();
  try {
    await c.query("BEGIN");
    // Serialize placement and receipt claims across duplicate inquiries and alternative buyers.
    await c.query("SELECT pg_advisory_xact_lock(7721923)");
    const r = (
      await c.query(
        "SELECT management_payload FROM port_inquiries WHERE id=$1 AND role='landowner' FOR UPDATE",
        [t.sellerId],
      )
    ).rows[0];
    if (!r?.management_payload) throw new DealInputError();
    const m = decryptRecord(
      r.management_payload,
      "management:" + t.sellerId,
    ) as any;
    const old = m.deals?.find((x: any) => x.buyerId === t.buyerId);
    const next = transition(old, input);
    if (next.stage === "under_contract") {
      const buyer = (
        await c.query(
          "SELECT payload,management_payload,lead_status FROM port_inquiries WHERE id=$1 AND role='builder' FOR UPDATE",
          [t.buyerId],
        )
      ).rows[0];
      const recentRows = (
        await c.query(
          "SELECT DISTINCT ON (action) action,id,payload FROM port_lead_activity WHERE inquiry_id=$1 AND action IN ('flow_facts','flow_sales') ORDER BY action,created_at DESC,id",
          [t.sellerId],
        )
      ).rows;
      const history = (
        await c.query(
          "SELECT action,id,payload FROM port_lead_activity WHERE inquiry_id=$1 AND action IN ('buyer_decision','flow_review') ORDER BY created_at DESC,id LIMIT 1000",
          [t.sellerId],
        )
      ).rows
        .map((row) => ({
          action: row.action,
          id: row.id,
          event: decryptRecord(row.payload, "activity:" + row.id) as any,
        }))
        .filter((row) => row.event.buyer === t.buyerId);
      const latest = history.find(
        (row) =>
          row.action === "buyer_decision" &&
          row.event.revision === old.revision,
      );
      const review = history.find(
        (row) =>
          row.action === "flow_review" && row.event.signature === old.revision,
      );
      if (
        !review ||
        review.id !== old.reviewId ||
        !recent(review.event.permissionOn, 7) ||
        latest?.id !== old.decisionId ||
        latest?.event.outcome !== "accepted" ||
        !recent(latest.event.on, 30) ||
        latest.event.on > old.offerOn ||
        !contactChecked(m.contact) ||
        !m.contact.email
      )
        invalid(
          "Refresh buyer acceptance, contact and permissions before signing",
        );
      if (
        !buyer ||
        ["archived", "disqualified", "converted"].includes(buyer.lead_status) ||
        m.contact?.doNotContact
      )
        invalid("Recheck current parties");
      const p = decryptRecord(buyer.payload, "inquiry:" + t.buyerId) as any;
      const bm = buyer.management_payload
        ? (decryptRecord(
            buyer.management_payload,
            "management:" + t.buyerId,
          ) as any)
        : {};
      const box = (p.boxes ?? [p.buyer])[old.index];
      const data = Object.fromEntries(
        recentRows.map((x) => [
          x.action,
          decryptRecord(x.payload, "activity:" + x.id) as any,
        ]),
      );
      const { evidenceRevision, strategy } = await import("./strategy.js");
      const person = (
        await c.query(
          "SELECT payload,lead_status FROM port_inquiries WHERE id=$1",
          [t.sellerId],
        )
      ).rows[0];
      const who = decryptRecord(person.payload, "inquiry:" + t.sellerId) as any;
      if (who.parcelCandidateId) {
        const parcel = (
          await c.query(
            "SELECT state,jurisdiction_id,assessment_id,evidence,status FROM port_parcel_candidates WHERE id=$1",
            [who.parcelCandidateId],
          )
        ).rows[0];
        if (
          !parcel ||
          parcel.evidence.listedAt ||
          (await listingState(c, who.parcelCandidateId))?.listedAt ||
          ["archived", "rejected"].includes(parcel.status) ||
          JSON.stringify([
            parcel.state,
            parcel.jurisdiction_id.trim().toUpperCase(),
            parcel.assessment_id.trim().toUpperCase(),
          ]) !== old.subject
        )
          invalid("Verify linked parcel availability");
      }
      const seller = {
        name: who.name,
        facts: data.flow_facts?.facts,
        market: data.flow_sales?.market,
      };
      if (
        !box ||
        !seller.facts ||
        !["qualified", "matched", "negotiating"].includes(person.lead_status) ||
        bm.contact?.doNotContact ||
        old.revision !== evidenceRevision(box, seller) ||
        !strategy(box, seller, old.buyerOffer).pass
      )
        invalid("Recheck seller, buyer and qualification evidence");
    }
    if (["under_contract", "closed"].includes(next.stage)) {
      const all = await c.query(
        "SELECT id,management_payload FROM port_inquiries WHERE role='landowner' AND management_payload IS NOT NULL",
      );
      for (const row of all.rows) {
        const deals =
          (decryptRecord(row.management_payload, "management:" + row.id) as any)
            .deals ?? [];
        for (const d of deals) {
          if (row.id === t.sellerId && d.buyerId === t.buyerId) continue;
          if (
            (d.subject === next.subject || row.id === t.sellerId) &&
            [
              "under_contract",
              "title_review",
              "closing_scheduled",
              "closed",
            ].includes(d.stage)
          )
            invalid("Another placement already controls this parcel");
          if (
            next.stage === "closed" &&
            d.stage === "closed" &&
            normalize(d.disbursementRef) === normalize(next.disbursementRef)
          )
            invalid("Duplicate disbursement");
        }
      }
    }
    await persist(c, t.sellerId, m, next, "transaction_updated");
    await c.query("COMMIT");
    return { ok: true };
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
