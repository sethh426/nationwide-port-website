import {describe,it,expect} from "vitest";
import {stressPrice} from "./price-stress.js";
import type {Scenario} from "./economics.js";
const s:Scenario={parcelId:"p",buyerId:"b",buyerPriceBasis:"written_offer",buyerOfferEvidenceId:"e",buyerPriceCents:5000000,sellerOfferCents:3000000,closingCents:100000,diligenceCents:50000,otherCents:50000,earnestCents:100000,targetNetCents:1000000,reserveCents:200000};
describe("price stress",()=>{
 it("calculates base and downside in integer cents",()=>expect(stressPrice(s,1000,100000)).toMatchObject({base:{maximumSellerOfferCents:3600000,potentialNetCents:1800000},stressed:{maximumSellerOfferCents:3000000,potentialNetCents:1200000,buyerPriceBasis:"hypothetical"},breakEvenBuyerPriceCents:3200000}));
 it("does not treat unknown costs as zero",()=>expect(stressPrice({...s,otherCents:null},1000,100000)).toMatchObject({breakEvenBuyerPriceCents:null,stressed:{maximumSellerOfferCents:null}}));
 it("rejects invalid stress inputs",()=>expect(()=>stressPrice(s,10001,0)).toThrow());
});
