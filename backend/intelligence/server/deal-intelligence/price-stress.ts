import {economics,type Scenario} from "./economics.js";
export function stressPrice(s:Scenario,downsideBps:number,extraCostCents:number){
 if(!Number.isSafeInteger(downsideBps)||downsideBps<0||downsideBps>10000||!Number.isSafeInteger(extraCostCents)||extraCostCents<0||extraCostCents>100000000000)throw Error("Invalid stress assumptions");
 const base=economics(s);
 const buyer=s.buyerPriceCents===null?null:Math.floor(s.buyerPriceCents*(10000-downsideBps)/10000);
 const stressed=economics({...s,buyerPriceBasis:"hypothetical",buyerOfferEvidenceId:undefined,buyerPriceCents:buyer,...(s.totalCostsCents!==undefined?{totalCostsCents:s.totalCostsCents===null?null:s.totalCostsCents+extraCostCents}:{otherCents:s.otherCents===null?null:s.otherCents+extraCostCents})});
 const costs=s.totalCostsCents!==undefined?[s.totalCostsCents,s.sellerOfferCents]:[s.closingCents,s.diligenceCents,s.otherCents,s.sellerOfferCents];
 const breakEven=costs.some(x=>x===null)?null:costs.reduce<number>((a,x)=>a+(x??0),0);
 return {base,stressed,breakEvenBuyerPriceCents:breakEven,downsideBps,extraCostCents,stressIsHypothetical:true as const};
}
