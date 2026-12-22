import {randomUUID} from "node:crypto";
import {pool} from "../db/index.js";
import {probeFlorida} from "./florida-query.js";
export async function saveFloridaCandidate(county:number,parcelId:string,marketZip?:string){
 if(process.env.PORT_ENABLE_FL_DISCOVERY!=="true")throw Error("Florida discovery disabled");
 const result=await probeFlorida(fetch,0,county,parcelId,false,marketZip);
 if(!result.records.length)throw Error("Parcel could not be reverified");
 const r=result.records[0];
 const reported=(value:unknown)=>typeof value==="string"&&value.trim()||typeof value==="number"&&Number.isFinite(value)?{status:"reported",value,sourceUrl:result.sourceUrl,retrievedAt:result.retrievedAt}:{status:"unknown"};
 const evidence={jurisdiction:{countyCode:String(county),codeSystem:"FL_DOR"},record:{assessorPropertyId:reported(r.parcelId),useCode:reported(r.classification),assessmentFiscalYear:reported(r.assessmentYear),reportedTotalJustValue:reported(r.justValue),siteAddress:reported(r.siteAddress),zip:reported(r.zip),municipality:{status:"unknown"},acreage:reported(r.acreage)},ownershipVerified:false,buildabilityVerified:false,availabilityVerified:false};
 const saved=await pool.query("INSERT INTO port_parcel_candidates(id,state,jurisdiction_id,assessment_id,evidence) VALUES($1,'FL',$2,$3,$4::jsonb) ON CONFLICT(state,jurisdiction_id,assessment_id) DO NOTHING RETURNING id",[randomUUID(),String(county),parcelId,JSON.stringify(evidence)]);
 return {saved:!!saved.rowCount,duplicate:!saved.rowCount};
}
