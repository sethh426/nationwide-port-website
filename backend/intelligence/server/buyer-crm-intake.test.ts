import {describe,it,expect,vi} from "vitest";
vi.mock("./buyer-intelligence.js",()=>({saveBuyer:vi.fn()}));
import {candidateToBuyer,persistReviewedCandidate} from "./buyer-crm-intake.js";
import type {Candidate} from "./buyer-source-intake.js";
const candidate:Candidate={company:"Synthetic LLC",state:"IN",sourceUrl:"https://example.org/source",recordId:"fixture",retrievedAt:"2026-01-01T00:00:00Z",stage:"discovered",demandConfirmed:false};
describe("reviewed CRM intake",()=>{
 it("never invents contact details or demand",()=>expect(candidateToBuyer(candidate)).toMatchObject({email:"",phone:"",budget:null,demandConfirmed:false,doNotContact:true}));
 it("blocks unapproved persistence",async()=>{const writer=vi.fn();await expect(persistReviewedCandidate(candidate,{approved:false},writer)).rejects.toThrow();expect(writer).not.toHaveBeenCalled();});
 it("delegates to encrypted CRM writer and preserves duplicate result",async()=>{const writer=vi.fn().mockResolvedValue({id:"fixture",duplicate:true});expect(await persistReviewedCandidate(candidate,{approved:true},writer)).toEqual({id:"fixture",duplicate:true});expect(writer).toHaveBeenCalledWith(candidateToBuyer(candidate));});
});
