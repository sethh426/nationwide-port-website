import {describe,it,expect} from "vitest";
import {evaluateSourceValidation,type SourceValidation} from "./source-validation.js";
const complete:SourceValidation={officialPublisher:true,commercialUseReviewed:true,liveQueryPassed:true,parcelIdentityVerified:true,jurisdictionVerified:true,paginationVerified:true,evidencePreserved:true,productionSmokePassed:true};
describe("source acceptance",()=>{
 it("accepts complete validation",()=>expect(evaluateSourceValidation(complete).productionVerified).toBe(true));
 it("rejects each missing gate",()=>{for(const key of Object.keys(complete) as (keyof SourceValidation)[]){expect(evaluateSourceValidation({...complete,[key]:false})).toEqual({productionVerified:false,missing:[key]});}});
});
