import {describe,it,expect} from "vitest";
import {normalizeMassachusettsRecord} from "./massachusetts-record.js";
const normalize=(a:Record<string,unknown>)=>normalizeMassachusettsRecord(a,"https://example.com/query","2026-12-20T00:00:00Z");
describe("MassGIS acreage",()=>{
 it("converts square feet and preserves acres",()=>{expect(normalize({LOT_SIZE:43560,LOT_UNITS:"S"}).acreage).toMatchObject({value:1});expect(normalize({LOT_SIZE:2,LOT_UNITS:"A",FY:2026}).acreage).toMatchObject({value:2});expect(normalize({FY:2026}).assessmentFiscalYear).toMatchObject({value:2026});});
 it("rejects missing units and invalid sizes",()=>{for(const a of [{LOT_SIZE:43560},{LOT_SIZE:-1,LOT_UNITS:"A"},{LOT_SIZE:1,LOT_UNITS:"X"}])expect(normalize(a).acreage.status).toBe("unknown");});
});
