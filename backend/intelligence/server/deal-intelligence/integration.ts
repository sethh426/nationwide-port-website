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
 const documented=offer!==null&&offer.status==="active"&&offer.parcelId===key.parcelId&&offer.buyerId===key.buyerId&&!!offer.evidenceId.trim()&&Number.isSafeInteger(offer.priceCents)&&offer.priceCents>0&&offer.priceCents<=100000000000&&Date.parse(offer.expiresAt)>now;
 const resolved:Scenario={...scenario,buyerPriceBasis:documented?"written_offer":"hypothetical",buyerOfferEvidenceId:documented?offer.evidenceId:undefined,buyerPriceCents:documented?offer.priceCents:scenario.buyerPriceBasis==="hypothetical"?scenario.buyerPriceCents:null};
 const opportunity={id:key.id,qualification,subject,scenario:resolved,sales:await resolvers.sales(subject),buyerEvidenceResolved:documented};
 rankOpportunities([opportunity]);opportunities.push(opportunity);
 }catch{unavailable.push({id:key.id,reason:"Evidence unavailable or invalid"});}
 }
 return {...rankOpportunities(opportunities),unavailable};
}
// Server-only boundary: authenticated callers and concrete repository adapters are
// required. Never accept resolver implementations or evidence flags from HTTP clients.
