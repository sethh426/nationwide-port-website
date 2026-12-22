import {randomUUID} from "node:crypto";
import {pool} from "../db/index.js";
import {queryIndiana} from "./indiana-query.js";
export async function saveIndianaCandidate(countyFips:string,assessmentId:string,zip?:string){
 if(process.env.PORT_ENABLE_IN_DISCOVERY!=="true")throw Error("Indiana discovery disabled");
 const result=await queryIndiana(countyFips,0,fetch,assessmentId,true,true,zip);
 if(result.records.length!==1)throw Error("Parcel identity missing or ambiguous");
 const r=result.records[0];
 const reported=(value:string|number|null)=>value===null?{status:"unknown"}:{status:"reported",value,sourceUrl:r.sourceUrl,retrievedAt:r.retrievedAt};
 const evidence={jurisdiction:{countyFips},record:{assessorPropertyId:reported(r.assessmentId),siteAddress:reported(r.siteAddress),municipality:reported(r.city),zip:reported(r.zip),useCode:reported(String(r.classification)),acreage:{status:"unknown"}},datasetYear:2025,ownershipVerified:false,buildabilityVerified:false,availabilityVerified:false};
 const saved=await pool.query("INSERT INTO port_parcel_candidates(id,state,jurisdiction_id,assessment_id,evidence) VALUES($1,'IN',$2,$3,$4::jsonb) ON CONFLICT(state,jurisdiction_id,assessment_id) DO NOTHING RETURNING id",[randomUUID(),countyFips,assessmentId,JSON.stringify(evidence)]);
 return {saved:!!saved.rowCount,duplicate:!saved.rowCount};
}
