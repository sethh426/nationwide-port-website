import {describe,it,expect} from "vitest";
import {queryMassachusetts} from "./massachusetts-query.js";
const mock=(features:unknown[]):typeof fetch=>async()=>new Response(JSON.stringify({features}));
describe("MassGIS retrieval",()=>{
 it("deduplicates assessment IDs",async()=>{const f={attributes:{TOWN_ID:1,MA_PROP_ID:"fixture"}};expect(await queryMassachusetts(1,mock([f,f]))).toHaveLength(1);});
 it("rejects mismatched municipality",async()=>{await expect(queryMassachusetts(1,mock([{attributes:{TOWN_ID:2,MA_PROP_ID:"fixture"}}]))).rejects.toThrow();});
 it("rejects invalid town IDs",async()=>{await expect(queryMassachusetts(0,mock([]))).rejects.toThrow();});
});
