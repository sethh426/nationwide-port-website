import {qualifyWithHazards,type ParcelGeometry} from "./hazard-qualification.js";
import type {HazardSource} from "./hazard-screen.js";
import type {QualificationInput} from "./qualification.js";
import {valueLand,type Subject,type LandSale} from "./valuation.js";
import {stressPrice} from "./price-stress.js";
import type {Scenario} from "./economics.js";
export interface BuyerCriteriaEvidence {buyerId:string;parcelId:string;evidenceId:string;status:"criteria_match"|"needs_evidence"|"incompatible"}
export async function reviewAcquisition(input:{qualification:QualificationInput;geometry:ParcelGeometry|null;subject:Subject;sales:readonly LandSale[];scenario:Scenario;criteria:BuyerCriteriaEvidence|null;offerResolved:boolean;downsideBps:number;extraCostCents:number},enabled:ReadonlySet<HazardSource>,fetcher:typeof fetch=fetch){
 const {qualification,subject,scenario,criteria}=input;
 if(qualification.parcelId!==subject.parcelId||subject.parcelId!==scenario.parcelId)throw Error("Parcel mismatch");
 const hazards=await qualifyWithHazards(qualification,input.geometry,enabled,fetcher);
 const valuation=valueLand(subject,input.sales);
 const documented=input.offerResolved===true&&scenario.buyerPriceBasis==="written_offer";
 const resolved= documented?scenario:{...scenario,buyerPriceBasis:"hypothetical" as const,buyerOfferEvidenceId:undefined,buyerPriceCents:scenario.buyerPriceBasis==="written_offer"?null:scenario.buyerPriceCents};
 const financial=stressPrice(resolved,input.downsideBps,input.extraCostCents);
 const reasons:string[]=[];
 if(hazards.qualification.status==="on_hold"||hazards.qualification.missing.length||hazards.qualification.concerns.length)reasons.push("Property evidence incomplete or adverse");
 if(!criteria||criteria.parcelId!==subject.parcelId||criteria.buyerId!==scenario.buyerId||!criteria.evidenceId.trim()||criteria.status!=="criteria_match")reasons.push("Buyer criteria not established");
 if(!documented)reasons.push("Parcel-specific written offer not resolved");
 if(!valuation.range)reasons.push("Comparable sales insufficient");
 if(financial.base.meetsTarget!==true||financial.stressed.meetsTarget!==true)reasons.push("Base or downside financial target not met");
 return {hazards,valuation,financial,reasons,status:reasons.length?"research_required":"professional_review",recommendedOfferCents:null,transactionAuthorized:false as const};
}
// Server-only inputs. Criteria matches are not offers. No automated offer recommendation.
