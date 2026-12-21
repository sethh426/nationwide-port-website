import {describe,it,expect} from "vitest";
import {normalizeAuthorizedCandidates,buyerSources} from "./buyer-source-intake.js";
const auth={approved:true,sourceUrl:"https://example.org/authorized"};
const row={company:"Synthetic Test LLC",state:"IN",recordId:"fixture-1",retrievedAt:"2026-01-01T00:00:00Z",demandConfirmed:true};
describe("review-only buyer intake",()=>{
 it("keeps pending sources disabled",()=>expect(buyerSources.chicagoPermits.enabled).toBe(false));
 it("rejects unauthorized input",()=>expect(()=>normalizeAuthorizedCandidates([row],{...auth,approved:false})).toThrow());
 it("deduplicates source records and strips unsupported demand",()=>expect(normalizeAuthorizedCandidates([row,row],auth)).toEqual([{company:row.company,state:"IN",recordId:row.recordId,retrievedAt:"2026-01-01T00:00:00.000Z",sourceUrl:auth.sourceUrl,stage:"discovered",demandConfirmed:false}]));
 it("rejects invalid states",()=>expect(()=>normalizeAuthorizedCandidates([{...row,state:"XX"}],auth)).toThrow());
 it("bounds batch size",()=>expect(()=>normalizeAuthorizedCandidates(Array(501).fill(row),auth)).toThrow());
});
