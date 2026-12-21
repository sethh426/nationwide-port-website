import {qualify,type QualificationInput} from "./qualification.js";
import {economics,type Scenario} from "./economics.js";
import {valueLand,type Subject,type LandSale} from "./valuation.js";
export interface Opportunity {
 id:string; qualification:QualificationInput; scenario:Scenario;
 subject:Subject; sales:readonly LandSale[];
 // Must originate from authenticated server-side evidence resolution.
 buyerEvidenceResolved:boolean;
}
export function rankOpportunities(inputs:readonly Opportunity[]){
 const ids=new Set<string>();
 const rows=inputs.map(o=>{
 if(!o.id.trim()||ids.has(o.id))throw Error("Duplicate or missing opportunity ID");ids.add(o.id);
 if(o.qualification.parcelId!==o.scenario.parcelId||o.subject.parcelId!==o.scenario.parcelId)throw Error("Parcel identity mismatch");
 const qualification=qualify(o.qualification), financial=economics(o.scenario), valuation=valueLand(o.subject,o.sales);
 const documented=o.buyerEvidenceResolved===true&&financial.buyerPriceBasis==="written_offer";
 const reasons:string[]=[];
 if(qualification.status==="on_hold")reasons.push("Unresolved property or transaction evidence");
 if(!documented)reasons.push("Buyer offer not resolved");
 if(financial.meetsTarget!==true)reasons.push("Financial target not established");
 if(valuation.range===null)reasons.push("Comparable evidence insufficient");
 if(qualification.missing.length||qualification.concerns.length)reasons.push("Outstanding diligence findings");
 const tier=reasons.length===0?"review_candidate":qualification.status==="on_hold"?"hold":"research";
 return {id:o.id,parcelId:o.scenario.parcelId,buyerId:o.scenario.buyerId,tier,reasons,qualification,financial,valuation,documented,transactionAuthorized:false as const};
 });
 const priority={review_candidate:0,research:1,hold:2};
 rows.sort((a,b)=>priority[a.tier as keyof typeof priority]-priority[b.tier as keyof typeof priority]||Number(b.documented)-Number(a.documented)||(b.financial.reserveAdjustedNetCents??-Infinity)-(a.financial.reserveAdjustedNetCents??-Infinity)||a.id.localeCompare(b.id));
 const seen=new Set<string>();
 const ranked=rows.map(row=>{const alternative=seen.has(row.parcelId);seen.add(row.parcelId);return {...row,alternative};});
 const primary=ranked.filter(x=>!x.alternative&&x.tier==="review_candidate");
 return {ranked,uniqueParcels:seen.size,reviewCandidates:primary.length,scenarioNetCents:primary.reduce((n,x)=>n+(x.financial.reserveAdjustedNetCents??0),0),earnedRevenue:false as const};
}
// A review candidate is not an approved transaction. Canonical IDs and evidence
// resolution must be enforced by the authenticated integration layer.
