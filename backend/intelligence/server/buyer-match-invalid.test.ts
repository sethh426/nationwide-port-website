import {describe,it,expect} from "vitest";
import {reviewBuyerMatch,type Criteria} from "./buyer-match-review.js";
const fact=<T>(value:T)=>({value,source:"synthetic",observedAt:"2026-01-01T00:00:00Z"});
const parcel={state:fact("IN"),acres:fact(2),askingPrice:fact(100)};
const criteria={states:fact(["IN"]),minAcres:fact(1),maxAcres:fact(3),maxPrice:fact(200)};
describe("invalid match evidence",()=>{
 it("rejects string masquerading as state list",()=>expect(reviewBuyerMatch({...criteria,states:fact("IN")} as unknown as Criteria,parcel).status).toBe("needs_evidence"));
 it("rejects contradictory acreage",()=>expect(reviewBuyerMatch({...criteria,minAcres:fact(4)},parcel).status).toBe("needs_evidence"));
 it("rejects malformed utility list without throwing",()=>expect(reviewBuyerMatch({...criteria,utilities:fact(1)} as unknown as Criteria,parcel).status).toBe("needs_evidence"));
});
