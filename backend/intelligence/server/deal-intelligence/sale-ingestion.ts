import type {LandSale} from "./valuation.js";
export interface SaleRecord {
 sourceRecordId:string;
 transactionId:string;
 parcelId:string;
 soldAt:string;
 priceCents:number;
 sourceUrl:string;
 retrievedAt:string;
 closed:boolean|null;
 armsLength:boolean|null;
 vacant:boolean|null;
 singleParcel:boolean|null;
}
export interface SaleParcelContext {
 parcelId:string; marketId:string; useClass:string; acres:number; distanceMiles:number;
}
export interface SaleSource {
 id:string;
 enabled:boolean;
 approvedOrigin:string;
}
export function normalizeSale(source:SaleSource,record:SaleRecord,context:SaleParcelContext):LandSale|null {
 if(!source.enabled||!source.id.trim()||!record.sourceRecordId.trim()||!record.transactionId.trim()||!record.parcelId.trim()||record.parcelId!==context.parcelId)return null;
 try{const url=new URL(record.sourceUrl);if(url.protocol!=="https:"||url.username||url.password||url.origin!==source.approvedOrigin)return null;}catch{return null;}
 if(record.closed!==true||record.armsLength!==true||record.vacant!==true||record.singleParcel!==true)return null;
 if(!Number.isSafeInteger(record.priceCents)||record.priceCents<=0||!Number.isFinite(context.acres)||context.acres<=0||!Number.isFinite(context.distanceMiles)||context.distanceMiles<0||!context.marketId.trim()||!context.useClass.trim())return null;
 const sold=Date.parse(record.soldAt),retrieved=Date.parse(record.retrievedAt);
 if(!Number.isFinite(sold)||!Number.isFinite(retrieved)||retrieved<sold)return null;
 return {transactionId:record.transactionId,parcelId:record.parcelId,marketId:context.marketId,useClass:context.useClass,soldAt:record.soldAt,priceCents:record.priceCents,acres:context.acres,distanceMiles:context.distanceMiles,saleType:"closed",armsLength:true,vacant:true,singleParcel:true,sourceUrl:record.sourceUrl,retrievedAt:record.retrievedAt};
}
// Trusted adapters must establish canonical transaction IDs across sources, historical vacant status, and parcel identity.
// Source configuration and parcel context must come from trusted server resolvers, not request payloads.
