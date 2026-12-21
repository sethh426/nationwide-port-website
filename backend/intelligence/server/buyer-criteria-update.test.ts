// @vitest-environment node
import {describe,it,expect} from "vitest";
import {validateCriteriaUpdate} from "./buyer-reconfirmation.js";
const base={id:"12345678-1234-1234-1234-123456789abc",evidence:"fixture",confirmed:true,criteria:{state:"IN",town:"",minAcres:1,maxAcres:5,budget:1000}};
describe("buyer criteria update",()=>{
 it("validates complete criteria",()=>expect(validateCriteriaUpdate(base).criteria).toEqual(base.criteria));
 it("rejects reversed ranges",()=>expect(()=>validateCriteriaUpdate({...base,criteria:{...base.criteria,minAcres:6}})).toThrow());
 it("rejects unknown state",()=>expect(()=>validateCriteriaUpdate({...base,criteria:{...base.criteria,state:"XX"}})).toThrow());
 it("requires direct confirmation",()=>expect(()=>validateCriteriaUpdate({...base,confirmed:false})).toThrow());
 it("does not accept suppression override",()=>expect(validateCriteriaUpdate({...base,criteria:{...base.criteria,doNotContact:false}}).criteria).not.toHaveProperty("doNotContact"));
});
