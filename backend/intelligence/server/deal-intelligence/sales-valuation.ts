import {ingestSalesBatch,type BatchMapping} from "./sales-batch.js";
import type {SaleSource} from "./sale-ingestion.js";
import {valueLand,type Subject} from "./valuation.js";
export async function evaluateSalesExport(subject:Subject,source:SaleSource,disclosureText:string,parcelText:string,mapping:BatchMapping){
 const batch=await ingestSalesBatch(source,disclosureText,parcelText,mapping);
 const valuation=valueLand(subject,batch.sales);
 return {sourceId:source.id,sourceStatus:batch.status,valuation,audit:{normalized:batch.sales.length,rejected:batch.rejected,join:batch.join},productionVerified:false as const};
}
// Trusted caller must establish subject-relative distances and historical parcel context.
// No raw disclosure rows or contact information are returned.
