import { countyListingHold } from "./deal-intelligence/hernando-evidence.js";
import { wrongParty } from "./owner-identity.js";
import { overlayListings, recordListing } from "./parcel-store.js";
import {
  canValue,
  strategy,
  evidenceRevision,
  policyVersion,
  sourcedRequest,
  offerCurrent,
  identity,
  importSales,
  demandReady,
} from "./strategy.js";

import {
  signalCounts,
  inquirySignal,
  recordIntent,
  willing,
  opportunity,
  currentSales,
  compareSales,
} from "./opportunities.js";
import { demandCard, reviewDemand, initializeBuyer } from "./buyer-review.js";
import {
  demandState,
  contactChecked,
  ownerChecked,
  listingChecked,
  reference,
  recent,
} from "./evidence-policy.js";
import { assessParcel, parcelFacts, parcelQueue } from "./prospects.js";
import { saveSearchPage } from "./discovery-batch.js";
import { floridaBounds, searchable } from "./florida-search.js";
import { randomUUID } from "node:crypto";
import { pool } from "../db/index.js";
import { decryptRecord, encryptRecord } from "./encryption.js";
import { Hold, provider, poll, reserve } from "./lookup.js";
import {
  columns,
  parseBuyers,
  match,
  type Facts,
  type Buyer,
} from "./matching.js";
import {
  deliveryStatus,
  draft,
  verifyDraft,
  send,
  fingerprint,
  type Terms,
} from "./dispatch.js";
import { validateDeal, calculateSpread, saveDeal, reconciled } from "./deal-engine.js";
import { buildProductionGuide, savedReviewFor, adverseReview, reviewChanged } from "./production-guide.js";
import { updateLead, updateSellerContact } from "./lead-management.js";
import { manualRecord, researchView, reviewRecord } from "./identity-review.js";
import { createSellerProspect } from "./parcel-candidates.js";
import { toPropertyData } from "./property-data-contract.js";
import { indianaOwnerReview } from "./indiana-owner-review.js";
import { indianaGeometry } from "./deal-intelligence/indiana-geometry.js";
import { queryIndiana } from "./indiana-query.js";
import { indianaSearchable, validIndianaCounty, saveIndianaSearchPage } from "./indiana-search.js";
import { pairEvidence } from "./pair-diligence.js";
import { reviewSavedParcel } from "./deal-intelligence/saved-parcel-review.js";
import type { HazardSource } from "./deal-intelligence/hazard-screen.js";
import { parseSiteRecord, type SiteRecord } from "./deal-intelligence/site-evidence.js";

let diligenceBusy = false, lastDiligence = 0;

const read = (r: any) => decryptRecord(r.payload, "inquiry:" + r.id) as any;
const management = (r: any) =>
  r.management_payload
    ? (decryptRecord(r.management_payload, "management:" + r.id) as any)
    : {};
const clean = (s: any) =>
  String(s ?? "")
    .trim()
    .toLowerCase();
function phone(s: any) {
  return String(s ?? "")
    .replace(/\D/g, "")
    .replace(/^1(?=\d{10}$)/, "");
}
const key = (b: any) => clean(b.email) || clean(b.name) + "|" + phone(b.phone);
const active = (r: any) =>
  !["archived", "disqualified", "converted"].includes(r.lead_status);
