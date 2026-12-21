// @vitest-environment node
import {describe,it,expect} from "vitest";
import {validateSellerContact} from "./lead-management.js";
const base={id:"12345678-1234-1234-1234-123456789abc",phone:"(317) 555-0100",email:"seller@example.com",source:"Manually checked",verified:true,doNotContact:false};
describe("seller contact validation",()=>{
 it("normalizes phone and preserves contact restrictions",()=>expect(validateSellerContact({...base,doNotContact:true})).toMatchObject({phone:"3175550100",doNotContact:true,verified:true}));
 it("rejects malformed phone",()=>expect(()=>validateSellerContact({...base,phone:"tel:123"})).toThrow());
 it("rejects malformed email",()=>expect(()=>validateSellerContact({...base,email:"invalid"})).toThrow());
 it("requires evidence for verified contacts",()=>expect(()=>validateSellerContact({...base,source:" "})).toThrow());
 it("allows unknown contact details without inventing them",()=>expect(validateSellerContact({...base,phone:"",email:"",source:"",verified:false})).toMatchObject({phone:"",email:"",verified:false}));
});
