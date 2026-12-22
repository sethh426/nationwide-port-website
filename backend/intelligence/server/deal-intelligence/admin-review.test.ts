import {describe,it,expect,vi} from "vitest";
import {createAdminReview} from "./admin-review.js";
import type {DiscoveryPropertyV1} from "./property-data-adapter.js";
const id="12345678-1234-1234-1234-123456789abc",u={status:"unknown"} as const;
const property:DiscoveryPropertyV1={version:1,candidateId:id,state:"MA",jurisdictionId:"1",jurisdictionCodeSystem:"MA_TOWN",assessmentId:"assessor-id",address:u,municipality:u,acreage:u,useCode:u,assessedLandValue:u,reportedTotalJustValue:u,ownershipVerified:false,buildabilityVerified:false,availabilityVerified:false};
function setup(p:DiscoveryPropertyV1|null=property){
 const authorize=vi.fn(async(session:string)=>{if(session!=="valid")throw Error("unauthorized");});
 const load=vi.fn(async()=>p);
 const handle=createAdminReview({authorize,load,enabled:new Set()});
 return {handle,authorize,load};
}
describe("admin review handler",()=>{
 it("authenticates before lookup",async()=>{const {handle,load}=setup();expect((await handle("bad",id)).status).toBe(401);expect(load).not.toHaveBeenCalled();});
 it("rejects invalid IDs before lookup",async()=>{const {handle,load}=setup();expect((await handle("valid","wrong")).status).toBe(400);expect(load).not.toHaveBeenCalled();});
 it("reports missing candidates",async()=>expect((await setup(null).handle("valid",id)).status).toBe(404));
 it("rejects cross candidate data",async()=>expect((await setup({...property,candidateId:"other"}).handle("valid",id)).status).toBe(503));
 it("returns conservative review of persisted record and rate-limits repeated review",async()=>{
  const {handle,load}=setup();const result=await handle("valid",id);expect(result.status).toBe(200);expect(result.body).toMatchObject({parcelId:id,maximumAcquisitionOfferCents:null,assignmentMarginCents:null,transactionAuthorized:false,geometryStatus:"unsupported"});
  expect((await handle("valid",id)).status).toBe(429);expect(load).toHaveBeenCalledTimes(1);
 });
});