const get = (v: any, n = 150) => {
  if (typeof v !== "string" || !v.trim() || v.length > n)
    throw new Hold("Complete required fields");
  return v.trim();
};
async function event(seller: string, action: string, data: object) {
  const id = randomUUID();
  await pool.query(
    "INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,$3,$4)",
    [id, seller, action, encryptRecord(data, "activity:" + id)],
  );
  return id;
}
async function importList(csv: string, commit: boolean) {
  const buyers = parseBuyers(csv),
    c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(7721901)");
    const old = (
      await c.query(
        "SELECT id,payload,management_payload,lead_status FROM port_inquiries WHERE role='builder' FOR UPDATE",
      )
    ).rows;
    const saved = old.map((r) => ({ r, p: read(r), m: management(r) }));
    const ids: string[] = [],
      issues: string[] = [];
    let added = 0;
    const groups = new Map<string, Buyer[]>();
    for (const b of buyers) {
      const k = key(b);
      const group = groups.get(k) ?? [];
      if (
        group.some(
          (x) =>
            clean(x.name) !== clean(b.name) ||
            x.doNotContact !== b.doNotContact,
        )
      )
        throw new Hold("Resolve conflicting buyer identities or opt-outs");
      if (!group.some((x) => fingerprint(x) === fingerprint(b))) group.push(b);
      groups.set(k, group);
    }
    for (const [k, boxes] of groups) {
      const b = boxes[0];
      const existing = saved.find(
        ({ p }) =>
          key(p.buyer ?? p) === k ||
          (clean(p.name) === clean(b.name) && p.buyer?.state === b.state) ||
          (b.phone && phone(p.buyer?.phone) === phone(b.phone)),
      );
      if (existing) {
        if (
          b.doNotContact &&
          key(existing.p.buyer ?? existing.p) === k &&
          clean(existing.p.name) === clean(b.name)
        ) {
          if (commit) {
            const m = {
              ...existing.m,
              contact: { ...existing.m.contact, doNotContact: true },
            };
            await c.query(
              "UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",
              [existing.r.id, encryptRecord(m, "management:" + existing.r.id)],
            );
            const eventId = randomUUID();
            await c.query(
              "INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,'contact_updated',$3)",
              [
                eventId,
                existing.r.id,
                encryptRecord({ contact: m.contact }, "activity:" + eventId),
              ],
            );
          }
          issues.push(b.name + " · opt-out on existing record");
          continue;
        }
        if (
          !active(existing.r) ||
          existing.m.contact?.doNotContact ||
          existing.p.buyer?.doNotContact ||
          b.doNotContact ||
          !existing.p.buyer ||
          key(existing.p.buyer) !== k ||
          fingerprint(existing.p.boxes ?? [existing.p.buyer]) !==
            fingerprint(boxes)
        ) {
          issues.push(
            b.name + " · existing or suppressed record, review manually",
          );
          continue;
        }
        ids.push(existing.r.id);
        continue;
      }
      if (b.doNotContact) {
        issues.push(b.name + " · opted out");
      }
      const id = randomUUID(),
        p = {
          name: b.name,
          email: b.email,
          property: [b.town, b.state].filter(Boolean).join(", "),
          details: b.notes,
          origin: "buyer_research",
          buyer: b,
          boxes,
        };
      if (commit)
        await c.query(
          "INSERT INTO port_inquiries(id,role,payload) VALUES($1,'builder',$2)",
          [id, encryptRecord(p, "inquiry:" + id)],
        );
      if (!b.doNotContact) ids.push(id);
      added++;
    }
    await c.query("COMMIT");
    return {
      rows: buyers.length,
      added,
      issues,
      ids: commit ? ids : [],
      names: [...groups.values()].map(
        (g) => g[0].name + " · " + g.length + " criteria",
      ),
    };
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
async function snapshot(includeParcels = true) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const rows = (
      await c.query(
        "SELECT id,role,payload,created_at,management_payload,lead_status,follow_up_date::text AS follow_up FROM port_inquiries ORDER BY updated_at DESC LIMIT 5001",
      )
    ).rows;
    const logs = (
      await c.query(
        "SELECT id,inquiry_id,action,payload,created_at FROM port_lead_activity WHERE action IN ('contact_updated','outreach_recorded','flow_review','flow_facts','flow_sales','buyer_decision','flow_draft','flow_send','apify_lookup','identity_record','identity_review','parcel_geometry','flow_site','flow_diligence_report') ORDER BY created_at DESC,id LIMIT 20001",
      )
    ).rows;
    const parcels = includeParcels
      ? (
          await c.query(
            "SELECT id,jurisdiction_id,assessment_id,state,status,evidence FROM port_parcel_candidates LIMIT 5001",
          )
        ).rows
      : [];
    if (parcels.length) await overlayListings(c, parcels);
    if (rows.length > 5000 || logs.length > 20000 || parcels.length > 5000)
      throw new Hold("Capacity reached · no partial matching");
    await c.query("COMMIT");
    const byId = new Map(parcels.map((r) => [r.id, r]));
    const events = new Map<string, any[]>(),
      blocked = new Set<string>(),
      dnc = new Set<string>(),
      addresses = new Set<string>();
    for (const r of logs) {
      const a = decryptRecord(r.payload, "activity:" + r.id) as any;
      if (r.action === "parcel_geometry") {
        const p = byId.get(a.parcelId);
        if (p && p.state === "IN" && p.jurisdiction_id === a.jurisdiction &&
            p.assessment_id === a.assessment && !p.areaEvidence)
          { p.areaEvidence = a.acreage; p.locationEvidence = a.location; }
      }
      if (a.contact?.doNotContact || a.outcome === "opted_out")
        blocked.add(r.inquiry_id);
      const list = events.get(r.inquiry_id) ?? [];
      list.push({ ...a, action: r.action, eventId: r.id, at: r.created_at });
      events.set(r.inquiry_id, list);
    }
    const people = rows.map((r) => ({
      r,
      m: management(r),
      p: read(r),
      history: events.get(r.id) ?? [],
    }));
    for (const { r, m, p, history } of people) {
      if (m.contact?.doNotContact || p.buyer?.doNotContact) blocked.add(r.id);
      if (blocked.has(r.id)) {
        for (const con of [
          p,
          p.buyer,
          m.contact,
          ...history.map((x) => x.contact),
        ]) {
          if (con?.phone) dnc.add(phone(con.phone));
          if (con?.email) addresses.add(clean(con.email));
        }
      }
    }
    const ok = people.filter(
      ({ r, m, p }) =>
        active(r) &&
        !blocked.has(r.id) &&
        ![m.contact, p, p.buyer].some(
          (x) =>
            x && (dnc.has(phone(x.phone)) || addresses.has(clean(x.email))),
        ),
    );
    const buyers = ok
      .filter((x) => x.r.role === "builder" && x.p.buyer)
      .map((x) => ({
        id: x.r.id,
        name: x.p.name,
        boxes: (x.p.boxes ?? [x.p.buyer]) as Buyer[],
      }));
    // Directory records remain visible for review even when matching is blocked.
    const eligibleIds = new Set(buyers.map(b => b.id));
    const directory = people.filter(x => x.r.role === "builder" && x.p.buyer)
      .flatMap(({ r, p }) => ((p.boxes ?? [p.buyer]) as Buyer[]).map((box, index) => ({
        ...demandCard(box, r.id, index),
        ...(!active(r) ? { status: "Inactive", blockers: ["Buyer is inactive"] } :
          !eligibleIds.has(r.id) ? { status: "Suppressed", blockers: ["Contact restriction applies"] } : {}),
      })));
    const usablePeople = new Set(ok.map(x => x.r.id));
    const unconfigured = people.filter(x => x.r.role === "builder" && !x.p.buyer).map(({ r, p }) => ({
      buyer: r.id, name: p.name, revision: fingerprint(p),
      available: usablePeople.has(r.id),
    }));
    const sellers = ok
      .filter((x) => x.r.role === "landowner")
      .map(({ r, p, m, history }) => {
        const parcel = byId.get(p.parcelCandidateId);
        const f = history.find((x) => x.action === "flow_facts");
        const facts: Facts =
          f?.facts ??
          (parcel
            ? {
                ...parcelFacts(parcel),
                ...(parcel.state === "IN" && indianaOwnerReview(p.ownerProof && {
                  record: p.ownerProof.ownerRecord, crossRecord: p.ownerProof.ownerCrossRecord,
                  source: p.ownerProof.ownerSource, crossSource: p.ownerProof.ownerCrossSource,
                  on: p.ownerProof.ownerOn, confirmed: true,
                }) ? {
                  ...p.ownerProof, owner: true,
                  source: parcel.areaEvidence?.sourceUrl ?? parcel.evidence.record?.assessorPropertyId?.sourceUrl ?? "",
                  checked: parcel.areaEvidence?.retrievedAt ?? parcel.evidence.record?.assessorPropertyId?.retrievedAt ?? "",
                  parcelOn: (parcel.areaEvidence?.retrievedAt ?? parcel.evidence.record?.assessorPropertyId?.retrievedAt)?.slice(0, 10),
                } : {}),
                ...(p.listingCheck
                  ? {
                      source: p.listingCheck.source,
                      checked: p.listingCheck.checked,
                      listingSource: p.listingCheck.source,
                      listingOn: p.listingCheck.listingOn,
                      listingStatus: p.listingCheck.listingStatus,
                      listingCrossSource: p.listingCheck.listingCrossSource,
                      offMarket: true,
                    }
                  : {}),
              }
            : {
                state: "",
                town: "",
                zip: "",
                section: "",
                apn: "",
                acres: null,
                source: "",
                checked: "",
                owner: false,
                offMarket: false,
              });
        if (parcel?.state === "FL") facts.flCounty = parcel.jurisdiction_id;
        else if (parcel) facts.county = parcel.jurisdiction_id;
        const invalid =
          p.parcelCandidateId &&
          (!parcel ||
            parcel.evidence.listedAt ||
            ["archived", "rejected"].includes(parcel.status) ||
            parcel.state !== facts.state ||
            parcel.assessment_id !== facts.apn);
        const jobs = history
          .filter((x) => x.action === "apify_lookup")
          .map((x) => ({
            id: x.eventId,
            source: x.source,
            status: x.status,
            clean: x.clean,
            date: x.at,
            actualMicros: x.actualMicros,
          }));
        return {
          id: r.id,
          name: p.name,
          property: p.property,
          inquiry: inquirySignal(p, r.created_at),
          hasEmail: !!p.email,
          hasPhone: !!p.phone,
          factId: f?.eventId ?? null,
          market: history.find((x) => x.action === "flow_sales")?.market,
          facts,
          m,
          history,
          jobs,
          invalid,
          status: r.lead_status,
          followUp: r.follow_up ?? null,
          parcelId: p.parcelCandidateId,
        };
      })
      .filter((s) => !s.invalid);
    const linked = new Set(people.map((x) => x.p.parcelCandidateId));
    return {
      buyers,
      directory,
      unconfigured,
      sellers,
      parcels: parcels.filter(
        (p) =>
          !linked.has(p.id) && !["archived", "rejected"].includes(p.status),
      ),
      dnc,
      addresses,
    };
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
type Seller = Awaited<ReturnType<typeof snapshot>>["sellers"][number];
// Serialize competing submissions so a stale browser cannot overwrite a refusal.
async function saveFacts(s: Seller, facts: Facts) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const record = await c.query(
      "SELECT id FROM port_inquiries WHERE role='landowner' AND id=$1 AND lead_status NOT IN ('archived','disqualified','converted') FOR UPDATE",
      [s.id],
    );
    const last = await c.query(
      "SELECT id FROM port_lead_activity WHERE inquiry_id=$1 AND action='flow_facts' ORDER BY created_at DESC,id LIMIT 1",
      [s.id],
    );
    if (!record.rowCount || (last.rows[0]?.id ?? null) !== s.factId)
      throw new Hold("Seller changed. Reload before saving facts.");
    const id = randomUUID();
    await c.query(
      "INSERT INTO port_lead_activity(id,inquiry_id,action,payload,created_at) VALUES($1,$2,'flow_facts',$3,clock_timestamp())",
      [id, s.id, encryptRecord({ facts }, "activity:" + id)],
    );
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
// Serialize evidence with contact edits, paid reservations and other reviews.
async function saveIdentity(
  s: Seller,
  data: ReturnType<typeof manualRecord> | ReturnType<typeof reviewRecord>,
) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const row = (
      await c.query(
        "SELECT management_payload FROM port_inquiries WHERE id=$1 AND role='landowner' AND lead_status NOT IN ('converted','archived','disqualified') FOR UPDATE",
        [s.id],
      )
    ).rows[0];
    const latest = (
      await c.query(
        "SELECT id FROM port_lead_activity WHERE inquiry_id=$1 AND action IN ('identity_record','identity_review','flow_facts','contact_updated','outreach_recorded','apify_lookup') ORDER BY created_at DESC,id LIMIT 1",
        [s.id],
      )
    ).rows[0];
    const expected = s.history.find((e) =>
      [
        "identity_record",
        "identity_review",
        "flow_facts",
        "contact_updated",
        "outreach_recorded",
        "apify_lookup",
      ].includes(e.action),
    );
    if (!row || latest?.id !== expected?.eventId)
      throw new Hold("Seller evidence changed. Reload before reviewing.");
    const m = management({ ...row, id: s.id });
    if (m.contact?.doNotContact) throw new Hold("Suppressed seller");
    // Do not leave a previously saved wrong party eligible for a draft.
    if ("outcome" in data && wrongParty(m.contact, data)) {
      const contact = {
        ...m.contact,
        verified: false,
        [data.field]: "",
        crossPhone: "",
        crossEmail: "",
      };
      await c.query(
        "UPDATE port_inquiries SET management_payload=$2,updated_at=now() WHERE id=$1",
        [s.id, encryptRecord({ ...m, contact }, "management:" + s.id)],
      );
    }
    const id = randomUUID();
    await c.query(
      "INSERT INTO port_lead_activity(id,inquiry_id,action,payload,created_at) VALUES($1,$2,$3,$4,clock_timestamp())",
      [
        id,
        s.id,
        "record" in data ? "identity_record" : "identity_review",
        encryptRecord(data, "activity:" + id),
      ],
    );
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
// Keep structured findings in the encrypted activity log, scoped to this exact pair.
async function saveSite(s: Seller, buyer: string, revision: string, record: SiteRecord, expected: string | null) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const row = await c.query(
      "SELECT id FROM port_inquiries WHERE id=$1 AND role='landowner' AND lead_status NOT IN ('archived','disqualified','converted') FOR UPDATE",
      [s.id],
    );
    const current = (await c.query(
      "SELECT id,action FROM port_lead_activity WHERE inquiry_id=$1 AND action IN ('flow_site','flow_facts','flow_sales') ORDER BY created_at DESC,id",
      [s.id],
    )).rows;
    const last = current.find((x) => x.action === "flow_site");
    const fact = current.find((x) => x.action === "flow_facts");
    const market = current.find((x) => x.action === "flow_sales");
    if (!row.rowCount || (last?.id ?? null) !== expected ||
        (fact?.id ?? null) !== s.factId ||
        (market?.id ?? null) !== (s.history.find((x) => x.action === "flow_sales")?.eventId ?? null))
      throw new Hold("Evidence changed. Reload before saving site review.");
    const id = randomUUID();
    await c.query(
      "INSERT INTO port_lead_activity(id,inquiry_id,action,payload,created_at) VALUES($1,$2,'flow_site',$3,clock_timestamp())",
      [id, s.id, encryptRecord({ buyer, revision, record }, "activity:" + id)],
    );
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally { c.release(); }
}
function evaluate(b: Buyer, s: Seller, buyer: string) {
  const deal = s.m.deals?.find((x: any) => x.buyerId === buyer);
  const locked = s.m.deals?.some(
    (d: any) =>
      d.buyerId !== buyer &&
      [
        "closed",
        "under_contract",
        "title_review",
        "closing_scheduled",
      ].includes(d.stage),
  );
  const consistent =
    !deal ||
    ((deal.sellerPrice == null || deal.sellerPrice === s.facts.ask) &&
      (deal.costs == null || deal.costs === s.facts.costs));
  const result = match(b, s.facts, consistent ? deal : undefined);
  if (
    !consistent &&
    [
      "cancelled",
      "closed",
      "under_contract",
      "title_review",
      "closing_scheduled",
    ].includes(deal.stage)
  )
    result.reject.push("Transaction already " + deal.stage);
  if (locked)
    result.reject.push("Another buyer already controls this opportunity");
  if (s.facts.intent?.position === "declined")
    result.reject.push("Seller declined");
  else if (!willing(s.facts))
    result.needs.push("Confirm current seller interest and any quoted price");
  if (
    s.inquiry &&
    ["Listed", "Under contract"].includes(s.inquiry.listed) &&
    (!listingChecked(s.facts) || s.facts.listingOn! <= s.inquiry.date)
  )
    result.reject.push(
      "Reported listed or under contract · recheck after inquiry date",
    );
  if (!consistent)
    result.needs.push("Reconcile price and costs with the current record");
  if (!listingChecked(s.facts))
    result.needs.push("Refresh listing evidence within 7 days");
  if (!ownerChecked(s.facts, s.name))
    result.needs.push("Cross-check current owner against two records");

  if (countyListingHold(s.history, s.facts.apn))
    result.reject.push("County MLS shows a possible active listing · refresh county check");
  const revision = evidenceRevision(b, s);
  const lastDecision = s.history.find(
    (x) =>
      x.action === "buyer_decision" &&
      x.buyer === buyer &&
      x.revision === revision,
  );
  if (lastDecision?.outcome === "declined")
    result.reject.push("Buyer declined this parcel");
  const activeOffer =
    deal?.revision === revision &&
    offerCurrent(deal) &&
    lastDecision?.outcome === "accepted" &&
    lastDecision.eventId === deal.decisionId &&
    recent(lastDecision.on, 30);
  const gate = strategy(b, s, activeOffer ? deal.buyerOffer : undefined);
  if (!gate.pass) result.needs.push(gate.reason);
  const review = s.history.find(
    (x) =>
      x.action === "flow_review" &&
      x.buyer === buyer &&
      x.signature === revision,
  );
  const adverse = adverseReview(savedReviewFor(s.history, buyer, revision, Date.now(), Infinity));
  const changedReview = reviewChanged(s.history, buyer, revision);
  const reviewed = !!review && gate.pass && recent(review.permissionOn, 7) && !adverse && !changedReview;
  if (!reviewed) result.needs.push(adverse
    ? "Resolve adverse site or hazard evidence and rerun property review"
    : changedReview ? "Rerun property review after changing site evidence" : "Record buyer-specific diligence");
  if (reviewed)
    result.needs = result.needs.filter(
      (x) => x !== "Review additional buyer notes",
    );
  if (!["qualified", "matched", "negotiating"].includes(s.status))
    result.needs.push("Qualify seller in Pipeline");
  if (reviewed)
    result.reasons.push("Buyer restrictions and parcel diligence reviewed");
  if (s.facts.apn) result.reasons.push("Parcel " + s.facts.apn);
  result.status = result.reject.length
    ? "Excluded"
    : result.needs.length
      ? "Review"
      : "Matched";
  return {
    ...result,
    deal,
    reviewed,
    revision,
    activeOffer,
    gate,
    reviewId: review?.eventId,
    opportunity: opportunity(
      s,
      result.status === "Matched" && reviewed,
      activeOffer ? deal : undefined,
    ),
  };
}
function guideFor(b: Buyer, s: Seller, buyer: string, result: ReturnType<typeof evaluate>) {
  const decision = s.history.find(
    (x) => x.action === "buyer_decision" && x.buyer === buyer && x.revision === result.revision,
  );
  const contact = s.m.contact;
  return buildProductionGuide({
    stage: result.gate.stage,
    gatePassed: result.gate.pass,
    gateReason: result.gate.reason,
    rejected: result.reject,
    reviewed: result.reviewed,
    qualified: ["qualified", "matched", "negotiating"].includes(s.status),
    directInterest: willing(s.facts),
    ownerVerified: ownerChecked(s.facts, s.name),
    contactVerified: contactChecked(contact),
    emailVerified: !!contact?.email,
    decision: decision?.outcome,
    activeOffer: !!result.activeOffer,
    dealStage: result.deal?.stage,
    reconciled: reconciled(result.deal),
    delivery: s.history.find((x) => x.action === "flow_send")?.status,
    adverseReview: adverseReview(savedReviewFor(s.history, buyer, result.revision, Date.now(), Infinity)),
  });
}
function productionBrief(b: Buyer, s: Seller, result: ReturnType<typeof evaluate>) {
  const f = s.facts, market = currentSales(s), contact = s.m.contact;
  const verified = contactChecked(contact);
  return {
    parcel: { id: f.apn || null, state: f.state, county: f.county ?? f.flCounty ?? null,
      acres: f.acres || null, source: f.source || null, checkedOn: f.parcelOn ?? null },
    listing: { clear: f.offMarket && listingChecked(f), checkedOn: f.listingOn ?? null,
      source: f.listingSource ?? null, crossSource: f.listingCrossSource ?? null },
    seller: { signal: result.gate.signal, checkedOn: f.intent?.on ?? null,
      source: f.intent?.source ?? null, ask: f.ask ?? null },
    market: { count: market?.sales.length ?? 0, checkedOn: market?.on ?? null,
      source: market?.source ?? null, range: market?.range ?? null },
    economics: { buyerCeiling: b.budget ? Math.round(b.budget * 100) : null,
      costs: f.costs ?? null, costSource: f.costSource ?? null, costOn: f.costOn ?? null,
      target: f.target ?? null, reserve: f.reserve ?? null,
      partnerShareBps: f.partnerShareBps ?? null, partnerShareBasis: f.partnerShareBasis ?? null,
      partnerShareSource: f.partnerShareSource ?? null,
      screenedExit: result.gate.exit, maxSeller: result.gate.maxSeller,
      downsideNet: result.gate.downsideNet, writtenOffer: result.activeOffer ? result.deal?.buyerOffer ?? null : null },
    ownership: { verified: ownerChecked(f, s.name), checkedOn: f.ownerOn ?? null,
      source: f.ownerSource ?? null, crossSource: f.ownerCrossSource ?? null },
    contact: { verified, email: verified ? contact?.email ?? null : null,
      phone: verified ? contact?.phone ?? null : null, checkedOn: verified ? contact?.verifiedOn ?? null : null },
    transaction: result.deal?.stage ?? null,
  };
}
const latest = (s: Seller, type: string, buyer: string) =>
  s.history.find((x) => x.action === type && x.buyer === buyer);
