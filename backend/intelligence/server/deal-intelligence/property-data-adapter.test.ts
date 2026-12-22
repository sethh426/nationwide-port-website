import {describe,it,expect} from "vitest";
import {adaptProperty,reportProperty,type DiscoveryPropertyV1} from "./property-data-adapter.js";
const u={status:"unknown"} as const;
const p:DiscoveryPropertyV1={version:1,candidateId:"fixture",state:"IN",jurisdictionId:"18097",jurisdictionCodeSystem:"US_COUNTY_FIPS",assessmentId:"fixture-assessment",address:u,municipality:u,acreage:{status:"reported",value:1,sourceUrl:"https://example.invalid",retrievedAt:"2026-12-01"},useCode:u,assessedLandValue:{status:"reported",value:50000,sourceUrl:"https://example.invalid",retrievedAt:"2026-12-01"},reportedTotalJustValue:u,ownershipVerified:false,buildabilityVerified:false,availabilityVerified:false};
describe("discovery property adapter",()=>{
 it("preserves canonical ID without inventing APN or county",()=>expect(adaptProperty(p,"2026-12-21")).toMatchObject({parcelId:"fixture",parcel:{apn:"",county:"",acreage:{value:1}}}));
 it("rejects mismatched jurisdiction",()=>expect(()=>adaptProperty({...p,jurisdictionCodeSystem:"MA_TOWN"},"2026-12-21")).toThrow());
 it("rejects future acreage evidence",()=>expect(adaptProperty(p,"2026-01-01").parcel.acreage.status).toBe("unknown"));
 it("does not convert assessed values into market or offer prices",async()=>expect(await reportProperty(p,"2026-12-21",null,new Set())).toMatchObject({valuation:{range:null},maximumAcquisitionOfferCents:null,assignmentMarginCents:null,qualification:{status:"on_hold"}}));
});
