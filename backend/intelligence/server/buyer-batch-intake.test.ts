import {describe,it,expect,vi} from "vitest";
vi.mock("./buyer-crm-intake.js",()=>({persistReviewedCandidate:vi.fn()}));
import {persistReviewedBatch} from "./buyer-batch-intake.js";
import type {Candidate} from "./buyer-source-intake.js";
const c:Candidate={company:"Fixture LLC",state:"IN",sourceUrl:"https://example.org",recordId:"1",retrievedAt:"2026-01-01",stage:"discovered",demandConfirmed:false};
describe("reviewed batch",()=>{
 it("counts duplicate companies and database duplicates",async()=>{const w=vi.fn().mockResolvedValueOnce({id:"1",duplicate:false}).mockResolvedValueOnce({id:"2",duplicate:true});expect(await persistReviewedBatch([c,{...c,recordId:"2"},{...c,company:"Other LLC"}],true,w)).toEqual({received:3,inserted:1,duplicates:2,failed:0,qualified:0});});
 it("reports partial failures",async()=>{const w=vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce({id:"2",duplicate:false});expect(await persistReviewedBatch([c,{...c,company:"Other LLC"}],true,w)).toMatchObject({inserted:1,failed:1});});
 it("rejects unapproved batches",async()=>{const w=vi.fn();await expect(persistReviewedBatch([c],false,w)).rejects.toThrow();expect(w).not.toHaveBeenCalled();});
});
