import { describe, expect, it } from "vitest";
import { qualify, checks, type QualificationInput, type Finding } from "./qualification.js";
const unknown = {status:"unknown"} as const;
const input: QualificationInput = {parcelId:"test-parcel",parcel:{state:"IN",county:"Test",apn:"fixture",acreage:unknown,zoning:unknown,legalAccess:unknown,utilities:unknown,floodHazard:unknown,wetlands:unknown},findings:{}};
const pass: Finding = {status:"verified",outcome:"pass",sourceUrl:"https://example.invalid/fixture",retrievedAt:"2026-01-01T00:00:00Z",note:"Synthetic test only"};
describe("qualification",()=>{
 it("holds unknown evidence",()=>{expect(qualify(input).status).toBe("on_hold");expect(qualify(input).missing).toHaveLength(checks.length);});
 it("does not accept preliminary legal access",()=>{expect(qualify({...input,findings:{legalAccess:{...pass,status:"preliminary"}}}).blockers).toContain("legalAccess");});
 it("rejects invalid provenance",()=>{expect(qualify({...input,findings:{ownership:{...pass,sourceUrl:"http://example.invalid"}}}).missing).toContain("ownership");});
 it("never certifies buildability",()=>{const findings=Object.fromEntries(checks.map(k=>[k,pass]));expect(qualify({...input,findings}).buildabilityVerified).toBe(false);expect(qualify({...input,findings}).status).toBe("due_diligence_required");});
 it("holds conflicting reported access",()=>{const findings=Object.fromEntries(checks.map(k=>[k,pass]));expect(qualify({...input,findings,parcel:{...input.parcel,legalAccess:{status:"reported",value:false,sourceUrl:"https://example.invalid",retrievedAt:"2026-01-01"}}}).status).toBe("on_hold");});
});
