import {describe,it,expect} from "vitest";
import {screenIndianaTransfer,type IndianaTransferEvidence} from "./indiana-sale-evidence.js";
const e:IndianaTransferEvidence={disclosureId:"a",addendumDisclosureId:"a",vacantLand:"Y",valuableConsideration:"Y",trade:"N",landContract:"N",sheriffSale:"N",shortSale:"N",quitclaim:"N",auction:"N",multipleForms:"N",parcelCount:"1"};
describe("Indiana transfer evidence",()=>{
 it("allows further review without claiming arms length",()=>expect(screenIndianaTransfer(e)).toMatchObject({eligibleForFurtherReview:true,armsLengthVerified:false,historicalVacancyReported:true}));
 it("rejects unmatched addenda",()=>expect(screenIndianaTransfer({...e,addendumDisclosureId:"b"}).historicalVacancyReported).toBe(false));
 it("rejects unknown vacancy",()=>expect(screenIndianaTransfer({...e,vacantLand:""}).eligibleForFurtherReview).toBe(false));
 it("rejects all positive or unknown exclusion flags",()=>{for(const k of ["trade","landContract","sheriffSale","shortSale","quitclaim","auction","multipleForms"] as const)for(const v of ["Y",""])expect(screenIndianaTransfer({...e,[k]:v}).eligibleForFurtherReview).toBe(false);});
 it("rejects multi parcel sales",()=>expect(screenIndianaTransfer({...e,parcelCount:"2"}).eligibleForFurtherReview).toBe(false));
});
