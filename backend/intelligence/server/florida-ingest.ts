import {probeFlorida} from "./florida-query.js";
import {saveFloridaCandidate} from "./florida-candidates.js";
import {createSellerProspect} from "./parcel-candidates.js";
import {pool} from "../db/index.js";
// Explicit operator invocation only. No outreach, no automatic title verification.
export async function ingestFlorida(county:number,limit=25){
 if(process.env.PORT_ENABLE_FL_DISCOVERY!=="true")throw Error("Florida discovery disabled");
 if(!Number.isInteger(county)||county<11||county>77||!Number.isInteger(limit)||limit<1||limit>25)throw Error("Invalid ingestion scope");
 const stats={discovered:0,saved:0,duplicates:0,sellerCreated:0,sellerDuplicates:0,ownerUnavailable:0,failed:0};
 const seen=new Set<string>();let offset=0;
 for(let page=0;page<10&&seen.size<limit;page++){
 const batch=await probeFlorida(fetch,offset,county);
 for(const record of batch.records){
 if(seen.size>=limit)break;
 if(seen.has(record.parcelId))continue;
 seen.add(record.parcelId);stats.discovered++;
 try{
 const result=await saveFloridaCandidate(county,record.parcelId);
 if(result.saved)stats.saved++;else stats.duplicates++;
 const row=(await pool.query("SELECT id,status FROM port_parcel_candidates WHERE state='FL' AND jurisdiction_id=$1 AND assessment_id=$2",[String(county),record.parcelId])).rows[0];
 if(!row||["archived","rejected"].includes(row.status))continue;
 const prospect=await createSellerProspect(row.id);
 if(!prospect)stats.ownerUnavailable++;else if(prospect.duplicate)stats.sellerDuplicates++;else stats.sellerCreated++;
 }catch{stats.failed++;}
 }
 if(batch.nextOffset===null||batch.nextOffset<=offset)break;
 offset=batch.nextOffset;
 }
 return stats;
}
