import {describe,it,expect} from "vitest";
import {normalizeMunicipality} from "./massachusetts-jurisdiction.js";
const row={TOWN_ID:1,TOWN:"ABINGTON",COUNTY:"PLYMOUTH",FIPS_STCO:25023};
const normalize=(a:Record<string,unknown>)=>normalizeMunicipality(a,"https://example.com/query","2026-12-20T00:00:00Z");
describe("municipality crosswalk",()=>{it("preserves county GEOID evidence",()=>expect(normalize(row).countyGeoid).toMatchObject({value:"25023"}));it("rejects invalid county codes",()=>{expect(()=>normalize({...row,FIPS_STCO:18001})).toThrow();expect(()=>normalize({...row,FIPS_STCO:25099})).toThrow();});});
