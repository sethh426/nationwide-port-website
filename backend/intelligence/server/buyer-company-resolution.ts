import type {Candidate} from "./buyer-source-intake.js";
export type CompanyReviewGroup={reviewKey:string; company:string; state:string; evidence:Candidate[]; identityVerified:false; demandConfirmed:false};
// Exact normalized names within a state are review suggestions, not legal identity merges.
export function groupCompanyCandidates(candidates:readonly Candidate[]):CompanyReviewGroup[]{
 const groups=new Map<string,CompanyReviewGroup>();
 for(const candidate of candidates){
  const key=JSON.stringify([candidate.state,candidate.company.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ")]);
  let group=groups.get(key);
  if(!group){group={reviewKey:key,company:candidate.company,state:candidate.state,evidence:[],identityVerified:false,demandConfirmed:false};groups.set(key,group);}
  if(!group.evidence.some(e=>e.sourceUrl===candidate.sourceUrl&&e.recordId===candidate.recordId))group.evidence.push(candidate);
 }
 return [...groups.values()];
}
