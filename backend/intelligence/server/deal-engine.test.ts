// @vitest-environment node
import {describe,it,expect} from "vitest";
import {validateDeal,calculateSpread} from "./deal-engine.js";
const d={sellerId:"12345678-1234-1234-1234-123456789abc",buyerId:"22345678-1234-1234-1234-123456789abc",sellerPrice:1000000,buyerOffer:1500000,costs:50000,evidence:"Test offer"};
describe("deal worksheet",()=>{
 it("calculates integer-cent net",()=>expect(calculateSpread(validateDeal(d))).toBe(450000));
 it("does not assume missing costs are zero",()=>expect(calculateSpread(validateDeal({...d,costs:null}))).toBeNull());
 it("preserves negative spread",()=>expect(calculateSpread(validateDeal({...d,buyerOffer:500000}))).toBe(-550000));
 it("rejects invalid amounts",()=>expect(()=>validateDeal({...d,costs:-1})).toThrow());
 it("requires evidence",()=>expect(()=>validateDeal({...d,evidence:" "})).toThrow());
});
