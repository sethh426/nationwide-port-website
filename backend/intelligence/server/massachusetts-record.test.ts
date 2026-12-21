import {describe,it,expect} from "vitest";
import {normalizeMassachusettsRecord} from "./massachusetts-record.js";
describe("MassGIS records",()=>{it("keeps separate identifiers and does not infer acreage or market value",()=>{
 const r=normalizeMassachusettsRecord({LOC_ID:"M_1_2",PROP_ID:"001",MAP_PAR_ID:"02",LOT_SIZE:5000,LAND_VAL:25000},"https://example.com/query","2026-12-20T00:00:00Z");
 expect(r.assessorPropertyId).toMatchObject({value:"001"});expect(r.locationId).toMatchObject({value:"M_1_2"});expect(r.assessedLandValue).toMatchObject({value:25000});expect(r.acreage.status).toBe("unknown");expect(r.marketValue.status).toBe("unknown");
});});
