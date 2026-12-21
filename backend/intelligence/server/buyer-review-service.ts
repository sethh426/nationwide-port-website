import {discoverChicagoBuyers} from "./buyer-discovery-pipeline.js";
import {persistReviewedCandidate} from "./buyer-crm-intake.js";
// Re-fetch from approved source; never trust candidate evidence supplied by browser.
export async function reviewChicagoCandidate(session:string,selection:unknown,deps:{
 authorize:(session:string)=>Promise<unknown>;
 config:{approved:boolean;enabled:boolean};
 discover?:typeof discoverChicagoBuyers;
 persist?:typeof persistReviewedCandidate;
}){
 await deps.authorize(session);
 if(!deps.config.approved||!deps.config.enabled)throw new Error("Source disabled");
 if(!selection||typeof selection!=="object")throw new Error("Invalid selection");
 const {recordId,company}=selection as Record<string,unknown>;
 if(typeof recordId!=="string"||!recordId.trim()||recordId.length>150||typeof company!=="string"||!company.trim()||company.length>150)throw new Error("Invalid selection");
 const result=await (deps.discover??discoverChicagoBuyers)(deps.config);
 const candidate=result.candidates.find(c=>c.recordId===recordId&&c.company===company);
 if(!candidate)throw new Error("Candidate no longer available for review");
 return (deps.persist??persistReviewedCandidate)(candidate,{approved:true});
}
