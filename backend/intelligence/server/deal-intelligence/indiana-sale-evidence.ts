// Submission specification fields, not confirmed public archive headers.
// Use only after schema mapping and source review.
export interface IndianaTransferEvidence {
 disclosureId:string;
 addendumDisclosureId:string;
 vacantLand:string;
 valuableConsideration:string;
 trade:string;
 landContract:string;
 sheriffSale:string;
 shortSale:string;
 quitclaim:string;
 auction:string;
 multipleForms:string;
 parcelCount:string;
}
export function screenIndianaTransfer(e:IndianaTransferEvidence){
 const reasons:string[]=[];
 if(!e.disclosureId.trim()||e.disclosureId!==e.addendumDisclosureId)reasons.push("unmatched historical addendum");
 if(e.vacantLand!=="Y")reasons.push("historical vacancy unconfirmed");
 if(e.valuableConsideration!=="Y")reasons.push("valuable consideration unconfirmed");
 for(const k of ["trade","landContract","sheriffSale","shortSale","quitclaim","auction","multipleForms"] as const){
 if(e[k]!=="N")reasons.push(k+" not excluded");
 }
 if(e.parcelCount!=="1")reasons.push("single parcel unconfirmed");
 return {eligibleForFurtherReview:reasons.length===0,reasons,historicalVacancyReported:e.vacantLand==="Y"&&!!e.disclosureId.trim()&&e.disclosureId===e.addendumDisclosureId,armsLengthVerified:false as const};
}
