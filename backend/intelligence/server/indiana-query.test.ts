import {describe,it,expect} from "vitest";
import {queryIndiana} from "./indiana-query.js";
const mock=(features:unknown[],exceededTransferLimit=false)=>(async()=>new Response(JSON.stringify({features,exceededTransferLimit}))) as typeof fetch;
const feature={attributes:{OBJECTID:1,STATE_PARCEL_ID:"fixture-1",COUNTY_FIPS:"18097",DLGF_PROP_CLASS_CODE:"100"}};
describe("Indiana source adapter",()=>{
 it("normalizes case and preserves source evidence",async()=>{const r=await queryIndiana("18097",0,mock([feature]));expect(r.records[0]).toMatchObject({countyFips:"18097",assessmentId:"fixture-1",objectId:1,buildabilityVerified:false});expect(r.records[0].sourceUrl).toContain("/query");});
 it("rejects cross-county records",async()=>{await expect(queryIndiana("18003",0,mock([feature]))).rejects.toThrow("Invalid parcel identity");});
 it("rejects invalid county codes",async()=>{await expect(queryIndiana("18002",0,mock([]))).rejects.toThrow();});
 it("rejects duplicate feature identity",async()=>{await expect(queryIndiana("18097",0,mock([feature,feature]))).rejects.toThrow("Duplicate");});
 it("rejects empty truncated pages",async()=>{await expect(queryIndiana("18097",0,mock([],true))).rejects.toThrow();});
});
