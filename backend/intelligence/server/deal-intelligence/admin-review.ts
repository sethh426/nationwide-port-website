import {reviewSavedParcel} from "./saved-parcel-review.js";
import type {DiscoveryPropertyV1} from "./property-data-adapter.js";
import {candidateFit} from "./candidate-fit.js";
import type {Buyer} from "../matching.js";
import type {SavedPairEvidence} from "./saved-parcel-review.js";
import type {SiteRecord} from "./site-evidence.js";
import type {HazardSource} from "./hazard-screen.js";
type Dependencies={authorize:(session:string)=>Promise<void>;load:(id:string)=>Promise<DiscoveryPropertyV1|null>;enabled:ReadonlySet<HazardSource>;fetcher?:typeof fetch;loadBuyer?:(id:string,index:number,parcelId:string)=>Promise<{id:string;name:string;index:number;box:Buyer;pair:{seller:string;buyer:string;index:number}|null;reviewedMatch:boolean;reviewedFacts:{state:string;county?:string;apn:string;acres:number|null}|null;pairReview?:{
    evidence:SavedPairEvidence;revision:string;identity:{state:string;county?:string;apn:string};
    site?:{record:unknown;revision:string}|null;
  }|null}|null>};
export function createAdminReview(deps:Dependencies){
 let busy=false,last=0;
 return async function handle(session:string,id:string,selection?:{buyer:string;index:number}){
  try{await deps.authorize(session);}catch{return {status:401,body:{error:"Unauthorized"}};}
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))return {status:400,body:{error:"Invalid candidate ID"}};
  if(selection && (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(selection.buyer) || !Number.isSafeInteger(selection.index) || selection.index<0 || selection.index>=1000))
   return {status:400,body:{error:"Invalid buyer selection"}};
  if(busy||Date.now()-last<3000)return {status:429,body:{error:"Review busy; retry shortly"}};
  busy=true;last=Date.now();
  try{
   const property=await deps.load(id);
   if(!property)return {status:404,body:{error:"Saved candidate not found"}};
   if(property.candidateId!==id)return {status:503,body:{error:"Candidate identity mismatch"}};
   const buyer=selection ? await deps.loadBuyer?.(selection.buyer,selection.index,id) : null;
   if(selection && !buyer)return {status:409,body:{error:"Buyer criteria are no longer current"}};
   const p=buyer?.pairReview;
   const bound=p && p.identity.state===property.state && p.identity.apn===property.assessmentId &&
     (property.state!=="FL" || p.identity.county===property.jurisdictionId);
   const deadline=AbortSignal.timeout(12000);
   const fetcher:typeof fetch=(url,init)=> (deps.fetcher??fetch)(url,{
     ...init,signal:init?.signal?AbortSignal.any([deadline,init.signal]):deadline,
   });
   const report=await reviewSavedParcel(property,deps.enabled,fetcher,
     bound ? p.evidence : undefined,
     bound && p.site ? {record:p.site.record as SiteRecord,buyerId:buyer!.id,revision:p.revision} : null);
   return {status:200,body:{...report,buyerFit:buyer ? candidateFit(buyer,{
    state:property.state,county:property.jurisdictionId,assessmentId:property.assessmentId,screen:report.parcelScreen,
   }):null}};
  }catch{return {status:503,body:{error:"Review unavailable"}};}finally{busy=false;}
 };
}
// Instantiate once per process. Route must remain under existing admin session and origin checks.
// Load only from persisted candidates; never accept client-provided evidence, prices, or flags.
