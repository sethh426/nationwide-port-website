import {screenHazard,screenSpecialFloodHazard,type Geometry,type HazardSource} from "./hazard-screen.js";
import {hazardFinding} from "./hazard-findings.js";
import {qualify,type QualificationInput} from "./qualification.js";
export interface ParcelGeometry {parcelId:string;geometry:Geometry}
export async function qualifyWithHazards(input:QualificationInput,geometry:ParcelGeometry|null,enabled:ReadonlySet<HazardSource>,fetcher:typeof fetch=fetch){
 const findings={...input.findings};
 const observations:Awaited<ReturnType<typeof screenHazard>>[]=[];
 if(geometry&&geometry.parcelId===input.parcelId){
 try{
 const [flood,wetlands,special]=await Promise.all([screenHazard("flood",geometry.geometry,enabled,fetcher),screenHazard("wetlands",geometry.geometry,enabled,fetcher),screenSpecialFloodHazard(geometry.geometry,enabled,fetcher)]);
 observations.push(flood,wetlands,special);
 for(const [key,observation] of [["flood",flood],["wetlands",wetlands]] as const){
 const existing=findings[key],candidate=hazardFinding(observation,key==="flood"?special:undefined);
 if(existing?.status==="verified"){
 if("outcome" in existing&&existing.outcome==="pass"&&"outcome" in candidate&&candidate.outcome==="concern")findings[key]={status:"conflicting"};
 }else if(existing&&"outcome" in existing&&existing.outcome!=="pass")continue;
 else findings[key]=candidate;
 }
 }catch{/* Invalid geometry cannot clear evidence. */}
 }
 for(const key of ["flood","wetlands"] as const){if(!findings[key]||findings[key]?.status==="preliminary"&&"outcome" in findings[key]!&&(findings[key] as {outcome:string}).outcome==="pass")findings[key]={status:"unknown"};}
 return {input:{...input,findings},qualification:qualify({...input,findings}),observations,geometryMatched:!!geometry&&geometry.parcelId===input.parcelId,coverageVerified:false as const};
}
// Geometry and existing verified findings must be resolved by trusted server adapters.
