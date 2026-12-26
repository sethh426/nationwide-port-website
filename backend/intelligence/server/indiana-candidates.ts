import {addParcel} from "./parcel-store.js";
import {queryIndiana} from "./indiana-query.js";
import {indianaGeometry} from "./deal-intelligence/indiana-geometry.js";
export async function prepareIndianaCandidate(r: Awaited<ReturnType<typeof queryIndiana>>["records"][number]) {
 const countyFips=r.countyFips, assessmentId=r.assessmentId;
 const reported=(value:string|number|null)=>value===null?{status:"unknown"}:{status:"reported",value,sourceUrl:r.sourceUrl,retrievedAt:r.retrievedAt};
 const boundary=await indianaGeometry(countyFips,assessmentId,assessmentId);
 const acreage=boundary?{status:"reported",value:boundary.area.acres,sourceUrl:boundary.sourceUrl,retrievedAt:boundary.retrievedAt}:{status:"unknown"};
 const evidence={acreageBasis:boundary?"2025 cadastral polygon; not surveyed":null,jurisdiction:{countyFips},record:{assessorPropertyId:reported(r.assessmentId),siteAddress:reported(r.siteAddress),municipality:reported(r.city),zip:reported(r.zip),useCode:reported(String(r.classification)),acreage},datasetYear:2025,ownershipVerified:false,buildabilityVerified:false,availabilityVerified:false};
 return {state:"IN",jurisdiction_id:countyFips,assessment_id:assessmentId,evidence};
}
export async function saveIndianaCandidate(countyFips:string,assessmentId:string){
 if(process.env.PORT_ENABLE_IN_DISCOVERY!=="true")throw Error("Indiana discovery disabled");
 const result=await queryIndiana(countyFips,0,fetch,assessmentId,true,true);
 if(result.records.length!==1)throw Error("Parcel identity missing or ambiguous");
 const candidate=await prepareIndianaCandidate(result.records[0]);
 return addParcel(candidate.state,candidate.jurisdiction_id,candidate.assessment_id,candidate.evidence);
}
