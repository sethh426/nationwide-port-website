import {describe,it,expect,vi} from "vitest";
import {ingestSalesBatch,type BatchMapping} from "./sales-batch.js";
const source={id:"fixture",enabled:true,approvedOrigin:"https://example.org"};
const disclosures="county\tid\n1\t2",parcels="county\tsale\tapn\n1\t2\t3";
const mapping:BatchMapping={join:{disclosureKeys:["county","id"],parcelKeys:["county","sale"],parcelIdentity:"apn"},disclosureHeaders:[],parcelHeaders:[],resolve:async()=>({record:{sourceRecordId:"r",transactionId:"t",parcelId:"p",soldAt:"2026-01-01",priceCents:1000000,sourceUrl:"https://example.org/sale",retrievedAt:"2026-01-02",closed:true,armsLength:true,vacant:true,singleParcel:true},context:{parcelId:"p",marketId:"m",useClass:"residential",acres:1,distanceMiles:2}})};
describe("sales batch",()=>{
 it("connects parsing, join and normalization",async()=>expect(await ingestSalesBatch(source,disclosures,parcels,mapping)).toMatchObject({status:"processed",sales:[{transactionId:"t"}],rejected:0}));
 it("does not parse disabled sources",async()=>expect(await ingestSalesBatch({...source,enabled:false},"bad","bad",mapping)).toMatchObject({status:"disabled",sales:[]}));
 it("rejects ambiguous joins before resolution",async()=>{const resolve=vi.fn(mapping.resolve);expect(await ingestSalesBatch(source,disclosures,parcels+"\n1\t2\t4",{...mapping,resolve})).toMatchObject({sales:[],join:{ambiguous:1}});expect(resolve).not.toHaveBeenCalled();});
 it("counts unresolved evidence",async()=>expect(await ingestSalesBatch(source,disclosures,parcels,{...mapping,resolve:async()=>null})).toMatchObject({sales:[],rejected:1}));
 it("fails closed on resolver error",async()=>expect(ingestSalesBatch(source,disclosures,parcels,{...mapping,resolve:async()=>{throw Error("resolver failure")}})).rejects.toThrow());
 it("rejects schema drift",async()=>expect(ingestSalesBatch(source,disclosures,parcels,{...mapping,disclosureHeaders:["missing"]})).rejects.toThrow());
});
