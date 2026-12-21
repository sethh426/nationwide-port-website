// @vitest-environment node
import {describe,it,expect} from "vitest";
import {buyerCriteriaFresh} from "./buyer-intelligence.js";
const now=Date.parse("2026-12-21T00:00:00Z"),day=86400000;
describe("operational buyer demand freshness",()=>{
 it("accepts current evidence",()=>expect(buyerCriteriaFresh(new Date(now).toISOString(),now)).toBe(true));
 it("accepts exact 90 day boundary",()=>expect(buyerCriteriaFresh(new Date(now-90*day).toISOString(),now)).toBe(true));
 it("expires older evidence",()=>expect(buyerCriteriaFresh(new Date(now-90*day-1).toISOString(),now)).toBe(false));
 it("rejects future evidence",()=>expect(buyerCriteriaFresh(new Date(now+1).toISOString(),now)).toBe(false));
 it("rejects missing and malformed evidence",()=>{for(const v of [null,undefined,42,"invalid"])expect(buyerCriteriaFresh(v,now)).toBe(false);});
});
