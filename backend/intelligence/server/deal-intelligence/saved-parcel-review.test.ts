import {describe,it,expect,vi} from "vitest";
import {reviewSavedParcel} from "./saved-parcel-review.js";
import type {DiscoveryPropertyV1} from "./property-data-adapter.js";
const unknown={status:"unknown"} as const;
const property:DiscoveryPropertyV1={version:1,candidateId:"saved-id",state:"IN",jurisdictionId:"18097",jurisdictionCodeSystem:"US_COUNTY_FIPS",assessmentId:"490633116020000901",address:unknown,municipality:unknown,acreage:unknown,useCode:unknown,assessedLandValue:unknown,reportedTotalJustValue:unknown,ownershipVerified:false,buildabilityVerified:false,availabilityVerified:false};
const record={attributes:{state_parcel_id:property.assessmentId,county_fips:"18097"},geometry:{rings:[[[-86,39],[-86,39.001],[-85.999,39.001],[-85.999,39],[-86,39]]]}};
const response=(features:unknown[])=>new Response(JSON.stringify({features}));
describe("saved parcel review",()=>{
 it("binds exact cadastral geometry to saved canonical identity",async()=>{
  const fetcher=vi.fn(async()=>response([record]));
  const review=await reviewSavedParcel(property,new Set(),fetcher);
  expect(review).toMatchObject({parcelId:"saved-id",geometryStatus:"reported",geometryVintage:"2025",status:"research_required",maximumAcquisitionOfferCents:null,assignmentMarginCents:null,transactionAuthorized:false});
  expect(review.cadastralArea?.acres).toBeGreaterThan(0);
  expect(fetcher).toHaveBeenCalledTimes(1);
 });
 it("rejects cross parcel and duplicate geometry",async()=>{
  for(const records of [[{...record,attributes:{...record.attributes,state_parcel_id:"wrong"}}],[record,record]]){
   const r=await reviewSavedParcel(property,new Set(),async()=>response(records));
   expect(r.geometryStatus).toBe("unavailable");expect(r.cadastralArea).toBeNull();
  }
 });
 it("keeps failed source unavailable",async()=>{
  const r=await reviewSavedParcel(property,new Set(["flood"]),async()=>{throw Error("offline")});
  expect(r.geometryStatus).toBe("unavailable");expect(r.transactionAuthorized).toBe(false);
 });
});
