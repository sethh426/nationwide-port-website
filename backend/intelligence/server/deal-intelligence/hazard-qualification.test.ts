import {describe,it,expect,vi} from "vitest";
import {qualifyWithHazards} from "./hazard-qualification.js";
import type {QualificationInput,Finding} from "./qualification.js";
import type {ParcelGeometry} from "./hazard-qualification.js";
const u={status:"unknown"} as const;
const input:QualificationInput={parcelId:"p",parcel:{state:"IN",county:"Test",apn:"fixture",acreage:u,zoning:u,legalAccess:u,utilities:u,floodHazard:u,wetlands:u},findings:{}};
const g:ParcelGeometry={parcelId:"p",geometry:{kind:"centroid",point:[-86,39]}};
const enabled=new Set(["flood","wetlands"] as const);
const response=(count:number)=>vi.fn(async()=>new Response(JSON.stringify({count})));
const pass:Finding={status:"verified",outcome:"pass",sourceUrl:"https://example.invalid",retrievedAt:"2026-01-01",note:"Synthetic"};
describe("hazard qualification integration",()=>{
 it("maps intersections to concerns",async()=>{const x=await qualifyWithHazards(input,g,enabled,response(1));expect(x.qualification.concerns).toEqual(expect.arrayContaining(["flood","wetlands"]));expect(x.qualification.buildabilityVerified).toBe(false);});
 it("zero counts never clear hazards",async()=>expect((await qualifyWithHazards(input,g,enabled,response(0))).qualification.missing).toEqual(expect.arrayContaining(["flood","wetlands"])));
 it("missing geometry stays unknown",async()=>expect((await qualifyWithHazards(input,null,enabled,response(0))).qualification.missing).toContain("flood"));
 it("rejects mismatched parcel without querying",async()=>{const f=response(0);await qualifyWithHazards(input,{...g,parcelId:"other"},enabled,f);expect(f).not.toHaveBeenCalled();});
 it("handles source failure conservatively",async()=>expect((await qualifyWithHazards(input,g,enabled,async()=>{throw Error("offline")})).qualification.missing).toContain("wetlands"));
 it("flags contradiction with verified pass",async()=>expect((await qualifyWithHazards({...input,findings:{flood:pass}},g,enabled,response(1))).input.findings.flood).toEqual({status:"conflicting"}));
 it("preserves independent negative evidence",async()=>expect((await qualifyWithHazards({...input,findings:{flood:{...pass,outcome:"fail"}}},g,enabled,response(0))).qualification.concerns).toContain("flood"));
});
