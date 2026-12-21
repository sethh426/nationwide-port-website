import {randomUUID} from "node:crypto";
import {pool} from "../db/index.js";
import {queryMassachusetts} from "./massachusetts-query.js";
import {getMunicipalities} from "./massachusetts-crosswalk.js";
export class CandidateInputError extends Error {}
export async function saveMassachusettsCandidate(input:unknown){
 if(!input||typeof input!=="object")throw new CandidateInputError("Invalid request");
 const {townId,assessmentId}=input as Record<string,unknown>;
 if(typeof townId!=="number"||!Number.isInteger(townId)||townId<1||townId>351||typeof assessmentId!=="string"||!assessmentId.trim()||assessmentId.length>300)throw new CandidateInputError("Invalid parcel identity");
 if(process.env.PORT_ENABLE_MA_DISCOVERY!=="true")throw Error("Source disabled");
 const jurisdiction=(await getMunicipalities()).find(x=>x.townId===townId);
 if(!jurisdiction)throw Error("Jurisdiction unavailable");
 const record=(await queryMassachusetts(townId,fetch,assessmentId)).find((x:ReturnType<typeof import("./massachusetts-record.js").normalizeMassachusettsRecord>)=>x.assessorPropertyId.status==="reported"&&x.assessorPropertyId.value===assessmentId);
 if(!record)throw new CandidateInputError("Parcel no longer present in verified results");
 const evidence={jurisdiction,record,buildabilityVerified:false,ownershipVerified:false,availabilityVerified:false};
 const result=await pool.query("INSERT INTO port_parcel_candidates(id,state,jurisdiction_id,assessment_id,evidence) VALUES($1,'MA',$2,$3,$4::jsonb) ON CONFLICT(state,jurisdiction_id,assessment_id) DO NOTHING RETURNING id",[randomUUID(),String(townId),assessmentId,JSON.stringify(evidence)]);
 return {saved:!!result.rowCount,duplicate:!result.rowCount};
}
export async function listParcelCandidates(){
 const result=await pool.query("SELECT id,state,jurisdiction_id,assessment_id,evidence,status,created_at FROM port_parcel_candidates ORDER BY created_at DESC LIMIT 100");
 return result.rows;
}
