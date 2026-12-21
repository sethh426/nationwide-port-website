import {describe,it,expect,vi} from "vitest";
import {discoverChicagoBuyers} from "./buyer-discovery-pipeline.js";
describe("controlled discovery",()=>{
 it("does not call disabled sources",async()=>{const transport=vi.fn<typeof fetch>();await expect(discoverChicagoBuyers({approved:true,enabled:false},transport)).rejects.toThrow();expect(transport).not.toHaveBeenCalled();});
 it("rejects HTTP errors",async()=>{const transport=vi.fn<typeof fetch>().mockResolvedValue(new Response("",{status:429}));await expect(discoverChicagoBuyers({approved:true,enabled:true},transport)).rejects.toThrow("429");});
 it("returns review-only candidates",async()=>{const transport=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify([{id:"fixture",permit_type:"PERMIT - NEW CONSTRUCTION",contact_1_type:"GENERAL CONTRACTOR",contact_1_name:"Synthetic LLC"}]),{headers:{"content-type":"application/json"}}));const result=await discoverChicagoBuyers({approved:true,enabled:true},transport);expect(result.candidates).toHaveLength(1);expect(result.persisted).toBe(false);expect(result.reviewGroups[0].demandConfirmed).toBe(false);});
});
