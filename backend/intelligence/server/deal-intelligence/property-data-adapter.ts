import {qualifyWithHazards,type ParcelGeometry} from "./hazard-qualification.js";
import type {HazardSource} from "./hazard-screen.js";
import type {QualificationInput} from "./qualification.js";
type Evidence<T>={status:"unknown"}|{status:"reported";value:T;sourceUrl:string;retrievedAt:string};
// Structural consumer contract pinned to Agent 1 PR 23 property-data-contract.ts.
export interface DiscoveryPropertyV1 {
 version:1;candidateId:string;state:string;jurisdictionId:string;jurisdictionCodeSystem:"MA_TOWN"|"US_COUNTY_FIPS"|"FL_DOR";assessmentId:string;
 address:Evidence<string>;municipality:Evidence<string>;acreage:Evidence<number>;useCode:Evidence<string>;assessedLandValue:Evidence<number>;reportedTotalJustValue:Evidence<number>;
 ownershipVerified:false;buildabilityVerified:false;availabilityVerified:false;
}
export function adaptProperty(p:DiscoveryPropertyV1,asOf:string):QualificationInput{
 const now=Date.parse(asOf);
 if(p.version!==1||!p.candidateId.trim()||!p.assessmentId.trim()||!p.jurisdictionId.trim()||!Number.isFinite(now))throw Error("Invalid property identity");
 const expected=p.state==="IN"?"US_COUNTY_FIPS":p.state==="MA"?"MA_TOWN":p.state==="FL"?"FL_DOR":null;
 if(!expected||p.jurisdictionCodeSystem!==expected)throw Error("Jurisdiction mismatch");
 const unknown={status:"unknown"} as const;
 let acreage:Evidence<number>=unknown;
 if(p.acreage.status==="reported"){try{const u=new URL(p.acreage.sourceUrl),t=Date.parse(p.acreage.retrievedAt);if(u.protocol==="https:"&&!u.username&&!u.password&&Number.isFinite(t)&&t<=now&&Number.isFinite(p.acreage.value)&&p.acreage.value>0)acreage=p.acreage;}catch{}}
 return {parcelId:p.candidateId,parcel:{state:p.state,county:"",apn:"",acreage,zoning:unknown,legalAccess:unknown,utilities:unknown,floodHazard:unknown,wetlands:unknown},findings:{}};
}
export async function reportProperty(p:DiscoveryPropertyV1,asOf:string,geometry:ParcelGeometry|null,enabled:ReadonlySet<HazardSource>,fetcher:typeof fetch=fetch){
 const input=adaptProperty(p,asOf);
 const result=await qualifyWithHazards(input,geometry,enabled,fetcher);
 return {candidateId:p.candidateId,assessmentId:p.assessmentId,jurisdictionId:p.jurisdictionId,state:p.state,reportedAcreage:input.parcel.acreage,qualification:result.qualification,hazardObservations:result.observations,valuation:{status:"unavailable",range:null,reason:"No verified comparable sales or market/use classification"},maximumAcquisitionOfferCents:null,assignmentMarginCents:null,buyerCompatibility:"unknown",buildabilityVerified:false as const};
}
// Assessment IDs are not assumed to be APNs; jurisdiction IDs are not county names.
// Assessment values and use codes are not market prices or zoning permissions.
