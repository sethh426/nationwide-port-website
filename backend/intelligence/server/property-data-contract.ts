// Discovery-owned interface for downstream qualification. Unknown is never zero.
export type PropertyEvidence<T>={status:"unknown"}|{status:"reported";value:T;sourceUrl:string;retrievedAt:string};
export interface PropertyDataV1 {
 version:1; candidateId:string; state:string; jurisdictionId:string; jurisdictionCodeSystem:"MA_TOWN"|"US_COUNTY_FIPS"|"FL_DOR"; assessmentId:string;
 address:PropertyEvidence<string>; municipality:PropertyEvidence<string>; acreage:PropertyEvidence<number>; useCode:PropertyEvidence<string>;
 assessedLandValue:PropertyEvidence<number>; reportedTotalJustValue:PropertyEvidence<number>;
 ownershipVerified:false; buildabilityVerified:false; availabilityVerified:false;
}
function field<T extends string|number>(v:unknown,kind:"string"|"number"):PropertyEvidence<T>{
 if(!v||typeof v!=="object")return {status:"unknown"};
 const x=v as Record<string,unknown>;
 if(x.status!=="reported"||typeof x.value!==kind||kind==="number"&&!Number.isFinite(x.value)||kind==="string"&&!String(x.value).trim()||typeof x.sourceUrl!=="string"||!x.sourceUrl.startsWith("https://")||typeof x.retrievedAt!=="string"||!Number.isFinite(Date.parse(x.retrievedAt)))return {status:"unknown"};
 return {status:"reported",value:x.value as T,sourceUrl:x.sourceUrl,retrievedAt:x.retrievedAt};
}
export function toPropertyData(row:{id:string;state:string;jurisdiction_id:string;assessment_id:string;evidence:{record:Record<string,unknown>}}):PropertyDataV1{
 const system=row.state==="MA"?"MA_TOWN":row.state==="IN"?"US_COUNTY_FIPS":row.state==="FL"?"FL_DOR":null;
 if(!system)throw Error("Unsupported property jurisdiction");
 const r=row.evidence.record;
 return {version:1,candidateId:row.id,state:row.state,jurisdictionId:row.jurisdiction_id,jurisdictionCodeSystem:system,assessmentId:row.assessment_id,address:field<string>(r.siteAddress,"string"),municipality:field<string>(r.municipality,"string"),acreage:field<number>(r.acreage,"number"),useCode:field<string>(r.useCode,"string"),assessedLandValue:field<number>(r.assessedLandValue,"number"),reportedTotalJustValue:field<number>(r.reportedTotalJustValue,"number"),ownershipVerified:false,buildabilityVerified:false,availabilityVerified:false};
}
