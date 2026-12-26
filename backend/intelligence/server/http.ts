import {parallelConfigured,runParallelResearch,ResearchInputError,ResearchUnavailable,ResearchProviderError} from "./parallel-research.js";
import { beginOAuth, finishOAuth, disconnectOAuth, McpError } from "./propsignal-mcp.js";
import { dashboard as propDashboard, syncMarket, removeMarket, parseMarket, PropSignalError, pollMarkets, linkParcel } from "./propsignal.js";
import { deploymentStatus,releaseHealth } from "./release-health.js";
import {pipeline,reviewableSellers} from "./pipeline.js";
import {Hold,reconcile} from "./lookup.js";
import {validRequest,reviewAllowed} from "./admin-security.js";
import {createHash} from "node:crypto";
import {encryptRecord, decryptRecord} from "./encryption.js";
import { pool } from "../db/index.js";
import { reviewList } from "./list-review.js";
import {handleQualificationReview} from "./deal-intelligence/production-review.js";
import {probeFlorida} from "./florida-query.js";
import {saveFloridaCandidate} from "./florida-candidates.js";
import {queryIndiana} from "./indiana-query.js";
import {saveIndianaCandidate} from "./indiana-candidates.js";
import {recordOutreach,OutreachInputError} from "./outreach-history.js";
import {queueEmailDraft,cancelEmailDraft,EmailReviewError} from "./email-review.js";
import {revenueSummary} from "./revenue-summary.js";
import {saveDeal,updateTransaction,DealInputError} from "./deal-engine.js";
import {saveBuyer,listBuyerIntelligence,BuyerInputError} from "./buyer-intelligence.js";
import {saveMassachusettsCandidate,listParcelCandidates,CandidateInputError} from "./parcel-candidates.js";
import { getMunicipalities } from "./massachusetts-crosswalk.js";
import { queryMassachusetts } from "./massachusetts-query.js";
import { NATIONAL_COVERAGE } from "./national-coverage.js";
import { updateLead, listLeadActivity, updateSellerContact, LeadInputError } from "./lead-management.js";
import { beginEnrollment, finishEnrollment } from "./enrollment.js";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { authorizeInquiry, storeInquiry, listInquiries } from "./inquiries.js";
import { createServer } from "node:http";
import { beginLogin, finishLogin, requireSession, revokeSession } from "./auth.js";
import { readOperationalData } from "./read-model.js";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";

const origin = "https://nationwideport.com";
const cookie = "__Host-port_admin";
const cookieAttrs = "Path=/; Secure; HttpOnly; SameSite=Strict";
// Session-scoped, encrypted working drafts. Never stored in browser storage.
const buyerDrafts = new Map<string, { payload: string | null; revision: number; expires: number }>();
const draftLifetime = 15 * 60 * 1000;
function validBuyerDraft(value: any) {
  if (!value || typeof value !== "object") return false;
  const fields: Record<string, number> = { text:12000, name:150, reference:1000, date:10 };
  if (!Object.entries(fields).every(([k,n]) => typeof value[k] === "string" && value[k].length <= n)) return false;
  if (value.preview == null) return true;
  const p = value.preview;
  if (!Number.isFinite(p.tokenCount) || !Number.isFinite(p.tokenLimit) || typeof p.tokenizer !== "string" ||
      p.tokenizer.length > 100 || !Array.isArray(p.drafts) || p.drafts.length > 30) return false;
  return p.drafts.every((d: any) => d && typeof d === "object" &&
    ["area","town","state","flCounty","zip","minAcres","maxAcres","budget","section","excludedSections","notes"]
      .every(k => typeof d[k] === "string" && d[k].length <= (k === "notes" ? 2000 : k === "excludedSections" ? 500 : 120)) &&
    typeof d.strictBudget === "boolean" && typeof d.blocked === "boolean" &&
    Array.isArray(d.issues) && d.issues.length <= 30 && d.issues.every((x: unknown) => typeof x === "string" && x.length <= 500));
}
const attempts = new Map<string, { count: number; until: number }>();
const cleanup = setInterval(() => { for (const [key, value] of attempts) if (value.until < Date.now()) attempts.delete(key); }, 60000);
cleanup.unref();
const draftCleanup = setInterval(() => {
  for (const [key, draft] of buyerDrafts) if (draft.expires <= Date.now()) buyerDrafts.delete(key);
}, 60000);
draftCleanup.unref();

