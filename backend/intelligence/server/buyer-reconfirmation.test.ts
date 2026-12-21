// @vitest-environment node
import {describe,it,expect} from "vitest";
import {validateReconfirmation,reconfirmPayload} from "./buyer-reconfirmation.js";
const id="12345678-1234-1234-1234-123456789abc";
const buyer={name:"Fixture",email:"",phone:"",source:"fixture",state:"IN",town:"",notes:"",minAcres:1,maxAcres:5,budget:1000,demandConfirmed:false,doNotContact:false};
describe("buyer reconfirmation",()=>{
 it("requires explicit confirmation",()=>expect(()=>validateReconfirmation({id,evidence:"fixture",confirmed:false})).toThrow());
 it("rejects malformed IDs",()=>expect(()=>validateReconfirmation({id:"bad",evidence:"fixture",confirmed:true})).toThrow());
 it("rejects blank evidence",()=>expect(()=>validateReconfirmation({id,evidence:" ",confirmed:true})).toThrow());
 it("accepts explicit evidence",()=>expect(validateReconfirmation({id,evidence:" fixture ",confirmed:true})).toEqual({id,evidence:"fixture"}));
 it("preserves criteria and records history",()=>{const result=reconfirmPayload({buyer,criteriaRecordedAt:"old",criteriaHistory:[{evidence:"previous"}]},"new","2026-12-21T00:00:00Z");expect(result.buyer).toEqual({...buyer,demandConfirmed:true});expect(result.criteriaHistory).toHaveLength(2);expect(result.criteriaHistory[1]).toMatchObject({evidence:"new",previousRecordedAt:"old",previousDemandConfirmed:false});});
 it("fails closed when history limit reached",()=>expect(()=>reconfirmPayload({buyer,criteriaHistory:Array(100).fill({})},"new")).toThrow());
});
