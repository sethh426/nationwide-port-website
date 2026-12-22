import {describe,it,expect} from "vitest";
import {screenSite,type SiteInput} from "./site-feasibility.js";
const e=<T>(value:T)=>({value,sourceUrl:"https://example.org",retrievedAt:"2026-12-01",parcelId:"p"});
const s:SiteInput={parcelId:"p",asOf:"2026-12-21",proposedUse:"single-family",allowedUses:e(["single-family"]),lotAreaSqFt:e(10000),minimumLotSqFt:e(8000),lotWidthFt:e(100),minimumWidthFt:e(80),lotDepthFt:e(100),rectangularLot:e(true),setbacksFt:e({front:20,rear:20,left:10,right:10}),legalAccess:e(true),physicalAccess:e(true),water:e("available"),sewer:e("available"),environmentalRestriction:e(false)};
describe("site feasibility",()=>{
 it("calculates 4800 square foot preliminary envelope",()=>expect(screenSite(s)).toMatchObject({envelopeSqFt:4800,status:"professional_review",buildabilityVerified:false}));
 it("holds prohibited use",()=>expect(screenSite({...s,allowedUses:e(["industrial"])}).status).toBe("hold"));
 it("holds undersized lot",()=>expect(screenSite({...s,minimumLotSqFt:e(12000)}).findings.minimumLot).toBe("fail"));
 it("does not estimate irregular geometry",()=>expect(screenSite({...s,rectangularLot:e(false)}).envelopeSqFt).toBeNull());
 it("does not confuse physical with legal access",()=>expect(screenSite({...s,legalAccess:undefined}).findings.legalAccess).toBe("unknown"));
 it("requires wastewater evidence",()=>expect(screenSite({...s,sewer:e("unavailable")}).findings.wastewater).toBe("unknown"));
 it("holds known environmental restriction",()=>expect(screenSite({...s,environmentalRestriction:e(true)}).status).toBe("hold"));
 it("rejects stale or cross parcel evidence",()=>expect(screenSite({...s,water:{...e("available" as const),parcelId:"other"},legalAccess:{...e(true),retrievedAt:"2020-01-01"}}).findings).toMatchObject({water:"unknown",legalAccess:"unknown"}));
});