const server = createServer(async (req, res) => {
  res.setHeader("Cross-Origin-Resource-Policy","same-origin");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Content-Security-Policy","default-src 'none'; frame-ancestors 'none'; sandbox");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Type", "application/json");
  const reply = (status: number, body: unknown) => { res.statusCode = status; res.end(JSON.stringify(body)); };
  const path = req.url?.split("?")[0];
  const session = (req.headers.cookie || "").split(";").map(x => x.trim()).find(x => x.startsWith(cookie + "="))?.slice(cookie.length + 1) || "";
  try {
    if (path==="/internal/release/ready" && req.method==="GET"){
      if (!authorizeInquiry(req.headers.authorization || ""))return reply(401,{error:"Unauthorized"});
      return reply(200,await releaseHealth());
    }
    if (path === "/internal/inquiries/health" && req.method === "GET") {
      if (!authorizeInquiry(req.headers.authorization || "")) return reply(401,{error:"Unauthorized"});
      await readOperationalData("status");
      return reply(200,{ok:true});
    }
    if (path === "/internal/inquiries" && req.method === "POST") {
      if (!authorizeInquiry(req.headers.authorization || "")) return reply(401,{error:"Unauthorized"});
      let raw=""; for await (const chunk of req) {raw+=chunk.toString();if(Buffer.byteLength(raw)>16384)return reply(413,{error:"Too large"});}
      return reply(201,await storeInquiry(JSON.parse(raw)));
    }
    // OAuth redirects are cross-site and cannot carry the Strict session cookie.
    // A single-use state binds the callback to the still-valid initiating session.
    if (path === "/api/admin/propsignal/oauth/callback" && req.method === "GET") {
      try {
        await finishOAuth(new URL(req.url || "/", origin).searchParams);
        res.statusCode = 303; res.setHeader("Location", "/private/admin.html"); res.end(); return;
      } catch (e) {
        return reply(e instanceof McpError ? e.status : 400, { error: "PropSignal connection failed. Return to PORT and reconnect." });
      }
    }
    if(path?.startsWith("/api/admin/") && !validRequest(req.headers,req.method)) return reply(403,{error:"Forbidden"});
    if (req.method === "POST") {
      if (req.headers.origin !== origin || req.headers["content-type"]?.split(";")[0] !== "application/json") return reply(403, { error: "Forbidden" });
    }
    if (["/api/admin/login/options", "/api/admin/login/verify", "/api/admin/enroll/options", "/api/admin/enroll/verify"].includes(path || "")) {
      if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
      // Global ceiling for a single-admin service; nginx must additionally rate-limit per IP.
      const key = "login";
      let limit = attempts.get(key);
      if (!limit || limit.until < Date.now()) { limit = { count: 0, until: Date.now() + 60000 }; attempts.set(key, limit); }
      if (++limit.count > 30) return reply(429, { error: "Try again later" });
      if (path === "/api/admin/login/options") return reply(200, await beginLogin());
      let raw = "";
      for await (const chunk of req) { raw += chunk.toString(); if (Buffer.byteLength(raw) > 32768) return reply(413, { error: "Request too large" }); }
      const body = JSON.parse(raw) as { secret: string; attempt: string; response: AuthenticationResponseJSON };
      if (path === "/api/admin/enroll/options") return reply(200, await beginEnrollment(body.secret));
      if (path === "/api/admin/enroll/verify") {
        if (typeof body.attempt !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(body.attempt) || !body.response) return reply(400, { error: "Invalid request" });
        await finishEnrollment(body.secret, body.attempt, body.response as unknown as RegistrationResponseJSON);
        return reply(200, { ok: true });
      }
      if (typeof body.attempt !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(body.attempt) || !body.response) return reply(400, { error: "Invalid request" });
      const issued = await finishLogin(body.attempt, body.response);
      res.setHeader("Set-Cookie", cookie + "=" + issued + "; Max-Age=28800; " + cookieAttrs);
      return reply(200, { ok: true });
    }
    try { await requireSession(session); } catch { return reply(401, { error: "Unauthorized" }); }
    if (path === "/api/admin/web-research" && req.method === "GET")
      return reply(200, {configured: parallelConfigured(), responsesApproved: process.env.PORT_PARALLEL_RESPONSES_APPROVED === "true"});
    if (path === "/api/admin/web-research" && req.method === "POST") {
      if (!parallelConfigured()) return reply(503, {error: "Research awaiting activation"});
      const key = "parallel-research";
      let limit = attempts.get(key);
      if (!limit || limit.until < Date.now()) { limit = {count: 0, until: Date.now() + 60000}; attempts.set(key, limit); }
      if (++limit.count > 6) return reply(429, {error: "Try again later"});
      let raw = "";
      for await (const chunk of req) {
        raw += chunk.toString();
        if (Buffer.byteLength(raw) > 16384) return reply(413, {error: "Request too large"});
      }
      try { return reply(200, await runParallelResearch(JSON.parse(raw))); }
      catch (error) {
        if (error instanceof ResearchInputError || error instanceof SyntaxError) return reply(400, {error: "Invalid research request"});
        if (error instanceof ResearchUnavailable) return reply(503, {error: "Research awaiting activation"});
        if (error instanceof ResearchProviderError) return reply(error.status === 429 ? 429 : 503, {error: "Research unavailable"});
        throw error;
      }
    }

    if (path === "/api/admin/propsignal/oauth/start" || path === "/api/admin/propsignal/oauth/disconnect") {
      if (req.method !== "POST" || req.url !== path) return reply(400, { error: "Use POST without parameters" });
      let raw = "";
      for await (const chunk of req) {
        raw += chunk.toString();
        if (Buffer.byteLength(raw) > 16) return reply(413, { error: "Too large" });
      }
      if (raw.trim() !== "{}") return reply(400, { error: "No parameters accepted" });
      try {
        if (path.endsWith("/start")) return reply(200, await beginOAuth(session));
        await disconnectOAuth(); return reply(200, { ok: true });
      } catch (e) {
        if (e instanceof McpError) return reply(e.status, { error: e.message });
        throw e;
      }
    }
    if (path === "/api/admin/propsignal") {
      if (req.url !== path) return reply(400, { error: "No query parameters accepted" });
      try {
        if (req.method === "GET") return reply(200, await propDashboard());
        if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
        let raw = "";
        for await (const chunk of req) {
          raw += chunk.toString();
          if (Buffer.byteLength(raw) > 1024) return reply(413, { error: "Request too large" });
        }
        const body = JSON.parse(raw);
        const market = parseMarket(body?.market);
        if (body?.action === "sync") return reply(200, await syncMarket(market));
        if (body?.action === "remove") return reply(200, await removeMarket(market));
        if (body?.action === "link" && body?.reviewed === true) return reply(200, await linkParcel(market, body.propertyId, body.parcelId));
        return reply(400, { error: "Unknown action" });
      } catch (error) {
        if (error instanceof PropSignalError || error instanceof McpError) return reply(error.status, { error: error.message });
        if (error instanceof SyntaxError) return reply(400, { error: "Invalid JSON" });
        throw error;
      }
    }
    if(req.url==="/api/admin/connections" && req.method==="POST"){
      const { connectionAudit } = await import("./connection-audit.js");
      const report = await connectionAudit();
      try{await requireSession(session)}catch{return reply(401,{error:"Unauthorized"})}
      return reply(200,report);
    }
    if(req.url==="/api/admin/release" && req.method==="GET"){
      const state=await deploymentStatus();
      try{await requireSession(session)}catch{return reply(401,{error:"Unauthorized"})}
      return reply(200,state);
    }
    if(path==="/api/admin/buyer-model/status" || path==="/api/admin/buyer-model/review" ||
      /^\/api\/admin\/buyer-model\/jobs\/[a-f0-9]{48}$/.test(path || "")){
      if(req.url!==path)return reply(400,{error:"Query parameters are not accepted"});
      const {modelStatus,startModelReview,modelJob}=await import("./buyer-model.js");
      const owner=createHash("sha256").update(session).digest("hex");
      if(path==="/api/admin/buyer-model/status" && req.method==="GET")return reply(200,modelStatus());
      if(path?.startsWith("/api/admin/buyer-model/jobs/") && req.method==="GET"){
        const job=modelJob(path.split("/").at(-1)!,owner);
        return job?reply(200,job):reply(404,{error:"Model review expired"});
      }
      if(path!=="/api/admin/buyer-model/review" || req.method!=="POST")return reply(405,{error:"Method not allowed"});
      let raw="";for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>32768)return reply(413,{error:"Text too large"});}
      try{return reply(202,startModelReview(JSON.parse(raw)?.text,owner));}
      catch(e){return reply(400,{error:e instanceof Error?e.message:"Model review unavailable"});}
    }
    if (path === "/api/admin/buyer-draft") {
      if (req.url !== path) return reply(400, {error:"Invalid request"});
      const owner = createHash("sha256").update(session).digest("hex");
      const context = "buyer-draft:" + owner;
      let prior = buyerDrafts.get(owner);
      if (prior && prior.expires <= Date.now()) { buyerDrafts.delete(owner); prior = undefined; }
      if (req.method === "GET") return reply(200, {
        draft: prior?.payload ? decryptRecord(prior.payload, context) : null,
        revision: prior?.revision ?? 0,
      });
      if (req.method !== "POST") return reply(405, {error:"Method not allowed"});
      const chunks: Buffer[] = []; let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 60000) return reply(413, {error:"Draft too large"});
        chunks.push(chunk);
      }
      let body: any;
      try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
      catch { return reply(400, {error:"Invalid draft"}); }
      if (!body || !Number.isSafeInteger(body.revision) || Math.abs(body.revision - Date.now()) > 600000 ||
          !(body.draft === null || validBuyerDraft(body.draft))) return reply(400, {error:"Invalid draft"});
      prior = buyerDrafts.get(owner);
      if (prior && body.revision <= prior.revision) return reply(200, {ok:true});
      if (!prior && buyerDrafts.size >= 128) return reply(503, {error:"Draft storage unavailable"});
      buyerDrafts.set(owner, {payload:body.draft === null ? null : encryptRecord(body.draft, context),
        revision:body.revision, expires:Date.now() + draftLifetime});
      return reply(200, {ok:true});
    }
    if(path==="/api/admin/buyer-text/preview"){
      if(req.method!=="POST" || req.url!==path)return reply(400,{error:"Use POST without query parameters"});
      const key="buyer-text:"+createHash("sha256").update(session).digest("hex");
      let limit=attempts.get(key);
      if(!limit||limit.until<Date.now()){limit={count:0,until:Date.now()+60000};attempts.set(key,limit);}
      if(++limit.count>20)return reply(429,{error:"Wait before trying again"});
      const chunks:Buffer[]=[];let bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>32768)return reply(413,{error:"Text too large"});chunks.push(chunk);}
      const raw=Buffer.concat(chunks).toString("utf8");
      try{
        const {previewBuyerText,BuyerTextError}=await import("./buyer-text.js");
        try{
          const result=previewBuyerText(JSON.parse(raw)?.text);
          try{await requireSession(session)}catch{return reply(401,{error:"Unauthorized"})}
          return reply(200,result);
        }catch(e){
          if(e instanceof BuyerTextError || e instanceof SyntaxError)return reply(400,{error:e instanceof BuyerTextError?e.message:"Invalid text"});
          throw e;
        }
      }catch{ return reply(503,{error:"Buyer tokenizer unavailable. Retry later."}); }
    }
    if(path==="/api/admin/pipeline"){
      if(req.method!=="POST"||req.url!==path)return reply(400,{error:"Use POST without query parameters"});
      const buffers:Buffer[]=[];let bytes=0;
      for await(const chunk of req){bytes+=chunk.length;if(bytes>32768)return reply(413,{error:"Split input below 32 KB"});buffers.push(chunk)}
      try{
        const data=await pipeline(JSON.parse(Buffer.concat(buffers).toString("utf8")));
        try{await requireSession(session)}catch{return reply(401,{error:"Unauthorized"})}
        return reply(200,data);
      }catch(error){
        if(error instanceof Hold)return reply(409,{error:error.message});
        if(error instanceof SyntaxError||error instanceof DealInputError||error instanceof LeadInputError||error instanceof CandidateInputError)return reply(400,{error:"Check supplied fields and source evidence"});
        throw error;
      }
    }
    if (path === "/api/admin/list-review") {
      if (req.method !== "POST") return reply(405,{error:"Method not allowed"});
      if (req.url !== path) return reply(400,{error:"No parameters accepted"});
      let body="";
      for await(const chunk of req){ body+=chunk.toString(); if(body.length>16)return reply(413,{error:"Too large"}); }
      if(body.trim()!=="{}")return reply(400,{error:"No parameters accepted"});
      if(!reviewAllowed(createHash("sha256").update(session).digest("hex"))){
        res.setHeader("Retry-After","15");
        return reply(429,{error:"Wait before refreshing"});
      }
      // A single snapshot covers changed contacts and opt-outs, including archived sellers.
      const client=await pool.connect();
      let report:ReturnType<typeof reviewList>;
      try{
        await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
        await client.query("SET LOCAL statement_timeout = '4s'");
        const result=await client.query("SELECT id,lead_status,management_payload,CASE WHEN lead_status IN ('qualified','matched') THEN payload END AS payload FROM port_inquiries WHERE role='landowner' ORDER BY updated_at DESC,id LIMIT 5001");
        const history=await client.query("SELECT a.id,a.inquiry_id,a.action,a.payload FROM port_lead_activity a JOIN port_inquiries i ON i.id=a.inquiry_id WHERE i.role='landowner' AND a.action IN ('contact_updated','outreach_recorded') LIMIT 10001");
        if(result.rows.length>5000 || history.rows.length>10000)throw Error("Review capacity exceeded");
        const cleared=await reviewableSellers();
        report=reviewList(result.rows,history.rows,cleared);
        await client.query("COMMIT");
      }catch(error){await client.query("ROLLBACK");throw error}
      finally{client.release()}
      try{await requireSession(session)}catch{return reply(401,{error:"Unauthorized"})}
      console.info("admin.list-review",{shown:report.items.length,held:report.held});
      return reply(200,report);
    }
    if (path === "/api/admin/logout" && req.method === "POST") {
      await revokeSession(session);
      res.setHeader("Set-Cookie", cookie + "=; Max-Age=0; " + cookieAttrs);
      return reply(200, { ok: true });
    }

    if ((path === "/api/admin/email-review" || path === "/api/admin/email-review/cancel") && req.method === "POST") {
      if (req.url !== path) return reply(400, {error:"Invalid request"});
      let raw = "";
      for await (const chunk of req) {
        raw += chunk.toString();
        if (Buffer.byteLength(raw) > 16384) return reply(413, {error:"Request too large"});
      }
      try {
        const input = JSON.parse(raw);
        return reply(200, path.endsWith("/cancel") ? await cancelEmailDraft(input) : await queueEmailDraft(input));
      } catch (e) {
        if (e instanceof EmailReviewError || e instanceof SyntaxError)
          return reply(400, {error:"Draft rejected. Check contact evidence, restrictions and existing drafts."});
        throw e;
      }
    }
    if(path==="/api/admin/outreach"&&req.method==="POST"){
      let raw="";for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>8192)return reply(413,{error:"Too large"});}
      try{return reply(200,await recordOutreach(JSON.parse(raw)));}catch(e){if(e instanceof OutreachInputError||e instanceof SyntaxError)return reply(400,{error:"Invalid outreach record or restricted contact"});throw e;}
    }
    if(path==="/api/admin/revenue-summary"&&req.method==="GET")return reply(200,await revenueSummary());
    if(path==="/api/admin/transactions"&&req.method==="POST"){
      let raw="";for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>8192)return reply(413,{error:"Too large"});}
      try{return reply(200,await updateTransaction(JSON.parse(raw)));}catch(e){if(e instanceof DealInputError||e instanceof SyntaxError)return reply(400,{error:e instanceof DealInputError&&e.message?e.message:"Invalid transaction update"});throw e;}
    }
    if(path==="/api/admin/deals"&&req.method==="POST"){
      let raw="";for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>8192)return reply(413,{error:"Too large"});}
      try{return reply(200,await saveDeal(JSON.parse(raw)));}catch(e){if(e instanceof DealInputError||e instanceof SyntaxError)return reply(400,{error:"Invalid deal or unavailable parties"});throw e;}
    }
    if(path==="/api/admin/buyer-intelligence"&&req.method==="GET")return reply(200,await listBuyerIntelligence());
    if(path==="/api/admin/buyer-intelligence"&&req.method==="POST"){
      let raw="";for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>8192)return reply(413,{error:"Too large"});}
      try{return reply(201,await saveBuyer(JSON.parse(raw)));}catch(e){if(e instanceof BuyerInputError||e instanceof SyntaxError)return reply(400,{error:"Invalid buyer criteria"});throw e;}
    }
    if(path==="/api/admin/leads/contact"&&req.method==="POST"){
      let raw="";for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>8192)return reply(413,{error:"Too large"});}
      try{const result=await updateSellerContact(JSON.parse(raw));return result?reply(200,result):reply(404,{error:"Seller not found"});}catch(e){if(e instanceof LeadInputError||e instanceof SyntaxError)return reply(400,{error:"Invalid contact"});throw e;}
    }
    if (path === "/api/admin/leads/update" && req.method === "POST") {
      let raw = "";
      for await (const chunk of req) {
        raw += chunk.toString();
        if (Buffer.byteLength(raw) > 65536)
          return reply(413,{error:"Request too large"});
      }
      try {
        const result = await updateLead(JSON.parse(raw));
        return result ? reply(200,result) :
          reply(404,{error:"Lead not found"});
      } catch(error) {
        if(error instanceof LeadInputError || error instanceof SyntaxError)
          return reply(400,{error:"Invalid lead update"});
        throw error;
      }
    }

    const activity = path?.match(/^[/]api[/]admin[/]leads[/]([a-fA-F0-9-]{36})[/]activity$/);
    if(activity && req.method === "GET") {
      try {
        return reply(200,await listLeadActivity(activity[1]));
      } catch(error) {
        if(error instanceof LeadInputError)
          return reply(400,{error:"Invalid lead ID"});
        throw error;
      }
    }

    if(path === "/api/admin/discovery/in" && req.method === "GET"){
      if(process.env.PORT_ENABLE_IN_DISCOVERY!=="true")return reply(503,{error:"Source awaiting activation"});
      const params=new URL(req.url||"/",origin).searchParams;
      const county=params.get("county")||"", offset=params.get("offset")||"0";
      if(!/^18\\d{3}$/.test(county)||Number(county.slice(2))<1||Number(county.slice(2))>183||Number(county.slice(2))%2!==1||!/^\\d{1,6}$/.test(offset))return reply(400,{error:"Invalid county or offset"});
      const key="in-discovery";let limit=attempts.get(key);
      if(!limit||limit.until<Date.now()){limit={count:0,until:Date.now()+60000};attempts.set(key,limit);}
      if(++limit.count>6)return reply(429,{error:"Try again later"});
      return reply(200,{state:"IN",datasetYear:2025,...await queryIndiana(county,Number(offset),fetch,undefined,true,true)});
    }
    if(path === "/api/admin/discovery/in/save" && req.method === "POST"){
      if(process.env.PORT_ENABLE_IN_DISCOVERY!=="true")return reply(503,{error:"Source awaiting activation"});
      const key="parcel-save";let limit=attempts.get(key);
      if(!limit||limit.until<Date.now()){limit={count:0,until:Date.now()+60000};attempts.set(key,limit);}
      if(++limit.count>6)return reply(429,{error:"Try again later"});
      let raw="";for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>4096)return reply(413,{error:"Request too large"});}
      let d;try{d=JSON.parse(raw);}catch{return reply(400,{error:"Invalid JSON"});}
      if(!d||typeof d.countyFips!=="string"||!/^18\\d{3}$/.test(d.countyFips)||Number(d.countyFips.slice(2))<1||Number(d.countyFips.slice(2))>183||Number(d.countyFips.slice(2))%2!==1||typeof d.assessmentId!=="string"||!d.assessmentId.trim()||d.assessmentId.length>300)return reply(400,{error:"Invalid parcel identity"});
      return reply(200,await saveIndianaCandidate(d.countyFips,d.assessmentId));
    }
    if(path === "/api/admin/discovery/fl" && req.method === "GET"){
      if(process.env.PORT_ENABLE_FL_DISCOVERY!=="true")return reply(503,{error:"Source awaiting activation"});
      const params=new URL(req.url||"/",origin).searchParams;
      const county=params.get("county")||"",offset=params.get("offset")||"0";
      if(!/^\d{2}$/.test(county)||Number(county)<11||Number(county)>77||!/^\d{1,6}$/.test(offset))return reply(400,{error:"Invalid county or offset"});
      const key="fl-discovery";let limit=attempts.get(key);
      if(!limit||limit.until<Date.now()){limit={count:0,until:Date.now()+60000};attempts.set(key,limit);}
      if(++limit.count>6)return reply(429,{error:"Try again later"});
      return reply(200,{state:"FL",...await probeFlorida(fetch,Number(offset),Number(county))});
    }
    if(path === "/api/admin/discovery/fl/save" && req.method === "POST"){
      if(process.env.PORT_ENABLE_FL_DISCOVERY!=="true")return reply(503,{error:"Source awaiting activation"});
      const key="parcel-save";let limit=attempts.get(key);
      if(!limit||limit.until<Date.now()){limit={count:0,until:Date.now()+60000};attempts.set(key,limit);}
      if(++limit.count>6)return reply(429,{error:"Try again later"});
      let raw="";for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>4096)return reply(413,{error:"Request too large"});}
      let d;try{d=JSON.parse(raw);}catch{return reply(400,{error:"Invalid JSON"});}
      if(!d||!Number.isInteger(d.county)||d.county<11||d.county>77||typeof d.parcelId!=="string"||!d.parcelId.trim()||d.parcelId.length>300)return reply(400,{error:"Invalid parcel identity"});
      return reply(200,await saveFloridaCandidate(d.county,d.parcelId));
    }
    if(path === "/api/admin/discovery/ma/municipalities" && req.method === "GET") return reply(200,{municipalities:await getMunicipalities()});
    if(path === "/api/admin/discovery/ma" && req.method === "GET") {
      if(process.env.PORT_ENABLE_MA_DISCOVERY !== "true") return reply(503,{error:"Source awaiting activation"});
      const town = new URL(req.url || "/",origin).searchParams.get("town");
      if(!town || !/^[0-9]{1,3}$/.test(town) || Number(town)<1 || Number(town)>351) return reply(400,{error:"Invalid town ID"});
      const key="ma-discovery";
      let limit=attempts.get(key);
      if(!limit || limit.until<Date.now()){limit={count:0,until:Date.now()+60000};attempts.set(key,limit);}
      if(++limit.count>6)return reply(429,{error:"Try again later"});
      const jurisdictions=await getMunicipalities();
      const jurisdiction=jurisdictions.find(x=>x.townId===Number(town));
      if(!jurisdiction)return reply(503,{error:"Jurisdiction unavailable"});
      return reply(200,{state:"MA",jurisdiction,records:await queryMassachusetts(Number(town)),buildabilityVerified:false});
    }
    const qualificationMatch=path?.match(/^[/]api[/]admin[/]parcel-candidates[/]([a-fA-F0-9-]{36})[/]qualification$/);
    if(qualificationMatch&&req.method==="POST"){
      if(process.env.PORT_ENABLE_DEAL_REVIEW!=="true")return reply(503,{error:"Qualification awaiting activation"});
      let raw="";for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>256)return reply(413,{error:"Request too large"});}
      let selection: {buyer:string;index:number}|undefined;
      try {
        const value=JSON.parse(raw);
        if(!value || typeof value!=="object" || Array.isArray(value))throw Error();
        if(Object.keys(value).length){
          if(Object.keys(value).length!==2 || typeof value.buyer!=="string" || typeof value.index!=="number")throw Error();
          selection={buyer:value.buyer,index:value.index};
        }
      } catch {return reply(400,{error:"Only a saved buyer selection is accepted"});}
      const result=await handleQualificationReview(session,qualificationMatch[1],selection);
      return reply(result.status,result.body);
    }
    if((path === "/api/admin/parcel-candidates" || path === "/api/admin/properties") && req.method === "GET") return reply(200,await listParcelCandidates());
    if(path === "/api/admin/parcel-candidates" && req.method === "POST"){
      const key="parcel-save";let limit=attempts.get(key);
      if(!limit||limit.until<Date.now()){limit={count:0,until:Date.now()+60000};attempts.set(key,limit);}
      if(++limit.count>6)return reply(429,{error:"Try again later"});
      let raw="";for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>4096)return reply(413,{error:"Request too large"});}
      try{return reply(200,await saveMassachusettsCandidate(JSON.parse(raw)));}
      catch(error){if(error instanceof CandidateInputError||error instanceof SyntaxError)return reply(400,{error:"Invalid or unavailable parcel"});throw error;}
    }
    if(/^[/]api[/]admin[/]parcel-candidates[/][a-fA-F0-9-]{36}[/](seller|owner)$/.test(path||""))
      return reply(409,{error:"Use Find parcels to record a fresh listing check first"});
    if(path === "/api/admin/coverage" && req.method === "GET") return reply(200, {states:NATIONAL_COVERAGE});
    if(path === "/api/admin/inquiries" && req.method === "GET") return reply(200,await listInquiries());
    const match = path?.match(/^\/api\/admin\/(status|properties|buyers|opportunities|revenue|automations)$/);
    if (match && req.method === "GET") return reply(200, await readOperationalData(match[1]));
    return reply(404, { error: "Not found" });
  } catch {
    return reply(503, { error: "Request could not be completed" });
  }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(8788, "127.0.0.1");

setInterval(()=>{void reconcile().catch(()=>console.warn('Lookup reconciliation unavailable'))},60000).unref();

setInterval(() => { void pollMarkets().catch(() => console.warn("PropSignal polling unavailable")); }, 60 * 60000).unref();