function termsFor(s: Seller, b: Buyer, buyer: string, v: any): Terms {
  const { status, deal, reviewed, revision, reviewId, activeOffer } = evaluate(
    b,
    s,
    buyer,
  );
  const contact = s.m.contact;
  if (
    status !== "Matched" ||
    !reviewed ||
    deal?.stage !== "contract_review" ||
    deal.policy !== policyVersion ||
    deal.revision !== revision ||
    deal.reviewId !== reviewId ||
    !activeOffer ||
    s.history.find(
      (x) =>
        x.action === "buyer_decision" &&
        x.buyer === buyer &&
        x.revision === revision,
    )?.outcome !== "accepted" ||
    !offerCurrent(deal) ||
    !strategy(b, s, deal.buyerOffer).pass ||
    !willing(s.facts) ||
    !deal.buyerOffer ||
    !deal.sellerPrice ||
    deal.costs == null ||
    !(calculateSpread(deal)! > 0) ||
    !deal.evidence ||
    !deal.titleCompany ||
    !deal.closingDate ||
    deal.closingDate <= new Date().toISOString().slice(0, 10)
  )
    throw new Hold(
      "Verify offer, positive net, title company, future closing and contract review stage",
    );
  if (
    !contactChecked(contact) ||
    !contact.source ||
    !contact.email ||
    !s.facts.owner ||
    !s.facts.offMarket
  )
    throw new Hold("Verify seller, recipient and off-market evidence");
  if (
    v.confirmed !== true ||
    !/^\d{1,8}(\.\d{1,2})?$/.test(v.deposit) ||
    !/^\d{1,3}$/.test(v.inspection) ||
    Number(v.inspection) < 1 ||
    Math.round(Number(v.deposit) * 100) + deal.upfront > deal.funds ||
    v.assignmentApproved !== true
  )
    throw new Hold("Confirm evidence, deposit and diligence period");
  return {
    state: s.facts.state,
    name: get(s.name),
    email: get(contact.email, 254),
    parcel: s.facts.apn,
    property: get(s.property, 300),
    price: (deal.sellerPrice / 100).toFixed(2),
    title: deal.titleCompany,
    closing: deal.closingDate,
    deposit: v.deposit,
    inspection: v.inspection,
    assignment: get(v.assignment, 500),
  };
}
// Only current, unsuppressed criteria can be selected for a parcel screen.
export async function qualificationBuyer(id: string, index: number, parcelId: string) {
  const { buyers, sellers } = await snapshot(false);
  const buyer = buyers.find(b => b.id === id);
  const box = buyer?.boxes[index];
  if (!buyer || !box || demandState(box) !== "Current") return null;
  const seller = sellers.find(s => s.parcelId === parcelId);
  const result = seller ? evaluate(box, seller, id) : null;
  const pairReview = seller && result && seller.facts.apn && seller.facts.state
    ? { evidence: pairEvidence({ parcelId, buyerId: id, buyer: box, facts: seller.facts,
        market: currentSales(seller), gate: result.gate, reviewed: result.reviewed,
        reviewId: result.reviewId, activeOffer: result.activeOffer, deal: result.deal }),
        site: seller.history.find(x => x.action === "flow_site" && x.buyer === id && x.revision === result.revision),
        revision: result.revision,
        identity: { state: seller.facts.state, county: seller.facts.flCounty, apn: seller.facts.apn } }
    : null;
  return { id: buyer.id, name: buyer.name, index, box, pairReview,
    pair: seller ? { seller: seller.id, buyer: id, index } : null,
    reviewedMatch: !!(seller && result?.reviewed && result.status === "Matched"),
    reviewedFacts: seller ? { state: seller.facts.state, county: seller.facts.flCounty,
      apn: seller.facts.apn, acres: seller.facts.acres } : null };
}
export async function pipeline(v: any): Promise<any> {
  if (!v || typeof v.action !== "string") throw new Hold("Invalid action");
  const action = v.action;
  if (action === "provider") return provider();
  if (action === "poll") return poll(get(v.id));
  if (["preview", "import"].includes(action))
    return importList(v.csv, action === "import");
  const { buyers, directory, unconfigured, sellers, parcels, dnc, addresses } = await snapshot(
    !["bounds", "discover", "qualificationBuyers", "buyerDirectory", "initializeBuyer"].includes(action),
  );
  if (action === "buyerDirectory") return { confirmations: directory, unconfigured };
  if (action === "initializeBuyer") {
    if (!unconfigured.some(b => b.buyer === v.buyer && b.available))
      throw new Hold("Buyer unavailable");
    return initializeBuyer(v);
  }
  if (action === "qualificationBuyers") {
    return { buyers: buyers.flatMap(b => b.boxes.flatMap((box, index) =>
      demandState(box) === "Current"
        ? [{ id: b.id, index, name: b.name, area: [box.town, box.zip, box.state].filter(Boolean).join(" · ") }]
        : [])) };
  }
  if (action === "reviewDemand") {
    if (!buyers.some((b) => b.id === v.buyer))
      throw new Hold("Buyer unavailable");
    return reviewDemand(v);
  }
  if (action === "bounds" || action === "discover") {
    const box = buyers.find((b) => b.id === v.buyer)?.boxes[v.index];
    if (box?.state === "IN") {
      if (v.searchConsent !== true || !Number.isInteger(v.index) ||
          v.revision !== fingerprint(box) || process.env.PORT_ENABLE_IN_DISCOVERY !== "true" ||
          !indianaSearchable(box) || !validIndianaCounty(v.county))
        throw new Hold("Indiana search requires current criteria and a valid county FIPS code");
      return action === "bounds" ? { start: 0, end: 100000 } :
        saveIndianaSearchPage(box, v.county, v.cursor);
    }
    if (
      v.searchConsent !== true ||
      !box ||
      v.revision !== fingerprint(box) ||
      process.env.PORT_ENABLE_FL_DISCOVERY !== "true" ||
      !Number.isInteger(v.index) ||
      !searchable(box)
    )
      throw new Hold("Florida search unavailable for these criteria");
    return action === "bounds"
      ? floridaBounds(box)
      : saveSearchPage(box, v.cursor);
  }
  if (action === "board" || action === "parcels") {
    if (
      !Array.isArray(v.ids) ||
      v.ids.some((id: unknown) => typeof id !== "string")
    )
      throw new Hold("Select a list");
    const selected = buyers.filter(
      (b) => v.all === true || v.ids.includes(b.id),
    );
    const unavailable = v.all !== true && v.ids.some((id: string) => !buyers.some(b => b.id === id));
    const selectionWarning = unavailable ? "Some selected buyers are unavailable. Review the buyer list." : undefined;
    const confirmations = selected.flatMap((b) =>
      b.boxes.map((box, index) => demandCard(box, b.id, index)),
    );
    if (action === "parcels") {
      const queue = parcelQueue(parcels, selected, v.filter, v.page, v.query);
      const markets = selected.flatMap((b) =>
        b.boxes.flatMap((box, index) =>
          (searchable(box) && process.env.PORT_ENABLE_FL_DISCOVERY === "true" ||
            indianaSearchable(box) && process.env.PORT_ENABLE_IN_DISCOVERY === "true")
            ? [
                {
                  buyer: b.id,
                  revision: fingerprint(box),
                  index,
                  name: b.name,
                  state: box.state,
                  zip: box.zip,
                  county: box.flCounty,
                  min: box.minAcres,
                  max: box.maxAcres,
                  section: box.section,
                  exclude: box.excludedSections,
                  town: box.town,
                  budget: box.budget,
                  strictBudget: box.strictBudget,
                  notes: box.notes,
                },
              ]
            : [],
        ),
      );
      return {
        ...queue,
        markets,
        warning: selectionWarning,
        enabled: process.env.PORT_ENABLE_FL_DISCOVERY === "true" || process.env.PORT_ENABLE_IN_DISCOVERY === "true",
      };
    }
    const discounted = new Set<string>();
    const matches: any[] = [],
      counts = { Priority: 0, Matched: 0, Review: 0, Excluded: 0 };
    if (
      selected.reduce((n, b) => n + b.boxes.filter(demandReady).length, 0) * sellers.length >
      50000
    )
      return {
        columns,
        confirmations,
        buyers: buyers.map(({ id, name }) => ({ id, name })),
        counts,
        total: 0,
        matches: [],
        sellerCount: sellers.length,
        warning: "Select a buyer to stay under 50,000 comparisons.",
      };
    for (const b of selected)
      for (const [index, box] of b.boxes.entries())
        if (demandReady(box))
        for (const s of sellers) {
          const result = evaluate(box, s, b.id);
          counts[result.status as keyof typeof counts]++;
          if (result.opportunity.tier <= 1) discounted.add(s.id);
          const priority =
            result.status !== "Excluded" && result.opportunity.tier <= 3;
          if (priority) counts.Priority++;
          if (
            !v.filter ||
            v.filter === result.status ||
            (v.filter === "Priority" && priority)
          )
            matches.push({
              seller: s.id,
              buyer: b.id,
              name: s.name,
              property: s.property,
              buyerName: b.name,
              index,
              ...result,
              deal: undefined,
            });
        }
    matches.sort(
      (a, b) =>
        a.opportunity.tier - b.opportunity.tier ||
        b.opportunity.asOf.localeCompare(a.opportunity.asOf) ||
        a.seller.localeCompare(b.seller) ||
        a.buyer.localeCompare(b.buyer) ||
        a.index - b.index,
    );
    const page = Number.isInteger(v.page) && v.page >= 0 ? v.page : 0;
    return {
      columns,
      confirmations,
      buyers: buyers.map(({ id, name }) => ({ id, name })),
      counts,
      signals: signalCounts(sellers, discounted),
      total: matches.length,
      matches: matches.slice(page * 30, page * 30 + 30).map((x) => {
        const seller = sellers.find((s) => s.id === x.seller)!;
        const box = selected.find((b) => b.id === x.buyer)!.boxes[x.index];
        return { ...x, guide: guideFor(box, seller, x.buyer, evaluate(box, seller, x.buyer)) };
      }),
      sellerCount: sellers.length,
      warning: selectionWarning,
    };
  }
  if (action === "indianaArea") {
    const parcel = parcels.find((p) => p.id === v.id);
    const box = buyers.find((b) => b.id === v.buyer)?.boxes[v.index];
    if (!parcel || parcel.state !== "IN" || !box || box.state !== "IN" ||
        !Number.isInteger(v.index) || process.env.PORT_ENABLE_IN_DISCOVERY !== "true")
      throw new Hold("Select a current Indiana buyer and saved parcel");
    const [result, location] = await Promise.all([
      indianaGeometry(parcel.jurisdiction_id, parcel.assessment_id, parcel.id),
      queryIndiana(parcel.jurisdiction_id, 0, fetch, parcel.assessment_id, true, true)
        .then(r => r.records.length === 1 ? r.records[0] : null).catch(() => null),
    ]);
    if (!result) throw new Hold("Indiana boundary unavailable. Acreage remains unknown.");
    const reported = (value: string | null | undefined) => value && location
      ? { status: "reported", value, sourceUrl: location.sourceUrl, retrievedAt: location.retrievedAt }
      : { status: "unknown" };
    await event(v.buyer, "parcel_geometry", {
      location: location ? { municipality: reported(location.city), zip: reported(location.zip) } : undefined,
      parcelId: parcel.id, jurisdiction: parcel.jurisdiction_id, assessment: parcel.assessment_id,
      acreage: { status: "reported", value: result.area.acres, sourceUrl: result.sourceUrl, retrievedAt: result.retrievedAt },
      basis: "2025 cadastral polygon; not surveyed",
    });
    return { status: "Mapped acreage recorded · survey unverified" };
  }
  if (action === "research" || action === "listed" || action === "recheck") {
    const parcel = parcels.find((p) => p.id === v.id);
    const box = buyers.find((b) => b.id === v.buyer)?.boxes[v.index];
    if (!parcel || !box || !Number.isInteger(v.index))
      throw new Hold("Parcel or criteria no longer available");
    const check = assessParcel(parcel, box);
    if (action !== "research") {
      const listed = action === "listed";
      if (
        v.revision !== check.revision ||
        (listed ? check.status !== "Check listing" : !parcel.evidence.listedAt)
      )
        throw new Hold("Reload the parcel before changing its listing status");
      return recordListing(parcel, v.buyer, listed);
    }
    if (check.status !== "Check listing" || check.revision !== v.revision)
      throw new Hold(
        "Check the latest parcel and buyer criteria before researching ownership",
      );
    if (box.notes && (v.conditionsReviewed !== true || !reference(v.conditionEvidence)))
      throw new Hold("Record the parcel-specific review of additional buyer restrictions");
    if (
      !demandReady(box) ||
      v.offMarket !== true ||
      !listingChecked({
        listingSource: v.source,
        listingOn: v.listingOn,
        listingStatus: v.listingStatus,
        listingCrossSource: v.listingCrossSource,
      })
    )
      throw new Hold("Verify off-market status before owner research");
    const result = await createSellerProspect(
      v.id,
      {
        source: get(v.source, 1000),
        listingStatus: v.listingStatus,
        listingCrossSource: v.listingCrossSource,
        listingOn: v.listingOn,
        checked: new Date().toISOString(),
        buyer: v.buyer,
        index: v.index,
        revision: check.revision,
        ...(box.notes ? { conditionsReviewed: true, conditionEvidence: v.conditionEvidence.trim() } : {}),
      },
      parcel.evidence,
      parcel.listingId,
      v.ownerReview,
    );
    if (!result) throw new Hold("Owner research unavailable");
    return result;
  }
  const s = sellers.find((x) => x.id === v.seller),
    buyer = buyers.find((x) => x.id === v.buyer),
    b = buyer?.boxes[v.index];
  if (!s || !buyer || !Number.isInteger(v.index) || !b)
    throw new Hold("Pair missing or suppressed");
  const result = evaluate(b, s, buyer.id);
  if (action === "siteEvidence") {
    if (!s.parcelId || !identity(s.facts) || result.reject.length || v.revision !== result.revision)
      throw new Hold("Reload the linked parcel and buyer before recording site evidence");
    let record: SiteRecord;
    try {
      record = parseSiteRecord(v.record, {
        parcelId: s.parcelId, buyerId: buyer.id, revision: result.revision,
      }, new Date().toISOString());
    } catch (e) {
      throw new Hold(e instanceof Error ? e.message : "Invalid site evidence");
    }
    await saveSite(s, buyer.id, result.revision, record, v.expected ?? null);
    return { status: "Site evidence recorded" };
  }
  if (action === "diligence") {
    if (process.env.PORT_ENABLE_DEAL_REVIEW !== "true")
      throw new Hold("Diligence review is awaiting activation");
    if (!s.parcelId || !identity(s.facts) ||
        result.reject.some(x => x !== "County MLS shows a possible active listing · refresh county check"))
      throw new Hold("Link an eligible saved parcel before diligence review");
    if (diligenceBusy || Date.now() - lastDiligence < 3000)
      throw new Hold("Diligence review busy · retry shortly");
    const row = (await pool.query(
      "SELECT id,state,jurisdiction_id,assessment_id,evidence FROM port_parcel_candidates WHERE id=$1 AND status NOT IN ('archived','rejected')",
      [s.parcelId],
    )).rows[0];
    if (!row || row.state !== s.facts.state || row.assessment_id !== s.facts.apn ||
        String(row.jurisdiction_id) !== String(s.facts.flCounty || s.facts.county) ||
        row.evidence?.listedAt)
      throw new Hold("Saved parcel identity changed");
    const property = toPropertyData(row);
    const evidence = pairEvidence({
      parcelId: property.candidateId, buyerId: buyer.id, buyer: b,
      facts: s.facts, market: currentSales(s), gate: result.gate,
      reviewed: result.reviewed, reviewId: result.reviewId,
      activeOffer: result.activeOffer, deal: result.deal,
    });
    const enabled = new Set<HazardSource>();
    if (process.env.PORT_ENABLE_FEMA_SCREEN === "true") enabled.add("flood");
    if (process.env.PORT_ENABLE_NWI_SCREEN === "true") enabled.add("wetlands");
    // Bound public-source requests within the admin proxy timeout. Failed
    // sources remain unknown in the report.
    const deadline = AbortSignal.timeout(12000);
    const limited: typeof fetch = (url, init) => fetch(url, {
      ...init, signal: init?.signal ? AbortSignal.any([deadline, init.signal]) : deadline,
    });
    if (diligenceBusy || Date.now() - lastDiligence < 3000)
      throw new Hold("Diligence review busy · retry shortly");
    diligenceBusy = true; lastDiligence = Date.now();
    try {
      const siteEvent = s.history.find((x) => x.action === "flow_site" && x.buyer === buyer.id);
      const siteReview = siteEvent?.buyer === buyer.id && siteEvent?.revision === result.revision
        ? { record: siteEvent.record as SiteRecord, buyerId: buyer.id, revision: result.revision } : null;
      const report = await reviewSavedParcel(property, enabled, limited, evidence, siteReview);
      // Retain a bounded review summary for this exact evidence revision and site record.
      // A saved screen is never an authorization to transact.
      const summary = {
        status: report.status, valuation: report.valuation ? { range: report.valuation.range } : null,
        countyContext: report.countyContext,
        geometryStatus: report.geometryStatus, geometrySourceUrl: report.geometrySourceUrl,
        geometryVintage: report.geometryVintage, site: report.site ? {
          status: report.site.status, envelopeSqFt: report.site.envelopeSqFt, findings: report.site.findings,
        } : null,
        hazards: { qualification: { missing: report.hazards.qualification.missing,
          status: report.hazards.qualification.status, concerns: report.hazards.qualification.concerns,
          blockers: report.hazards.qualification.blockers, parcelFlags: report.hazards.qualification.parcelFlags },
          observations: report.hazards.observations.map(({ source, sourceUrl, status, count, scope, retrievedAt }) =>
            ({ source, sourceUrl, status, count, scope, retrievedAt })) },
        reasons: report.reasons.slice(0, 30), retrievedAt: report.retrievedAt,
      };
      await event(s.id, "flow_diligence_report", {
        buyer: buyer.id, revision: result.revision,
        siteId: siteReview ? siteEvent?.eventId : null, summary,
      });
      return { status: report.status, report: summary };
    } finally { diligenceBusy = false; }
  }
  const last = latest(s, "flow_draft", buyer.id),
    delivery = s.history.find((x) => x.action === "flow_send");
  const research = researchView(s, identity(s.facts), { dnc, addresses });
  const canResearch =
    !!research &&
    result.gate.pass &&
    result.reviewed &&
    !result.reject.length &&
    result.needs.every(
      (n) =>
        sourcedRequest(s.facts) &&
        n === "Confirm current seller interest and any quoted price",
    );
  // Free, permitted evidence can establish a contact before a seller responds.
  // Paid lookup remains subject to the stricter priced-signal and diligence gates.
  const canManualResearch = canResearch || (
    !!research && result.gate.stage >= 5 && !result.reject.length &&
    ownerChecked(s.facts, s.name) && s.facts.intent?.position !== "declined"
  );
  const canLookup =
    canResearch &&
    !s.hasEmail &&
    !s.hasPhone &&
    !s.m.contact?.email &&
    !s.m.contact?.phone &&
    ["qualified", "matched"].includes(s.status) &&
    !s.history.some((x) => x.action === "outreach_recorded");
  if (action === "detail")
    return {
      name: s.name,
      property: s.property,
      facts: s.facts,
      inquiry: s.inquiry,
      market: currentSales(s),
      siteEvent: (() => {
        const latest = s.history.find((x) => x.action === "flow_site");
        const pairSite = s.history.find((x) => x.action === "flow_site" && x.buyer === buyer.id);
        return { id: latest?.eventId ?? null,
          record: pairSite?.revision === result.revision ? pairSite.record : null };
      })(),
      decision: s.history.find(
        (x) =>
          x.action === "buyer_decision" &&
          x.buyer === buyer.id &&
          x.revision === result.revision,
      )?.outcome,
      billingReviewed: process.env.PORT_APIFY_BILLING_REVIEWED === "true",
      canEnrich:
        canLookup &&
        !research?.hold &&
        process.env.PORT_APIFY_BILLING_REVIEWED === "true",
      canResearch,
      canManualResearch,
      resolution: research?.resolution,
      researchHold: research?.hold,
      attempts: research?.attempts,
      revision: fingerprint(s.facts),
      comparisonEnabled: process.env.PORT_ENABLE_FL_DISCOVERY === "true",
      result,
      diligenceEnabled: process.env.PORT_ENABLE_DEAL_REVIEW === "true" && !!s.parcelId,
      savedReview: savedReviewFor(s.history, buyer.id, result.revision),
      guide: guideFor(b, s, buyer.id, result),
      brief: productionBrief(b, s, result),
      criteria: b,
      jobs: s.jobs,
      parcelId: s.parcelId,
      status: s.status,
      contact: s.m.contact,
      delivery: delivery?.status,
      draft: last?.envelope,
      terms: last?.terms,
      evidence: last?.evidence,
      sources: research?.sources ?? [],
      canSend: process.env.PORT_DS_SEND === "enabled",
    };
  if (action === "compare" || action === "importSales") {
    if (
      v.revision !== fingerprint(s.facts) ||
      !canValue(b, s) ||
      result.reject.length
    )
      throw new Hold(
        "Verify current demand, parcel, listing and buyer fit first",
      );
    if (
      action === "compare" &&
      (process.env.PORT_ENABLE_FL_DISCOVERY !== "true" ||
        v.searchConsent !== true)
    )
      throw new Hold("Confirm the Florida search scope");
    const market =
      action === "compare"
        ? await compareSales(s.facts)
        : importSales(s.facts, v.dataset);
    await event(s.id, "flow_sales", { market });
    return {
      status: market.range
        ? "Closed sales checked"
        : "Insufficient comparable sales",
    };
  }
  if (action === "decision") {
    if (
      !result.reviewed ||
      result.reject.length ||
      !willing(s.facts) ||
      v.revision !== result.revision ||
      !["presented", "accepted", "declined"].includes(v.outcome) ||
      !reference(v.evidence) ||
      !recent(v.on, 30) ||
      v.authorized !== true
    )
      throw new Hold(
        "Confirm current review, authority, date and parcel-specific buyer response",
      );
    const prior = s.history.find(
      (x) =>
        x.action === "buyer_decision" &&
        x.buyer === buyer.id &&
        x.revision === result.revision,
    );
    if (
      v.outcome !== "presented" &&
      (prior?.outcome !== "presented" || prior.on > v.on)
    )
      throw new Hold("Record the buyer presentation first");
    await event(s.id, "buyer_decision", {
      buyer: buyer.id,
      revision: result.revision,
      subject: identity(s.facts),
      on: v.on,
      evidence: v.evidence,
      outcome: v.outcome,
    });
    return { status: "Buyer event recorded" };
  }
  if (action === "qualify") {
    if (reviewChanged(s.history, buyer.id, result.revision))
      throw new Hold("Rerun property review after changing site evidence");
    if (adverseReview(savedReviewFor(s.history, buyer.id, result.revision, Date.now(), Infinity)))
      throw new Hold("Resolve the adverse site or hazard evidence and run a new property review");
    if (
      !result.gate.pass ||
      result.reject.length ||
      v.revision !== result.revision ||
      v.confirmed !== true ||
      !reference(v.evidence) ||
      !reference(v.siteEvidence) ||
      !reference(v.complianceEvidence) ||
      v.permitted !== true ||
      !recent(v.permissionOn, 7)
    )
      throw new Hold(
        "Complete all gates and record current site and permitted-use review",
      );
    await event(s.id, "flow_review", {
      buyer: buyer.id,
      signature: result.revision,
      subject: identity(s.facts),
      index: v.index,
      policy: policyVersion,
      signal: result.gate.signal,
      price: s.facts.ask,
      costs: s.facts.costs,
      target: s.facts.target,
      reserve: s.facts.reserve,
      downsideNet: result.gate.downsideNet,
      lowerQuartile: s.market.range.lowCents,
      permissionOn: v.permissionOn,
      complianceEvidence: v.complianceEvidence,
      siteEvidence: v.siteEvidence,
      evidence: v.evidence,
    });
    if (s.status === "new" || s.status === "contacted")
      await updateLead({
        id: s.id,
        status: "qualified",
        notes: s.m.notes ?? "",
        followUpDate: s.followUp,
      });
    return { ok: true };
  }
  if (action === "facts") {
    const f = v.facts;
    if (v.revision !== fingerprint(s.facts))
      throw new Hold("Seller changed. Reload before saving facts.");
    if (
      !f ||
      (f.flCounty &&
        (f.state !== "FL" || !/^(1[1-9]|[2-6]\d|7[0-7])$/.test(f.flCounty))) ||
      (s.parcelId && f.state !== "FL" && f.county !== s.facts.county) ||
      (s.parcelId && (f.flCounty || "") !== (s.facts.flCounty || "")) ||
      !/^[A-Z]{2}$/.test(f.state) ||
      !/^\d{5}$|^$/.test(f.zip) ||
      typeof f.apn !== "string" ||
      typeof f.town !== "string" ||
      typeof f.section !== "string" ||
      typeof f.acres !== "number" ||
      !(f.acres > 0 && f.acres < 1e8) ||
      (f.partnerShareBps != null && (!Number.isSafeInteger(f.partnerShareBps) || f.partnerShareBps < 0 || f.partnerShareBps >= 10000)) ||
      (f.partnerShareBasis != null && !["gross_fee", "after_costs"].includes(f.partnerShareBasis)) ||
      ![f.ask, f.costs, f.target, f.reserve].every(
        (x) => x == null || (Number.isSafeInteger(x) && x >= 0 && x <= 1e11),
      ) ||
      (s.parcelId && (s.facts.apn !== f.apn || s.facts.state !== f.state))
    )
      throw new Hold(
        "Check state, ZIP, acreage, costs and saved parcel identity",
      );
    if (
      s.facts.intent &&
      (s.facts.apn !== f.apn.trim() ||
        s.facts.state !== f.state ||
        (s.facts.flCounty || "") !== (f.flCounty || "")) &&
      f.intent?.position &&
      f.intent.source === s.facts.intent.source
    )
      throw new Hold("Record new seller evidence for a changed parcel");
    const facts: Facts = {
      state: f.state,
      ...(f.flCounty ? { flCounty: f.flCounty } : {}),
      zip: f.zip,
      town: f.town.trim(),
      apn: get(f.apn, 300),
      section: f.section.trim(),
      acres: f.acres,
      ask: f.ask,
      costs: f.costs,
      ...(f.state !== "FL" && f.county ? { county: get(f.county, 100) } : {}),
      target: f.target,
      reserve: f.reserve,
      ...(f.partnerShareBps != null ? { partnerShareBps: f.partnerShareBps,
        partnerShareBasis: f.partnerShareBasis,
        partnerShareSource: f.partnerShareSource ? get(f.partnerShareSource, 1000) : undefined,
        partnerShareOn: f.partnerShareOn } : {}),
      costOn: f.costOn,
      costSource: f.costSource ? get(f.costSource, 1000) : undefined,
      listingStatus: f.listingStatus,
      listingCrossSource: f.listingCrossSource
        ? get(f.listingCrossSource, 1000)
        : undefined,
      parcelOn: typeof f.parcelOn === "string" ? f.parcelOn : undefined,
      source: get(f.source, 1000),
      ...(f.owner === true
        ? {
            ownerRecord: get(f.ownerRecord, 300),
            ownerCrossRecord: get(f.ownerCrossRecord, 300),
            ownerSource: get(f.ownerSource, 1000),
            ownerCrossSource: get(f.ownerCrossSource, 1000),
            ownerOn: f.ownerOn,
            ...(f.mailing
              ? {
                  mailing: {
                    firstName: get(f.mailing.firstName, 70),
                    lastName: get(f.mailing.lastName, 70),
                    street: get(f.mailing.street, 120),
                    city: get(f.mailing.city, 70),
                    state: get(f.mailing.state, 2).toUpperCase(),
                    zip: get(f.mailing.zip, 10),
                  },
                }
              : {}),
          }
        : {}),
      ...(f.offMarket === true
        ? { listingOn: f.listingOn, listingSource: get(f.listingSource, 1000) }
        : {}),
      offMarket: f.offMarket === true,
      owner: f.owner === true,
      checked: new Date().toISOString(),
    };
    facts.intent = recordIntent(f, s.facts);
    if (facts.owner && !ownerChecked(facts, s.name))
      throw new Hold(
        "Owner names must match this seller on two distinct current records",
      );
    if (
      facts.listingStatus &&
      !["clear", "listed", "pending", "hold", "expired", "unknown"].includes(
        facts.listingStatus,
      )
    )
      throw new Hold("Check listing status");
    if (
      facts.intent &&
      s.facts.intent &&
      identity(facts) !== identity(s.facts) &&
      facts.intent.source === s.facts.intent.source
    )
      throw new Hold("Record new evidence when changing parcel");
    if (facts.offMarket && facts.listingStatus !== "clear")
      throw new Hold(
        "A withdrawn, pending or expired listing does not establish availability",
      );
    if (facts.offMarket && !listingChecked(facts))
      throw new Hold(
        "Confirm a clear status and two distinct listing sources checked within seven days",
      );
    await saveFacts(s, facts);
    return { ok: true };
  }
  if (action === "identityRecord" || action === "identityReview") {
    if (!research || v.revision !== result.revision || result.reject.length)
      throw new Hold("Recheck parcel and ownership before recording evidence");
    if (action === "identityRecord") {
      if (!canManualResearch)
        throw new Hold("Verify the buyer, parcel, off-market status, comparable sales and ownership first");
      await saveIdentity(s, manualRecord(research, v, { dnc, addresses }));
    } else {
      await saveIdentity(s, reviewRecord(research, v));
    }
    return { ok: true };
  }
  if (action === "lookup") {
    if (
      !research ||
      !canLookup ||
      !s.facts.offMarket ||
      !s.facts.source ||
      !result.reviewId ||
      v.revision !== result.revision ||
      v.authorized !== true
    )
      throw new Hold(
        "Verify eligibility, recorded mailing address and permitted use before lookup",
      );
    // The authenticated evidence revision, never a submitted search string,
    // determines which person the service can query.
    return reserve(
      s.id,
      research.anchor,
      v.source,
      async () => {
        const fresh = await snapshot();
        const activeBox = fresh.buyers.find((x) => x.id === buyer.id)?.boxes[
          v.index
        ];
        const activeSeller = fresh.sellers.find((x) => x.id === s.id);
        if (
          !activeBox ||
          !activeSeller ||
          activeSeller.hasEmail ||
          activeSeller.hasPhone ||
          activeSeller.history.some((x) => x.action === "outreach_recorded") ||
          activeSeller.m.contact?.email ||
          fingerprint(activeBox) !== fingerprint(b) ||
          fingerprint(activeSeller.facts) !== fingerprint(s.facts)
        )
          return false;
        const plan = researchView(
          activeSeller,
          identity(activeSeller.facts),
          fresh,
        );
        if (
          !plan ||
          plan.anchor.key !== research.anchor.key ||
          plan.attempts !== v.attempts ||
          !plan.sources.includes(v.source)
        )
          throw new Hold(
            plan?.hold || "Reload and review the next approved source",
          );
        const live = evaluate(activeBox, activeSeller, buyer.id);
        return (
          live.reviewed &&
          !live.reject.length &&
          live.reviewId === result.reviewId &&
          live.gate.pass &&
          live.needs.every(
            (n) =>
              sourcedRequest(activeSeller.facts) &&
              n === "Confirm current seller interest and any quoted price",
          )
        );
      },
      {
        buyer: buyer.id,
        subject: identity(s.facts)!,
        reviewId: result.reviewId,
      },
    );
  }
  if (action === "sourcingCost") {
    if (
      !Number.isSafeInteger(v.cents) ||
      v.cents <= 0 ||
      v.cents > 1000000000 ||
      !reference(v.receipt)
    )
      throw new Hold("Record the sourcing expense and receipt");
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT pg_advisory_xact_lock(7721924)");
      const records = (
        await c.query(
          "SELECT id,payload FROM port_lead_activity WHERE action='sourcing_cost'",
        )
      ).rows;
      if (
        records.some(
          (x) =>
            clean(
              (decryptRecord(x.payload, "activity:" + x.id) as any).receipt,
            ) === clean(v.receipt),
        )
      )
        throw new Hold("Receipt already recorded");
      const id = randomUUID();
      await c.query(
        "INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES ($1,$2,'sourcing_cost',$3)",
        [
          id,
          s.id,
          encryptRecord(
            { receipt: v.receipt, cents: v.cents },
            "activity:" + id,
          ),
        ],
      );
      await c.query("COMMIT");
      return { status: "Sourcing expense recorded" };
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally {
      c.release();
    }
  }
  if (action === "contact") {
    if (
      v.doNotContact === true &&
      s.m.contact?.phone &&
      phone(v.phone) !== phone(s.m.contact.phone)
    )
      throw new Hold("Keep the existing number when recording opt-out");
    if (dnc.has(phone(v.phone)) || addresses.has(clean(v.email)))
      throw new Hold("Suppressed contact");
    return updateSellerContact({
      id: s.id,
      email: v.email,
      phone: v.phone,
      verified: v.verified,
      crossEmail: v.crossEmail,
      crossPhone: v.crossPhone,
      crossSource: v.crossSource,
      verifiedOn: v.verifiedOn,
      doNotContact: v.doNotContact,
      source: v.source,
    });
  }
  if (action === "economics") {
    if (
      !result.reviewed ||
      result.reject.length ||
      result.needs.some(
        (n) => n !== "Reconcile price and costs with the current record",
      )
    )
      throw new Hold("Complete parcel review for this buyer first");
    const ids = { sellerId: s.id, buyerId: buyer.id };
    const deal = validateDeal({ ...v, ...ids });
    if (
      !deal.sellerPrice ||
      deal.sellerPrice !== s.facts.ask ||
      deal.costs !== s.facts.costs ||
      !deal.buyerOffer ||
      deal.costs === null ||
      calculateSpread(deal)! <= 0 ||
      !b.budget ||
      deal.buyerOffer > Math.round(b.budget * 100) ||
      (b.strictBudget && deal.buyerOffer === Math.round(b.budget * 100)) ||
      (result.deal &&
        !["research", "offer_discussion", "contract_review"].includes(
          result.deal.stage,
        ))
    )
      throw new Hold(
        "Check recorded offer, buyer ceiling, costs and positive net",
      );
    const closing = get(v.closingDate),
      title = get(v.titleCompany, 120);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(closing) ||
      new Date(closing).toISOString().slice(0, 10) !== closing ||
      closing <= new Date().toISOString().slice(0, 10)
    )
      throw new Hold("Choose a future closing date");
    const current = strategy(b, s, deal.buyerOffer);
    const decision = s.history.find(
      (x) =>
        x.action === "buyer_decision" &&
        x.buyer === buyer.id &&
        x.revision === result.revision,
    );
    if (!current.pass && current.maxSeller != null)
      throw new Hold(
        "Written offer misses the downside target. Maximum seller price is $" +
          (current.maxSeller / 100).toFixed(2),
      );
    if (
      !current.pass ||
      !willing(s.facts) ||
      !result.reviewId ||
      !contactChecked(s.m.contact) ||
      !s.m.contact?.email ||
      v.revision !== result.revision ||
      v.operatorApproved !== true ||
      decision?.outcome !== "accepted" ||
      !recent(decision.on, 30) ||
      v.offerOn < decision.on
    )
      throw new Hold(
        "Require current seller, verified email, approved buyer response and downside target",
      );
    return saveDeal(
      deal,
      {
        policy: policyVersion,
        subject: identity(s.facts)!,
        revision: result.revision,
        index: v.index,
        reviewId: result.reviewId,
        decisionId: decision.eventId,
        titleCompany: title,
        closingDate: closing,
        offerRef: get(v.offerRef, 1000),
        offerOn: v.offerOn,
        offerExpires: v.offerExpires,
        assignmentRef: get(v.assignmentRef, 1000),
        legalRef: get(v.legalRef, 1000),
        funds: v.funds,
        upfront: v.upfront,
        proofOfFunds: get(v.proofOfFunds, 1000),
        partnerShare: { bps: s.facts.partnerShareBps!, basis: s.facts.partnerShareBasis! },
        partnerShareSource: s.facts.partnerShareSource!,
        partnerShareOn: s.facts.partnerShareOn!,
      },
      async () => {
        const snap = await snapshot(),
          again = snap.sellers.find((x) => x.id === s.id),
          box = snap.buyers.find((x) => x.id === buyer.id)?.boxes[v.index];
        if (
          !again ||
          !box ||
          !contactChecked(again.m.contact) ||
          again.history.find(
            (x) =>
              x.action === "buyer_decision" &&
              x.buyer === buyer.id &&
              x.revision === result.revision,
          )?.eventId !== decision.eventId
        )
          return false;
        const live = evaluate(box, again, buyer.id);
        return (
          live.reviewed &&
          live.reviewId === result.reviewId &&
          !live.reject.length &&
          live.revision === result.revision &&
          strategy(box, again, deal.buyerOffer!).pass
        );
      },
    );
  }
  if (action === "delivery" && delivery?.envelope) {
    const status = await deliveryStatus(delivery.state, delivery.envelope);
    return { status };
  }
  if (action === "draft" || action === "send") {
    if (delivery)
      throw new Hold("Delivery already reserved. Check DocuSign status.");
    const terms = termsFor(s, b, buyer.id, v);
    const evidence = get(v.evidence, 1200);
    const signature = fingerprint([
      terms,
      s.facts,
      b,
      result.deal,
      evidence,
      buyer.id,
      v.index,
    ]);
    if (action === "draft") {
      const id = randomUUID(),
        envelope = await draft(terms, id),
        revision = await verifyDraft(terms, envelope);
      await event(s.id, "flow_draft", {
        envelope,
        revision,
        terms,
        signature,
        buyer: buyer.id,
        evidence,
      });
      return { envelope };
    }
    if (
      !last ||
      last.signature !== signature ||
      v.approve !== last.envelope ||
      v.recipient !== terms.email ||
      process.env.PORT_DS_SEND !== "enabled" ||
      Date.now() - new Date(last.at).getTime() > 86400000
    )
      throw new Hold(
        "Review a current unchanged draft and confirm the recipient",
      );
    if ((await verifyDraft(terms, last.envelope)) !== last.revision)
      throw new Hold("DocuSign draft changed");
    const c = await pool.connect();
    const id = randomUUID(),
      record = {
        buyer: buyer.id,
        envelope: last.envelope,
        state: terms.state,
        signature,
        status: "Reserved · verify in DocuSign",
      };
    try {
      await c.query("BEGIN");
      await c.query(
        "SELECT id FROM port_inquiries WHERE id IN ($1,$2) ORDER BY id FOR UPDATE",
        [s.id, buyer.id],
      );
      if (
        (
          await c.query(
            "SELECT 1 FROM port_lead_activity WHERE inquiry_id=$1 AND (action='flow_send' OR id<>$2 AND created_at>=(SELECT created_at FROM port_lead_activity WHERE id=$2 AND inquiry_id=$1) AND action<>'apify_lookup')",
            [s.id, last.eventId],
          )
        ).rowCount
      )
        throw new Hold("Record changed or delivery already started");
      const fresh = await snapshot(),
        current = fresh.sellers.find((x) => x.id === s.id),
        box = fresh.buyers.find((x) => x.id === buyer.id)?.boxes[v.index];
      if (
        !current ||
        !box ||
        fingerprint([
          termsFor(current, box, buyer.id, v),
          current.facts,
          box,
          evaluate(box, current, buyer.id).deal,
          evidence,
          buyer.id,
          v.index,
        ]) !== signature
      )
        throw new Hold("Review changes before sending");
      await c.query(
        "INSERT INTO port_lead_activity(id,inquiry_id,action,payload) VALUES($1,$2,'flow_send',$3)",
        [id, s.id, encryptRecord(record, "activity:" + id)],
      );
      await c.query("COMMIT");
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally {
      c.release();
    }
    record.status = await send(terms, last.envelope);
    await pool.query("UPDATE port_lead_activity SET payload=$2 WHERE id=$1", [
      id,
      encryptRecord(record, "activity:" + id),
    ]);
    return { status: record.status };
  }
  throw new Hold("Unknown action");
}

// All legacy read surfaces must use the same live evidence as Acquisitions.
// Restrict the join to reviewed pairs. A paused buyer invalidates its contact shortcut.
export async function reviewableSellers() {
  const { buyers, sellers } = await snapshot();
  const index = new Map(buyers.map((b) => [b.id, b.boxes]));
  const ok = new Set<string>();
  for (const s of sellers) {
    if (
      !contactChecked(s.m.contact) ||
      s.history.some((x) => x.action === "outreach_recorded") ||
      s.m.deals?.some((d: any) =>
        [
          "under_contract",
          "title_review",
          "closing_scheduled",
          "closed",
        ].includes(d.stage),
      )
    )
      continue;
    for (const event of s.history) {
      if (event.action !== "flow_review" || event.policy !== policyVersion)
        continue;
      const box = index.get(event.buyer)?.[event.index];
      if (!box || event.signature !== evidenceRevision(box, s)) continue;
      const result = evaluate(box, s, event.buyer);
      if (
        result.reviewed &&
        !result.reject.length &&
        result.needs.every(
          (n) =>
            sourcedRequest(s.facts) &&
            n === "Confirm current seller interest and any quoted price",
        )
      ) {
        ok.add(s.id);
        break;
      }
    }
  }
  return ok;
}
