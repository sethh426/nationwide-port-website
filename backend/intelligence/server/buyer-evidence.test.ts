import {describe,it,expect} from "vitest";
import {qualification,stages,type BuyerEvidence} from "./buyer-evidence.js";
const now=Date.parse("2026-12-21T12:00:00Z");
const evidence: BuyerEvidence[]=stages.map(kind=>({kind,source:"synthetic test reference",retrievedAt:"2026-12-20T12:00:00Z",parcelId:"test-parcel"}));
describe("buyer evidence gates",()=>{
 it("does not infer demand from discovery",()=>expect(qualification(evidence.slice(0,1),undefined,now)).toBe("discovered"));
 it("requires each qualification gate",()=>expect(qualification(evidence.filter(e=>e.kind!=="criteria_confirmed"),"test-parcel",now)).toBe("contact_verified"));
 it("scopes offers and closings to parcel",()=>expect(qualification(evidence,"other",now)).toBe("actively_buying"));
 it("allows complete evidenced progression",()=>expect(qualification(evidence,"test-parcel",now)).toBe("transaction_completed"));
 it("rejects stale demand",()=>expect(qualification(evidence.map(e=>e.kind==="actively_buying"?{...e,retrievedAt:"2026-01-01"}:e),"test-parcel",now)).toBe("criteria_confirmed"));
 it("rejects future evidence",()=>expect(qualification([{...evidence[0],retrievedAt:"2027-01-01"}],undefined,now)).toBeNull());
});
