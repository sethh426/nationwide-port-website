import {describe,it,expect} from "vitest";
import {normalizeSale,type SaleRecord} from "./sale-ingestion.js";
const source={id:"synthetic",enabled:true,approvedOrigin:"https://example.org"};
const record:SaleRecord={sourceRecordId:"r1",transactionId:"t1",parcelId:"p1",soldAt:"2026-01-01",priceCents:1000000,sourceUrl:"https://example.org/sale/1",retrievedAt:"2026-01-02",closed:true,armsLength:true,vacant:true,singleParcel:true};
const context={parcelId:"p1",marketId:"m1",useClass:"residential",acres:1,distanceMiles:2};
describe("sale ingestion",()=>{
 it("normalizes a complete synthetic record",()=>expect(normalizeSale(source,record,context)).toMatchObject({transactionId:"t1",saleType:"closed",priceCents:1000000}));
 it("rejects disabled sources",()=>expect(normalizeSale({...source,enabled:false},record,context)).toBeNull());
 it("rejects foreign origins",()=>expect(normalizeSale(source,{...record,sourceUrl:"https://example.org.evil.test/sale"},context)).toBeNull());
 it("rejects parcel mismatch",()=>expect(normalizeSale(source,record,{...context,parcelId:"p2"})).toBeNull());
 it("rejects unverified classifications",()=>{for(const key of ["closed","armsLength","vacant","singleParcel"] as const)expect(normalizeSale(source,{...record,[key]:null},context)).toBeNull();});
 it("rejects invalid price",()=>expect(normalizeSale(source,{...record,priceCents:NaN},context)).toBeNull());
 it("rejects invalid provenance dates",()=>expect(normalizeSale(source,{...record,retrievedAt:"2025-01-01"},context)).toBeNull());
 it("rejects invalid parcel acreage",()=>expect(normalizeSale(source,record,{...context,acres:0})).toBeNull());
});
