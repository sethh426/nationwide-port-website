import {adaptProperty,type DiscoveryPropertyV1} from "./property-data-adapter.js";
import {reviewAcquisition,type BuyerCriteriaEvidence} from "./acquisition-review.js";
import {screenSite,type SiteInput} from "./site-feasibility.js";
import type {QualificationInput} from "./qualification.js";
import type {ParcelGeometry} from "./hazard-qualification.js";
import type {HazardSource} from "./hazard-screen.js";
import {valueLand,type Subject,type LandSale} from "./valuation.js";
import type {Scenario} from "./economics.js";
export interface ReviewEvidence {
 qualification:QualificationInput|null; geometry:ParcelGeometry|null; site:SiteInput|null;
 subject:Subject|null; sales:readonly LandSale[]; scenario:Scenario|null; criteria:BuyerCriteriaEvidence|null; offerResolved:boolean;
}
export async function unifiedReview(property:DiscoveryPropertyV1,asOf:string,e:ReviewEvidence,policy:{enabled:ReadonlySet<HazardSource>;downsideBps:number;extraCostCents:number},fetcher:typeof fetch=fetch){
 const base=adaptProperty(property,asOf),id=base.parcelId;
 for(const record of [e.qualification,e.geometry,e.site,e.subject,e.scenario,e.criteria])if(record&&record.parcelId!==id)throw Error("Cross-parcel evidence");
 if(e.subject&&e.subject.asOf!==asOf||e.site&&e.site.asOf!==asOf)throw Error("Review date mismatch");
 const qualification=e.qualification??base;
 if(qualification.parcel.state!==property.state)throw Error("State mismatch");
 const site=e.site?screenSite(e.site):null;
 const subject=e.subject;
 const scenario=e.scenario;
 if(!subject||!scenario){
  const {qualifyWithHazards}=await import("./hazard-qualification.js");
  const hazards=await qualifyWithHazards(qualification,e.geometry,policy.enabled,fetcher);
  return {parcelId:id,site,hazards,acquisition:null,valuation:subject?valueLand(subject,e.sales):null,maximumAcquisitionOfferCents:null,assignmentMarginCents:null,status:"research_required",reasons:[...(!subject?["Comparable-sale subject missing"]:[]),...(!scenario?["Buyer and cost scenario missing"]:[]),...(!site||site.status!=="professional_review"?["Site feasibility incomplete or adverse"]:[])],transactionAuthorized:false as const};
 }
 const acquisition=await reviewAcquisition({qualification,geometry:e.geometry,subject,sales:e.sales,scenario,criteria:e.criteria,offerResolved:e.offerResolved,downsideBps:policy.downsideBps,extraCostCents:policy.extraCostCents},policy.enabled,fetcher);
 const reasons=[...acquisition.reasons,...(!site||site.status!=="professional_review"?["Site feasibility incomplete or adverse"]:[])];
 const eligible=!reasons.length&&acquisition.valuation.range!==null;
 return {parcelId:id,site,hazards:acquisition.hazards,acquisition,valuation:acquisition.valuation,maximumAcquisitionOfferCents:eligible?acquisition.financial.base.maximumSellerOfferCents:null,assignmentMarginCents:eligible?acquisition.financial.base.grossSpreadCents:null,status:eligible?"professional_review":"research_required",reasons,transactionAuthorized:false as const};
}
// Trusted server-resolved evidence only. Financial outputs are review ceilings, not offers.
