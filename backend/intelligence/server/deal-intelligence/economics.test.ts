import {describe,it,expect} from "vitest";
import {economics,type Scenario} from "./economics.js";
const s:Scenario={parcelId:"fixture",buyerId:"fixture-buyer",buyerPriceCents:5000000,buyerPriceBasis:"hypothetical",sellerOfferCents:3500000,closingCents:100000,diligenceCents:50000,otherCents:0,earnestCents:50000,targetNetCents:1000000,reserveCents:200000};
describe("scenario economics",()=>{
 it("calculates transparent cents",()=>expect(economics(s)).toMatchObject({maximumSellerOfferCents:3650000,grossSpreadCents:1500000,potentialNetCents:1350000,reserveAdjustedNetCents:1150000,earnedRevenue:false,negotiationAuthorized:false}));
 it("does not invent missing costs",()=>expect(economics({...s,closingCents:null})).toMatchObject({maximumSellerOfferCents:null,potentialNetCents:null,meetsTarget:null}));
 it("requires written offer reference",()=>expect(()=>economics({...s,buyerPriceBasis:"written_offer"})).toThrow());
 it("rejects fractional cents",()=>expect(()=>economics({...s,closingCents:1.5})).toThrow());
 it("does not recommend a zero offer for impossible economics",()=>expect(economics({...s,buyerPriceCents:1})).toMatchObject({maximumSellerOfferCents:null,meetsTarget:false}));
});
