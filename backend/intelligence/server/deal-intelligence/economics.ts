import { validShare, portNet, maximumSeller, type PartnerShare } from "./partner-share.js";
export interface Scenario {
 parcelId:string;
 buyerId:string;
 buyerPriceCents:number|null;
 buyerPriceBasis:"hypothetical"|"written_offer";
 buyerOfferEvidenceId?:string;
 sellerOfferCents:number|null;
 totalCostsCents?:number|null;
 partnerShare?:PartnerShare|null;
 closingCents:number|null;
 diligenceCents:number|null;
 otherCents:number|null;
 earnestCents:number|null;
 targetNetCents:number|null;
 reserveCents:number|null;
}
export function economics(s:Scenario){
 if(!s.parcelId.trim()||!s.buyerId.trim())throw Error("Canonical identifiers required");
 if(s.buyerPriceBasis!=="hypothetical"&&s.buyerPriceBasis!=="written_offer")throw Error("Invalid price basis");
 if(s.buyerPriceBasis==="written_offer"&&(!s.buyerOfferEvidenceId?.trim()||s.buyerPriceCents===null))throw Error("Written offer evidence required");
 if(s.totalCostsCents!==undefined&&[s.closingCents,s.diligenceCents,s.otherCents].some(n=>n!==null))throw Error("Use aggregate or itemized costs, not both");
 const amounts=[s.totalCostsCents??null,s.buyerPriceCents,s.sellerOfferCents,s.closingCents,s.diligenceCents,s.otherCents,s.earnestCents,s.targetNetCents,s.reserveCents];
 if(amounts.some(n=>n!==null&&(!Number.isSafeInteger(n)||n<0||n>100000000000)))throw Error("Invalid cents");
 const sum=(...n:(number|null)[])=>n.some(v=>v===null)?null:n.reduce<number>((a,v)=>a+(v??0),0);
 const costs=s.totalCostsCents!==undefined?s.totalCostsCents:sum(s.closingCents,s.diligenceCents,s.otherCents);
 const deductions=sum(costs,s.targetNetCents,s.reserveCents);
 const gross=s.buyerPriceCents===null||s.sellerOfferCents===null?null:s.buyerPriceCents-s.sellerOfferCents;
 if(s.partnerShare!=null&&!validShare(s.partnerShare))throw Error("Invalid partner share");
 const share=s.partnerShare;
 const unknownShare=share===null;
 const net=gross===null||costs===null||unknownShare?null:
   share?portNet(s.buyerPriceCents!,s.sellerOfferCents!,costs,share):gross-costs;
 const ceiling=s.buyerPriceCents===null||deductions===null||unknownShare?null:
   share?maximumSeller(s.buyerPriceCents,costs!,s.targetNetCents!,s.reserveCents!,share):s.buyerPriceCents-deductions;
 return {parcelId:s.parcelId,buyerId:s.buyerId,buyerPriceBasis:s.buyerPriceBasis,
 maximumSellerOfferCents:ceiling===null||ceiling<0?null:ceiling,
 grossSpreadCents:gross,potentialNetCents:net,
 reserveAdjustedNetCents:net===null||s.reserveCents===null?null:net-s.reserveCents,
 upfrontExposureCents:sum(s.earnestCents,s.diligenceCents,s.otherCents),
 meetsTarget:ceiling===null||s.sellerOfferCents===null?null:ceiling>=s.sellerOfferCents,
 earnedRevenue:false as const, negotiationAuthorized:false as const};
}
// Written offer evidence IDs must be resolved by a trusted server adapter.
// Exposure is a conservative scenario input sum, not a legal determination of refundable funds.
