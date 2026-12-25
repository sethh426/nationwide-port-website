import {describe,it,expect,vi} from "vitest";
import {reviewSavedParcel} from "./saved-parcel-review.js";
import {cadastralArea} from "./parcel-area.js";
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
it("uses the saved pair's market and financial evidence without clearing unknown diligence", async () => {
  const now = new Date().toISOString();
  const source = "https://example.invalid/parcel";
  const acres = cadastralArea({ kind: "parcel", rings: record.geometry.rings as [number, number][][] })!.acres;
  const p = { ...property, acreage: { status: "reported" as const, value: acres, sourceUrl: source, retrievedAt: now } };
  const subject = { parcelId: p.candidateId, marketId: "fixture", useClass: "residential", acres, asOf: now };
  const sales = Array.from({length: 5}, (_, i) => ({
    parcelId: "fixture-" + i, transactionId: "sale-" + i, marketId: "fixture", useClass: "residential",
    soldAt: new Date(Date.now() - 30 * 86400000).toISOString().slice(0,10), retrievedAt: now,
    priceCents: 4000000 + i * 100000, acres, distanceMiles: 0.5,
    saleType: "closed" as const, armsLength: true, vacant: true, singleParcel: true, sourceUrl: source,
  }));
  const report = await reviewSavedParcel(p, new Set(), async () => response([record]), {
    market: { subject, sales },
    scenario: { parcelId: p.candidateId, buyerId: "buyer", buyerPriceCents: 4000000,
      buyerPriceBasis: "hypothetical", sellerOfferCents: 3000000, totalCostsCents: 100000,
      closingCents: null, diligenceCents: null, otherCents: null, earnestCents: null,
      targetNetCents: 200000, reserveCents: 50000 },
    criteria: null, offerResolved: false,
  });
  expect(report.valuation?.range).not.toBeNull();
  expect(report.acquisition?.financial.base.maximumSellerOfferCents).toBe(3650000);
  expect(report.status).toBe("research_required");
  expect(report.transactionAuthorized).toBe(false);
  expect(report.reasons).toContain("Parcel-specific written offer not resolved");
});
