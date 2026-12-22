import type {DiscoveryPropertyV1} from "./property-data-adapter.js";
import {unifiedReview} from "./unified-review.js";
import {cadastralArea} from "./parcel-area.js";
import type {ParcelGeometry} from "./hazard-qualification.js";
import type {HazardSource} from "./hazard-screen.js";
const endpoint="https://gisdata.in.gov/server/rest/services/Hosted/Parcel_Boundaries_of_Indiana_2025/FeatureServer/0/query";
export async function reviewSavedParcel(property:DiscoveryPropertyV1,enabled:ReadonlySet<HazardSource>,fetcher:typeof fetch=fetch){
 const asOf=new Date().toISOString();
 let geometry:ParcelGeometry|null=null,sourceUrl:string|null=null;
 let geometryStatus="unsupported";
 if(property.state==="IN"&&/^18\d{3}$/.test(property.jurisdictionId)&&/^[0-9]{18}$/.test(property.assessmentId)){
  geometryStatus="unavailable";
  try{
   const url=new URL(endpoint);
   url.search=new URLSearchParams({f:"json",where:"county_fips = '"+property.jurisdictionId+"' AND state_parcel_id = '"+property.assessmentId+"'",outFields:"state_parcel_id,county_fips",returnGeometry:"true",outSR:"4326",resultRecordCount:"2"}).toString();
   const response=await fetcher(url,{redirect:"error",signal:AbortSignal.timeout(12000)});
   if(!response.ok||!response.body)throw Error("Cadastral source unavailable");
   const reader=response.body.getReader();let size=0;const chunks:Uint8Array[]=[];
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1000000)throw Error("Geometry size limit");chunks.push(value);}}finally{await reader.cancel();}
   const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
   const row=data.features?.[0];
   if(data.error||data.exceededTransferLimit||data.features?.length!==1||row.attributes?.state_parcel_id!==property.assessmentId||String(row.attributes?.county_fips)!==property.jurisdictionId||!Array.isArray(row.geometry?.rings))throw Error("Ambiguous or mismatched geometry");
   const candidate:ParcelGeometry={parcelId:property.candidateId,geometry:{kind:"parcel",rings:row.geometry.rings}};
   if(!cadastralArea(candidate.geometry))throw Error("Invalid area");
   geometry=candidate;sourceUrl=url.href;geometryStatus="reported";
  }catch{/* Failed source is not negative hazard evidence. */}
 }
 const retrievedAt=new Date().toISOString();
 const area=geometry?cadastralArea(geometry.geometry):null;
 const report=await unifiedReview(property,retrievedAt,{qualification:null,geometry,site:{parcelId:property.candidateId,asOf:retrievedAt,proposedUse:"residential",lotAreaSqFt:area&&sourceUrl?{value:area.squareFeet,sourceUrl,retrievedAt,parcelId:property.candidateId}:undefined},subject:null,sales:[],scenario:null,criteria:null,offerResolved:false},{enabled,downsideBps:1000,extraCostCents:0},fetcher);
 return {...report,assessmentId:property.assessmentId,state:property.state,geometryStatus,geometrySourceUrl:sourceUrl,geometryVintage:geometry?"2025":null,cadastralArea:area,retrievedAt,requestedAt:asOf};
}
