import {describe,it,expect} from "vitest";
import {valueLand,type LandSale,type Subject} from "./valuation.js";
const subject:Subject={parcelId:"fixture-subject",marketId:"fixture-market",useClass:"residential",acres:1,asOf:"2026-12-21T00:00:00Z"};
const sales:LandSale[]=Array.from({length:5},(_,i)=>({transactionId:"fixture-"+i,parcelId:"parcel-"+i,marketId:subject.marketId,useClass:subject.useClass,soldAt:"2026-09-01",retrievedAt:"2026-10-01",priceCents:(i+1)*1000000,acres:1,distanceMiles:2,saleType:"closed",armsLength:true,vacant:true,singleParcel:true,sourceUrl:"https://example.invalid/fixture"}));
describe("land valuation",()=>{
 it("calculates empirical quartiles",()=>expect(valueLand(subject,sales).range).toEqual({lowCents:2000000,medianCents:3000000,highCents:4000000}));
 it("withholds sparse estimates",()=>expect(valueLand(subject,sales.slice(0,4)).range).toBeNull());
 it("excludes asking prices",()=>expect(valueLand(subject,[...sales.slice(0,4),{...sales[4],saleType:"asking"}]).range).toBeNull());
 it("excludes unknown arms length",()=>expect(valueLand(subject,[...sales.slice(0,4),{...sales[4],armsLength:null}]).range).toBeNull());
 it("does not count identical transactions twice",()=>expect(valueLand(subject,[...sales.slice(0,4),sales[0]]).range).toBeNull());
 it("rejects conflicting transactions",()=>expect(valueLand(subject,[...sales,{...sales[0],priceCents:999}]).range).toBeNull());
 it("excludes repeat parcels",()=>expect(valueLand(subject,[...sales.slice(0,4),{...sales[4],parcelId:sales[0].parcelId}]).range).toBeNull());
 it("rejects future sales",()=>expect(valueLand(subject,[...sales.slice(0,4),{...sales[4],soldAt:"2027-01-01"}]).range).toBeNull());
 it("rejects insecure provenance",()=>expect(valueLand(subject,[...sales.slice(0,4),{...sales[4],sourceUrl:"http://example.invalid"}]).range).toBeNull());
});
it("rejects impossible dates, duplicate parcel aliases and pending prices",()=>{
 for(const extra of [{soldAt:"2026-02-30"},{parcelId:" PARCEL-0 "},{saleType:"pending" as const,priceCents:999999999}])
 expect(valueLand(subject,[...sales.slice(0,4),{...sales[4],...extra}]).range).toBeNull();
});
it("does not move the lower quartile based on one exceptionally high sale",()=>{
 const prices=sales.map((row,i)=>({...row,distanceMiles:.5,soldAt:"2026-0"+(i+4)+"-01",priceCents:i===4?99999999:1000000}));
 expect(valueLand({...subject,basis:"similar_lot"},prices).range?.lowCents).toBe(1000000);
});
