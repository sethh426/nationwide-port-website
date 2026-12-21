export const requirements=["parcelIdentity","sellerAuthority","buyerCommitment","purchaseAgreement","assignmentPermission","jurisdictionReview","titleReview","closingInstructions","fundingConfirmation","settlementStatement"] as const;
export type Requirement=typeof requirements[number];
export interface Receipt {
 requirement:Requirement; dealId:string; parcelId:string; evidenceId:string;
 reviewedBy:string; reviewedAt:string; expiresAt:string|null;
 decision:"accepted"|"rejected"|"pending";
}
export interface ReadinessInput {dealId:string;parcelId:string;asOf:string;receipts:readonly Receipt[]}
const contract:readonly Requirement[]=requirements.slice(0,6);
const closing:readonly Requirement[]=requirements;
export function assessReadiness(input:ReadinessInput){
 const now=Date.parse(input.asOf);
 if(!input.dealId.trim()||!input.parcelId.trim()||!Number.isFinite(now))throw Error("Invalid readiness context");
 const missing:Requirement[]=[],blocked:Requirement[]=[];
 for(const requirement of requirements){
 const candidates=input.receipts.filter(r=>r.requirement===requirement);
 if(!candidates.length){missing.push(requirement);continue;}
 if(candidates.length!==1){blocked.push(requirement);continue;}
 const r=candidates[0], reviewed=Date.parse(r.reviewedAt),expires=r.expiresAt===null?null:Date.parse(r.expiresAt);
 if(r.dealId!==input.dealId||r.parcelId!==input.parcelId||!r.evidenceId.trim()||!r.reviewedBy.trim()||!Number.isFinite(reviewed)||reviewed>now||(expires!==null&&(!Number.isFinite(expires)||expires<=now||expires<=reviewed))||r.decision!=="accepted")blocked.push(requirement);
 }
 const unresolved=new Set([...missing,...blocked]);
 return {dealId:input.dealId,parcelId:input.parcelId,missing,blocked,
 contractReviewEvidenceComplete:contract.every(k=>!unresolved.has(k)),
 closingReviewEvidenceComplete:closing.every(k=>!unresolved.has(k)),
 executionAuthorized:false as const,earnedRevenue:false as const};
}
// Only trusted server-resolved receipts may enter this pure evaluator.
// This is an evidence checklist, not legal approval or a transaction state mutation.
// Existing deal engine remains the authoritative transaction ledger.
