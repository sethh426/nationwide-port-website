import {describe,it,expect} from "vitest";
import {reviewBuyerMatch} from "./buyer-match-review.js";
const f=<T>(value:T)=>({value,source:"synthetic fixture",observedAt:"2026-01-01T00:00:00Z"});
const criteria={states:f(["IN"]),minAcres:f(1),maxAcres:f(5),maxPrice:f(50000)};
const parcel={state:f("IN"),acres:f(2),askingPrice:f(40000)};
describe("buyer match review",()=>{
 it("matches evidenced criteria without confirming an offer",()=>{const r=reviewBuyerMatch(criteria,parcel);expect(r.status).toBe("criteria_match");expect(r.offerConfirmed).toBe(false);expect(r.buildabilityConfirmed).toBe(false);});
 it("requires price evidence",()=>expect(reviewBuyerMatch(criteria,{...parcel,askingPrice:undefined}).status).toBe("needs_evidence"));
 it("rejects excess price",()=>expect(reviewBuyerMatch(criteria,{...parcel,askingPrice:f(60000)}).status).toBe("incompatible"));
 it("requires utilities when specified",()=>expect(reviewBuyerMatch({...criteria,utilities:f(["water"])},parcel).status).toBe("needs_evidence"));
 it("rejects negative acreage as unknown",()=>expect(reviewBuyerMatch(criteria,{...parcel,acres:f(-1)}).status).toBe("needs_evidence"));
});
