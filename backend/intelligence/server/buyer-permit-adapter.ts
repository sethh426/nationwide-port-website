// Offline adapter; source activation requires separate server-side approval.
import {normalizeAuthorizedCandidates} from "./buyer-source-intake.js";
export const chicagoPermitEndpoint="https://data.cityofchicago.org/resource/ydr8-5enu.json";
export function chicagoPermitQuery(limit=100){
 if(!Number.isInteger(limit)||limit<1||limit>100)throw new Error("Invalid limit");
 const url=new URL(chicagoPermitEndpoint);
 url.searchParams.set("$limit",String(limit));
 url.searchParams.set("$order","issue_date DESC,id ASC");
 url.searchParams.set("$where","permit_type = 'PERMIT - NEW CONSTRUCTION'");
 url.searchParams.set("$select",["id","permit_type",...Array.from({length:15},(_,i)=>["contact_"+(i+1)+"_type","contact_"+(i+1)+"_name"]).flat()].join(","));
 return url.href;
}
export function parseChicagoPermits(payload:unknown,approved:boolean,retrievedAt:string){
 if(!approved)throw new Error("Source approval required");
 if(!Array.isArray(payload)||payload.length>100)throw new Error("Invalid permit batch");
 const candidates=[];
 for(const row of payload){
  if(!row||typeof row!=="object"||typeof row.id!=="string")throw new Error("Invalid permit record");
  if(!/^PERMIT\s*-\s*NEW CONSTRUCTION$/i.test(String(row.permit_type??"")))continue;
  for(let i=1;i<=15;i++){
   const role=row["contact_"+i+"_type"],name=row["contact_"+i+"_name"];
   if(typeof role!=="string"||!/^(?:contractor-)?general contractor$/i.test(role.trim())||typeof name!=="string"||!name.trim())continue;
   // Conservative business-entity filter; sole proprietors require manual review.
   if(!/\b(LLC|L\.L\.C\.|INC\.?|CORP\.?|LTD\.?)$/i.test(name.trim()))continue;
   candidates.push({company:name,state:"IL",recordId:row.id,retrievedAt});
  }
 }
 if(candidates.length>500)throw new Error("Candidate batch exceeds limit");
 return normalizeAuthorizedCandidates(candidates,{approved,sourceUrl:chicagoPermitEndpoint});
}
