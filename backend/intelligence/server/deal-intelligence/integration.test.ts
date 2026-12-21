import {describe,it,expect} from "vitest";
import {evaluateResolved,evaluateAcquisitions,type AcquisitionResolvers,type TrustedResolvers,type ResolvedOffer} from "./integration.js";
import type {ParcelEvidence} from "../parcel-evidence.js";
const key={id:"fixture",parcelId:"p",buyerId:"b"},asOf="2026-12-21";
const unknown={status:"unknown"} as const;
const parcel={apn:"p",state:"IN",county:"fixture",acreage:unknown,zoning:unknown,legalAccess:unknown,utilities:unknown,floodHazard:unknown,wetlands:unknown} as ParcelEvidence;
const offer:ResolvedOffer={parcelId:"p",buyerId:"b",evidenceId:"fixture-offer",priceCents:5000000,expiresAt:"2027-01-01",status:"active"};
function adapters(o:ResolvedOffer|null=offer):TrustedResolvers{return {
 qualification:async()=>({parcelId:"p",parcel,findings:{}}),
 subject:async()=>({parcelId:"p",marketId:"m",useClass:"residential",acres:1,asOf}),
 sales:async()=>[],
 scenario:async()=>({parcelId:"p",buyerId:"b",buyerPriceCents:9999999,buyerPriceBasis:"written_offer",buyerOfferEvidenceId:"untrusted",sellerOfferCents:3000000,closingCents:0,diligenceCents:0,otherCents:0,earnestCents:0,targetNetCents:1000000,reserveCents:0}),
 offer:async()=>o
};}
describe("trusted integration boundary",()=>{
 it("uses resolved offer price instead of scenario assertion",async()=>{const r=await evaluateResolved([key],asOf,adapters());expect(r.ranked[0].financial.grossSpreadCents).toBe(2000000);expect(r.ranked[0].documented).toBe(true);});
 it.each([null,{...offer,status:"withdrawn" as const},{...offer,expiresAt:asOf},{...offer,buyerId:"other"},{...offer,parcelId:"other"}])("rejects unsupported offer %j",async o=>{const r=await evaluateResolved([key],asOf,adapters(o));expect(r.ranked[0].documented).toBe(false);expect(r.ranked[0].financial.grossSpreadCents).toBeNull();});
 it("isolates resolver failures",async()=>{const a=adapters();a.sales=async()=>{throw Error("fixture failure");};const r=await evaluateResolved([key],asOf,a);expect(r.ranked).toHaveLength(0);expect(r.unavailable).toHaveLength(1);});
 it("rejects duplicate request identity",async()=>{await expect(evaluateResolved([key,key],asOf,adapters())).rejects.toThrow();});
 it("rejects oversized batches",async()=>{await expect(evaluateResolved(Array.from({length:101},(_,i)=>({...key,id:String(i)})),asOf,adapters())).rejects.toThrow();});
});

const policy={enabled:new Set<never>(),downsideBps:1000,extraCostCents:0};
function acquisitionAdapters(o:ResolvedOffer|null=offer):AcquisitionResolvers{return {...adapters(o),geometry:async()=>null,criteria:async()=>({buyerId:"b",parcelId:"p",evidenceId:"fixture-criteria",status:"criteria_match"})};}
describe("unified acquisition resolver",()=>{
 it("calculates resolved offer economics but blocks incomplete property and comps",async()=>{const x=await evaluateAcquisitions([key],asOf,acquisitionAdapters(),policy);expect(x.reviews[0].review).toMatchObject({status:"research_required",recommendedOfferCents:null,financial:{base:{grossSpreadCents:2000000}},valuation:{range:null}});});
 it("strips unsupported written prices",async()=>{const x=await evaluateAcquisitions([key],asOf,acquisitionAdapters(null),policy);expect(x.reviews[0].review.financial.base.grossSpreadCents).toBeNull();});
 it("rejects cross buyer criteria",async()=>{const a=acquisitionAdapters();a.criteria=async()=>({buyerId:"other",parcelId:"p",evidenceId:"x",status:"criteria_match"});const x=await evaluateAcquisitions([key],asOf,a,policy);expect(x.reviews[0].review.reasons).toContain("Buyer criteria not established");});
 it("isolates missing canonical records",async()=>{const a=acquisitionAdapters();a.qualification=async()=>null;const x=await evaluateAcquisitions([key],asOf,a,policy);expect(x.reviews).toHaveLength(0);expect(x.unavailable).toHaveLength(1);});
});
