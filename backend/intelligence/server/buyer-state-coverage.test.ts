import {describe,it,expect} from "vitest";
import {normalizeAuthorizedCandidates} from "./buyer-source-intake.js";
describe("nationwide buyer intake",()=>{
 it("accepts all fifty states",()=>{
 const states="AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
 expect(states).toHaveLength(50);
 const records=states.map(state=>({state,company:"Fixture LLC",recordId:state,retrievedAt:"2025-01-01T00:00:00Z"}));
 expect(normalizeAuthorizedCandidates(records,{approved:true,sourceUrl:"https://example.org"},Date.parse("2026-01-01"))).toHaveLength(50);
 });
});
