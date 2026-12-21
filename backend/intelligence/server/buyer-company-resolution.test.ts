import {describe,it,expect} from "vitest";
import {groupCompanyCandidates} from "./buyer-company-resolution.js";
import type {Candidate} from "./buyer-source-intake.js";
const row:Candidate={company:"Synthetic LLC",state:"IL",sourceUrl:"https://example.org/a",recordId:"1",retrievedAt:"2026-01-01T00:00:00Z",stage:"discovered",demandConfirmed:false};
describe("company review groups",()=>{
 it("groups normalized names without verifying identity",()=>{const groups=groupCompanyCandidates([row,{...row,company:" synthetic  LLC ",recordId:"2"}]);expect(groups).toHaveLength(1);expect(groups[0].evidence).toHaveLength(2);expect(groups[0].identityVerified).toBe(false);});
 it("keeps states and legal suffixes separate",()=>expect(groupCompanyCandidates([row,{...row,state:"IN"},{...row,company:"Synthetic Inc"}])).toHaveLength(3));
 it("preserves cross-source evidence and removes duplicate records",()=>expect(groupCompanyCandidates([row,row,{...row,sourceUrl:"https://example.org/b"}])[0].evidence).toHaveLength(2));
});
