import {describe,it,expect} from "vitest";
import {assessReadiness,requirements,type Receipt} from "./readiness.js";
const receipts:Receipt[]=requirements.map(requirement=>({requirement,dealId:"fixture-deal",parcelId:"fixture-parcel",evidenceId:requirement,reviewedBy:"fixture-reviewer",reviewedAt:"2026-12-01",expiresAt:null,decision:"accepted"}));
const run=(r:Receipt[])=>assessReadiness({dealId:"fixture-deal",parcelId:"fixture-parcel",asOf:"2026-12-21",receipts:r});
describe("transaction readiness",()=>{
 it("never authorizes execution or revenue",()=>expect(run(receipts)).toMatchObject({contractReviewEvidenceComplete:true,closingReviewEvidenceComplete:true,executionAuthorized:false,earnedRevenue:false}));
 it("holds missing evidence",()=>expect(run([])).toMatchObject({contractReviewEvidenceComplete:false,closingReviewEvidenceComplete:false}));
 it("distinguishes contract and closing review",()=>expect(run(receipts.slice(0,6))).toMatchObject({contractReviewEvidenceComplete:true,closingReviewEvidenceComplete:false}));
 it("rejects duplicate receipts",()=>expect(run([...receipts,receipts[0]]).blocked).toContain("parcelIdentity"));
 it("rejects mismatched deals",()=>expect(run([{...receipts[0],dealId:"other"},...receipts.slice(1)]).blocked).toContain("parcelIdentity"));
 it("rejects expired evidence",()=>expect(run([{...receipts[0],expiresAt:"2026-12-20"},...receipts.slice(1)]).blocked).toContain("parcelIdentity"));
 it("rejects future review",()=>expect(run([{...receipts[0],reviewedAt:"2027-01-01"},...receipts.slice(1)]).blocked).toContain("parcelIdentity"));
 it("rejects pending decisions",()=>expect(run([{...receipts[0],decision:"pending"},...receipts.slice(1)]).blocked).toContain("parcelIdentity"));
});
