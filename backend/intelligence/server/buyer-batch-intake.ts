import {persistReviewedCandidate} from "./buyer-crm-intake.js";
import type {Candidate} from "./buyer-source-intake.js";
export async function persistReviewedBatch(candidates:readonly Candidate[],approved:boolean,writer= persistReviewedCandidate){
 if(!approved||candidates.length>100)throw Error("Batch not approved or exceeds limit");
 const seen=new Set<string>();let inserted=0,duplicates=0,failed=0;
 for(const candidate of candidates){
  const key=JSON.stringify([candidate.state,candidate.company.trim().toLowerCase().replace(/\s+/g," ")]);
  if(seen.has(key)){duplicates++;continue;}
  seen.add(key);
  try{const result=await writer(candidate,{approved:true});if(result.duplicate)duplicates++;else inserted++;}catch{failed++;}
 }
 return {received:candidates.length,inserted,duplicates,failed,qualified:0};
}
