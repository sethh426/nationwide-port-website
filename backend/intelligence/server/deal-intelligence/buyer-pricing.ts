import type {Scenario} from "./economics.js";
import type {ResolvedOffer} from "./integration.js";
import type {BuyerCriteriaEvidence} from "./acquisition-review.js";
import {valueLand,type Subject,type LandSale} from "./valuation.js";
export interface PricingInput {
 subject:Subject; sales:readonly LandSale[]; scenario:Scenario;
 offer:ResolvedOffer|null; criteria:BuyerCriteriaEvidence|null;
 propertyStatus:"reviewed"|"incomplete"|"adverse";
 siteStatus:"professional_review"|"research"|"hold";
 downsideBps:number; extraCostCents:number; openingDiscountBps:number;
}
const cents=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=100000000000;
const bps=(v:number)=>Number.isInteger(v)&&v>=0&&v<=10000;
export function buyerPricing(i:PricingInput){
 const {subject,scenario:s,offer:o,criteria:c}=i;
 if(subject.parcelId!==s.parcelId||!bps(i.downsideBps)||!bps(i.openingDiscountBps)||!cents(i.extraCostCents))throw Error("Invalid pricing scope or policy");
 const valuation=valueLand(subject,i.sales);
 const reasons:string[]=[];
 const matched=!!c&&c.parcelId===s.parcelId&&c.buyerId===s.buyerId&&!!c.evidenceId.trim()&&c.status==="criteria_match";
 const incompatible=!!c&&c.parcelId===s.parcelId&&c.buyerId===s.buyerId&&c.status==="incompatible";
 const documented=!!o&&o.parcelId===s.parcelId&&o.buyerId===s.buyerId&&o.status==="active"&&!!o.evidenceId.trim()&&cents(o.priceCents)&&o.priceCents>0&&Date.parse(o.expiresAt)>Date.parse(subject.asOf);
 if(!matched)reasons.push("Resolve buyer compatibility");
 if(!documented)reasons.push("Obtain current parcel-specific written buyer offer");
 if(!valuation.range)reasons.push("Obtain sufficient verified comparable sales");
 if(i.propertyStatus!=="reviewed"||i.siteStatus!=="professional_review")reasons.push("Resolve property and site feasibility evidence");
 const costs=[s.closingCents,s.diligenceCents,s.otherCents,s.earnestCents,s.targetNetCents,s.reserveCents];
 if(!costs.every(cents))reasons.push("Document all transaction costs, exposure, reserve and target");
 if(s.sellerOfferCents!==null&&!cents(s.sellerOfferCents))throw Error("Invalid seller price");
 const adverse=incompatible||i.propertyStatus==="adverse"||i.siteStatus==="hold";
 const evidenceScore=[matched,documented,!!valuation.range,i.propertyStatus==="reviewed",i.siteStatus==="professional_review",costs.every(cents)].filter(Boolean).length;
 const base={parcelId:s.parcelId,buyerId:s.buyerId,evidenceScore,reasons,valuation,transactionAuthorized:false as const};
 if(reasons.length||!o||!valuation.range||!costs.every(cents))return {...base,status:adverse?"reject" as const:"investigate" as const,pricing:null};
 const [closing,diligence,other,earnest,target,reserve]=costs as number[];
 const total=closing+diligence+other;
 const supported=Math.min(o.priceCents,valuation.range.lowCents);
 const stressed=Math.floor(supported*(10000-i.downsideBps)/10000);
 const ceiling=stressed-total-i.extraCostCents-target-reserve;
 if(ceiling<0)return {...base,status:"reject" as const,pricing:null,reasons:["Downside proceeds cannot cover costs, reserve and target"]};
 const opening=Math.floor(ceiling*(10000-i.openingDiscountBps)/10000);
 const seller=s.sellerOfferCents;
 const pricing={buyerOfferCents:o.priceCents,conservativeExitCents:stressed,maximumSellerOfferCents:ceiling,openingOfferCents:opening,walkAwayAboveCents:ceiling,upfrontExposureCents:earnest+diligence+other,assignmentFeeRange:seller===null?null:{lowCents:stressed-seller,highCents:o.priceCents-seller},profitRange:seller===null?null:{lowCents:stressed-seller-total-i.extraCostCents-reserve,highCents:o.priceCents-seller-total-reserve}};
 return {...base,status:seller!==null&&seller>ceiling?"renegotiate" as const:"professional_review" as const,pricing};
}
// Inputs must be resolved from trusted repositories; no client-supplied verification flags.
export function rankBuyerPricing(rows:readonly ReturnType<typeof buyerPricing>[]){
 const priority={professional_review:0,renegotiate:1,investigate:2,reject:3};
 return [...rows].sort((a,b)=>priority[a.status]-priority[b.status]||b.evidenceScore-a.evidenceScore||(b.pricing?.profitRange?.lowCents??-Infinity)-(a.pricing?.profitRange?.lowCents??-Infinity)||a.parcelId.localeCompare(b.parcelId)||a.buyerId.localeCompare(b.buyerId));
}
