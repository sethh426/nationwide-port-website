import type {Candidate} from "./buyer-source-intake.js";
import {saveBuyer} from "./buyer-intelligence.js";
// Called only after authenticated review; discovered companies are not verified buyers.
export function candidateToBuyer(candidate:Candidate){
 return {name:candidate.company,email:"",phone:"",source:candidate.sourceUrl,state:candidate.state,town:"",notes:JSON.stringify({stage:"discovered",recordId:candidate.recordId,retrievedAt:candidate.retrievedAt}),minAcres:null,maxAcres:null,budget:null,demandConfirmed:false,doNotContact:true};
}
export async function persistReviewedCandidate(candidate:Candidate,review:{approved:boolean},writer:typeof saveBuyer=saveBuyer){
 if(!review.approved)throw new Error("Authenticated review approval required");
 return writer(candidateToBuyer(candidate));
}
