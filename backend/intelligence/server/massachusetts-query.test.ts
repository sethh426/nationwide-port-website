import {describe,it,expect} from "vitest";
import {queryMassachusetts} from "./massachusetts-query.js";
const mock=(features:unknown[]):typeof fetch=>async()=>new Response(JSON.stringify({features}));
describe("MassGIS retrieval",()=>{
 it("deduplicates assessment IDs",async()=>{const f={attributes:{TOWN_ID:1,MA_PROP_ID:"fixture",POLY_TYPE:"FEE",USE_CODE:"130"}};expect(await queryMassachusetts(1,mock([f,f]))).toHaveLength(1);});
 it("rejects mismatched municipality",async()=>{await expect(queryMassachusetts(1,mock([{attributes:{TOWN_ID:2,MA_PROP_ID:"fixture"}}]))).rejects.toThrow();});
 it("excludes water and rights of way",async()=>{expect(await queryMassachusetts(1,mock(["WATER","ROW","PRIV_ROW","RAIL_ROW"].map(POLY_TYPE=>({attributes:{TOWN_ID:1,MA_PROP_ID:POLY_TYPE,POLY_TYPE}}))))).toEqual([]);});
 it("excludes improved and undevelopable classifications",async()=>{expect(await queryMassachusetts(1,mock(["101","132","999"].map(USE_CODE=>({attributes:{TOWN_ID:1,MA_PROP_ID:USE_CODE,POLY_TYPE:"FEE",USE_CODE}}))))).toEqual([]);});
 it("rejects invalid town IDs",async()=>{await expect(queryMassachusetts(0,mock([]))).rejects.toThrow();});
});
