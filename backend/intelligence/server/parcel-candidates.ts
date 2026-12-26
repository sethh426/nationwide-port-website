import {listingChecked} from "./evidence-policy.js";
import {indianaOwnerReview} from "./indiana-owner-review.js";
import {toPropertyData} from "./property-data-contract.js";
import {probeFlorida} from "./florida-query.js";
import {encryptRecord} from "./encryption.js";
import {addParcel,listingState,overlayListings,withListingLock} from "./parcel-store.js";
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
 return addParcel("MA",String(townId),assessmentId,evidence);
}
export async function listParcelCandidates(){
 const result=await pool.query("SELECT id,state,jurisdiction_id,assessment_id,evidence,status,created_at FROM port_parcel_candidates ORDER BY created_at DESC LIMIT 100");
 await overlayListings(pool,result.rows);
 return result.rows.map(row=>({...row,propertyData:toPropertyData(row)}));
}

export async function researchCandidateOwner(id:string,proof?:{listingOn:string;source:string;listingStatus:string;listingCrossSource:string}){
 if(!/^[a-f0-9-]{36}$/i.test(id))throw new CandidateInputError("Invalid candidate");
 if(!proof||!listingChecked({...proof,listingSource:proof.source,listingOn:proof.listingOn}))return null;
 const result=await pool.query("SELECT state,jurisdiction_id,assessment_id,evidence->>'listedAt' AS listed FROM port_parcel_candidates WHERE id=$1 AND status NOT IN ('archived','rejected')",[id]);
 const candidate=result.rows[0];if(!candidate || candidate.listed||(await listingState(pool,id))?.listedAt)return null;
 if(candidate.state==="FL"){
 if(process.env.PORT_ENABLE_FL_DISCOVERY!=="true")throw Error("Source disabled");
 const result=await probeFlorida(fetch,0,Number(candidate.jurisdiction_id),candidate.assessment_id,true);const r=result.records[0];if(!r)return null;
 const reported=(value:unknown)=>typeof value==="string"&&value.trim()||typeof value==="number"&&Number.isFinite(value)?{status:"reported" as const,value:String(value),sourceUrl:result.sourceUrl,retrievedAt:result.retrievedAt}:{status:"unknown" as const};
 return {owner:reported(r.assessorOwner),assessmentYear:reported(r.assessmentYear),deedBook:reported(null),deedPage:reported(null),registeredLandId:reported(null),ownershipVerified:false};
 }
 if(candidate.state!=="MA")return null;
 if(process.env.PORT_ENABLE_MA_DISCOVERY!=="true")throw Error("Source disabled");
 const records=await queryMassachusetts(Number(candidate.jurisdiction_id),fetch,candidate.assessment_id,true);
 const record=records[0];if(!record)return null;
 return {owner:record.assessorOwner,assessmentYear:record.assessmentFiscalYear,deedBook:record.deedBook,deedPage:record.deedPage,registeredLandId:record.registeredLandId,ownershipVerified:false};
}

export async function createSellerProspect(id:string,listingCheck?:{source:string;listingOn:string;listingStatus:string;listingCrossSource:string;checked:string;buyer:string;index:number;revision:string;conditionsReviewed?:boolean;conditionEvidence?:string},expectedEvidence?:object,listingId?:string,ownerReview?:unknown){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))throw new CandidateInputError("Invalid candidate");
 const candidate=(await pool.query("SELECT id,state,jurisdiction_id,assessment_id,evidence FROM port_parcel_candidates WHERE id=$1 AND state IN ('MA','FL','IN') AND status NOT IN ('archived','rejected')",[id])).rows[0];
 if(!candidate)return null;
 if(!listingCheck||!listingChecked({...listingCheck,listingSource:listingCheck.source,listingOn:listingCheck.listingOn}))throw new CandidateInputError("Check listing status in acquisitions");
 if(candidate.evidence.listedAt||(await listingState(pool,id))?.id!==listingId||JSON.stringify(candidate.evidence)!==JSON.stringify(expectedEvidence))
   throw new CandidateInputError("Parcel record changed");
 const existing=await pool.query("SELECT id FROM port_inquiries WHERE id=$1",[id]);
 if(existing.rowCount)return {id,duplicate:true};
 const ownerProof=candidate.state==="IN" ? indianaOwnerReview(ownerReview) : null;
 if(candidate.state==="IN" && (process.env.PORT_ENABLE_IN_DISCOVERY!=="true" || !ownerProof))
   throw new CandidateInputError("Record two independent reviewed Indiana ownership sources");
 const evidence=ownerProof ? {owner:{status:"reported" as const,value:ownerProof.ownerRecord,
   sourceUrl:ownerProof.ownerSource,retrievedAt:ownerProof.ownerOn},ownershipVerified:false}
   : await researchCandidateOwner(id,listingCheck);
 if(!evidence||evidence.owner.status!=="reported")throw new CandidateInputError("Owner evidence unavailable");
 const property=[candidate.evidence.record?.siteAddress?.value,candidate.evidence.jurisdiction?.town?.value,
   candidate.state==="FL"?"DOR county "+candidate.jurisdiction_id+" parcel "+candidate.assessment_id:
   candidate.state==="IN"?"County FIPS "+candidate.jurisdiction_id+" parcel "+candidate.assessment_id:null,candidate.state].filter(Boolean).join(", ");
 const payload={listingCheck,name:evidence.owner.value,email:"",property,
   details:"Origin: Parcel research (not an inbound inquiry)\nContact: Not verified\nSeller interest: Unknown\nNext action: Verify current title and lawful contact channel",
   origin:"parcel_research",parcelCandidateId:id,ownershipEvidence:evidence,...(ownerProof?{ownerProof}:{})};
 return withListingLock(id,listingId,async(c,listed)=>{
 if(listed)throw new CandidateInputError("Check listing status in acquisitions");
 const result=await c.query("INSERT INTO port_inquiries(id,role,payload) SELECT id,'landowner',$2 FROM port_parcel_candidates WHERE id=$1 AND state=$3 AND jurisdiction_id=$4 AND assessment_id=$5 AND evidence=$6::jsonb AND status NOT IN ('archived','rejected') ON CONFLICT(id) DO NOTHING RETURNING id",[id,encryptRecord(payload,"inquiry:"+id),candidate.state,candidate.jurisdiction_id,candidate.assessment_id,JSON.stringify(candidate.evidence)]);
 if(!result.rowCount && !(await c.query("SELECT 1 FROM port_inquiries WHERE id=$1",[id])).rowCount)throw new CandidateInputError("Parcel changed during owner research");
 return {id,duplicate:!result.rowCount};
 });
}
