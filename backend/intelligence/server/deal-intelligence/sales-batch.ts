import {parseSalesTsv} from "./sales-tsv.js";
import {joinSingleParcelSales,type JoinSchema} from "./sales-join.js";
import {normalizeSale,type SaleRecord,type SaleSource,type SaleParcelContext} from "./sale-ingestion.js";
import type {LandSale} from "./valuation.js";
type Row=Readonly<Record<string,string>>;
export interface BatchMapping {
 join:JoinSchema;
 disclosureHeaders:readonly string[];
 parcelHeaders:readonly string[];
 resolve(disclosure:Row,parcel:Row):Promise<{record:SaleRecord;context:SaleParcelContext}|null>;
}
export async function ingestSalesBatch(source:SaleSource,disclosureText:string,parcelText:string,mapping:BatchMapping){
 if(!source.enabled)return {status:"disabled" as const,sales:[] as LandSale[],rejected:0,join:null};
 const disclosures=parseSalesTsv(disclosureText,[...mapping.disclosureHeaders,...mapping.join.disclosureKeys]);
 const parcels=parseSalesTsv(parcelText,[...mapping.parcelHeaders,...mapping.join.parcelKeys,mapping.join.parcelIdentity]);
 const {matched,...join}=joinSingleParcelSales(disclosures,parcels,mapping.join);
 const sales:LandSale[]=[];let rejected=0;
 for(const pair of matched){
 const resolved=await mapping.resolve(pair.disclosure,pair.parcel);
 const sale=resolved?normalizeSale(source,resolved.record,resolved.context):null;
 if(sale)sales.push(sale);else rejected++;
 }
 return {status:"processed" as const,sales,rejected,join};
}
// Mapping must be server-owned, schema-versioned and resolve historical evidence.
// Resolver errors abort the batch; no partial success is published.
