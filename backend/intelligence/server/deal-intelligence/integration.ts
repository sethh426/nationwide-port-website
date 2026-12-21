import {reviewAcquisition,type BuyerCriteriaEvidence} from "./acquisition-review.js";
import type {ParcelGeometry} from "./hazard-qualification.js";
import type {HazardSource} from "./hazard-screen.js";
import {rankOpportunities,type Opportunity} from "./ranking.js";
import type {QualificationInput} from "./qualification.js";
import type {Scenario} from "./economics.js";
import type {Subject,LandSale} from "./valuation.js";
export interface OpportunityKey {id:string;parcelId:string;buyerId:string}
export interface ResolvedOffer {parcelId:string;buyerId:string;evidenceId:string;priceCents:number;expiresAt:string;status:"active"|"withdrawn"|"expired"}
export interface TrustedResolvers {
 qualification(parcelId:string):Promise<QualificationInput|null>;
 subject(parcelId:string,asOf:string):Promise<Subject|null>;
 sales(subject:Subject):Promise<readonly LandSale[]>;
 scenario(key:OpportunityKey):Promise<Scenario|null>;
 offer(key:OpportunityKey):Promise<ResolvedOffer|null>;
}
export async function evaluateResolved(keys:readonly OpportunityKey[],asOf:string,resolvers:TrustedResolvers){
 const now=Date.parse(asOf);
 if(!Number.isFinite(now)||keys.length>100)throw Error("Invalid evaluation scope");
 const seen=new Set<string>();
 const opportunities:Opportunity[]=[];
 const unavailable:{id:string;reason:string}[]=[];
 for(const key of keys){
 if(!key.id.trim()||!key.parcelId.trim()||!key.buyerId.trim()||seen.has(key.id))throw Error("Invalid opportunity identity");seen.add(key.id);
 try{
 const [qualification,subject,scenario,offer]=await Promise.all([resolvers.qualification(key.parcelId),resolvers.subject(key.parcelId,asOf),resolvers.scenario(key),resolvers.offer(key)]);
 if(!qualification||!subject||!scenario||qualification.parcelId!==key.parcelId||subject.parcelId!==key.parcelId||subject.asOf!==asOf||scenario.parcelId!==key.parcelId||scenario.buyerId!==key.buyerId)throw Error("Missing or mismatched records");
 const {documented,resolved}=resolveScenario(key,scenario,offer,now);
 const opportunity={id:key.id,qualification,subject,scenario:resolved,sales:await resolvers.sales(subject),buyerEvidenceResolved:documented};
 rankOpportunities([opportunity]);opportunities.push(opportunity);
 }catch{unavailable.push({id:key.id,reason:"Evidence unavailable or invalid"});}
 }
 return {...rankOpportunities(opportunities),unavailable};
}
// Server-only boundary: authenticated callers and concrete repository adapters are
// required. Never accept resolver implementations or evidence flags from HTTP clients.

export function resolveScenario(key:OpportunityKey,scenario:Scenario,offer:ResolvedOffer|null,now:number){
 const documented=offer!==null&&offer.status==="active"&&offer.parcelId===key.parcelId&&offer.buyerId===key.buyerId&&!!offer.evidenceId.trim()&&Number.isSafeInteger(offer.priceCents)&&offer.priceCents>0&&offer.priceCents<=100000000000&&Date.parse(offer.expiresAt)>now;
 const resolved:Scenario={...scenario,buyerPriceBasis:documented?"written_offer":"hypothetical",buyerOfferEvidenceId:documented?offer.evidenceId:undefined,buyerPriceCents:documented?offer.priceCents:scenario.buyerPriceBasis==="hypothetical"?scenario.buyerPriceCents:null};
 return {documented,resolved};
}

export interface AcquisitionResolvers extends TrustedResolvers {
 geometry(parcelId:string):Promise<ParcelGeometry|null>;
 criteria(key:OpportunityKey):Promise<BuyerCriteriaEvidence|null>;
}
export async function evaluateAcquisitions(keys:readonly OpportunityKey[],asOf:string,resolvers:AcquisitionResolvers,policy:{enabled:ReadonlySet<HazardSource>;downsideBps:number;extraCostCents:number},fetcher:typeof fetch=fetch){
 const now=Date.parse(asOf);
 if(!Number.isFinite(now)||keys.length>100)throw Error("Invalid evaluation scope");
 const seen=new Set<string>();
 const reviews:{id:string;review:Awaited<ReturnType<typeof reviewAcquisition>>}[]=[];
 const unavailable:{id:string;reason:string}[]=[];
 for(const key of keys){
 if(!key.id.trim()||!key.parcelId.trim()||!key.buyerId.trim()||seen.has(key.id))throw Error("Invalid opportunity identity");
 seen.add(key.id);
 try{
 const [qualification,subject,scenario,offer,geometry,criteria]=await Promise.all([resolvers.qualification(key.parcelId),resolvers.subject(key.parcelId,asOf),resolvers.scenario(key),resolvers.offer(key),resolvers.geometry(key.parcelId),resolvers.criteria(key)]);
 if(!qualification||!subject||!scenario||qualification.parcelId!==key.parcelId||subject.parcelId!==key.parcelId||subject.asOf!==asOf||scenario.parcelId!==key.parcelId||scenario.buyerId!==key.buyerId)throw Error("Missing or mismatched records");
 const {documented,resolved}=resolveScenario(key,scenario,offer,now);
 const review=await reviewAcquisition({qualification,subject,scenario:resolved,geometry,criteria,sales:await resolvers.sales(subject),offerResolved:documented,downsideBps:policy.downsideBps,extraCostCents:policy.extraCostCents},policy.enabled,fetcher);
 reviews.push({id:key.id,review});
 }catch{unavailable.push({id:key.id,reason:"Evidence unavailable or invalid"});}
 }
 return {reviews,unavailable,transactionAuthorized:false as const};
}
