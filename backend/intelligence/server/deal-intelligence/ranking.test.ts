import {describe,it,expect} from "vitest";
import {rankOpportunities,type Opportunity} from "./ranking.js";
import {checks,type Finding} from "./qualification.js";
import type {ParcelEvidence} from "../parcel-evidence.js";
const unknown={status:"unknown"} as const;
const parcel={apn:"fixture",state:"IN",county:"fixture",acreage:unknown,zoning:unknown,legalAccess:unknown,utilities:unknown,floodHazard:unknown,wetlands:unknown} as ParcelEvidence;
const finding:Finding={status:"verified",outcome:"pass",sourceUrl:"https://example.invalid",retrievedAt:"2026-10-01",note:"Synthetic fixture"};
function opportunity(id:string):Opportunity{return {id,qualification:{parcelId:"p",parcel,findings:Object.fromEntries(checks.map(k=>[k,finding]))},scenario:{parcelId:"p",buyerId:id,buyerPriceCents:5000000,buyerPriceBasis:"written_offer",buyerOfferEvidenceId:id,sellerOfferCents:3000000,closingCents:100000,diligenceCents:0,otherCents:0,earnestCents:0,targetNetCents:1000000,reserveCents:100000},subject:{parcelId:"p",marketId:"m",useClass:"residential",acres:1,asOf:"2026-12-21"},sales:Array.from({length:5},(_,i)=>({transactionId:"t"+i,parcelId:"c"+i,marketId:"m",useClass:"residential",soldAt:"2026-09-01",retrievedAt:"2026-10-01",priceCents:4000000,acres:1,distanceMiles:1,saleType:"closed",armsLength:true,vacant:true,singleParcel:true,sourceUrl:"https://example.invalid"})),buyerEvidenceResolved:true};}
describe("opportunity ranking",()=>{
 it("counts alternative buyers once",()=>{const r=rankOpportunities([opportunity("a"),opportunity("b")]);expect(r.uniqueParcels).toBe(1);expect(r.reviewCandidates).toBe(1);expect(r.scenarioNetCents).toBe(1800000);expect(r.ranked[1].alternative).toBe(true);});
 it("does not authorize transactions",()=>expect(rankOpportunities([opportunity("a")]).ranked[0].transactionAuthorized).toBe(false));
 it("excludes unresolved buyer evidence",()=>expect(rankOpportunities([{...opportunity("a"),buyerEvidenceResolved:false}]).scenarioNetCents).toBe(0));
 it("rejects duplicate opportunity IDs",()=>expect(()=>rankOpportunities([opportunity("a"),opportunity("a")])).toThrow());
 it("rejects mismatched parcel identities",()=>{const o=opportunity("a");o.subject.parcelId="other";expect(()=>rankOpportunities([o])).toThrow();});
 it("holds missing qualification evidence",()=>{const o=opportunity("a");o.qualification.findings={};expect(rankOpportunities([o]).ranked[0].tier).toBe("hold");});
});
