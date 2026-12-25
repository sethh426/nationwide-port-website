import {addParcel} from "./parcel-store.js";
import {probeFlorida} from "./florida-query.js";
export async function saveFloridaCandidate(county:number,parcelId:string){
 if(process.env.PORT_ENABLE_FL_DISCOVERY!=="true")throw Error("Florida discovery disabled");
 const result=await probeFlorida(fetch,0,county,parcelId);
 if(!result.records.length)throw Error("Parcel could not be reverified");
 const r=result.records[0];
 const reported=(value:unknown)=>typeof value==="string"&&value.trim()||typeof value==="number"&&Number.isFinite(value)?{status:"reported",value,sourceUrl:result.sourceUrl,retrievedAt:result.retrievedAt}:{status:"unknown"};
 const evidence={jurisdiction:{countyCode:String(county),codeSystem:"FL_DOR"},record:{assessorPropertyId:reported(r.parcelId),useCode:reported(r.classification),assessmentFiscalYear:reported(r.assessmentYear),reportedTotalJustValue:reported(r.justValue),...r.physical},ownershipVerified:false,buildabilityVerified:false,availabilityVerified:false};
 return addParcel("FL",String(county),parcelId,evidence);
}
