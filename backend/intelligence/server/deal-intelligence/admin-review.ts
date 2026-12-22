import {reviewSavedParcel} from "./saved-parcel-review.js";
import type {DiscoveryPropertyV1} from "./property-data-adapter.js";
import type {HazardSource} from "./hazard-screen.js";
type Dependencies={authorize:(session:string)=>Promise<void>;load:(id:string)=>Promise<DiscoveryPropertyV1|null>;enabled:ReadonlySet<HazardSource>;fetcher?:typeof fetch};
export function createAdminReview(deps:Dependencies){
 let busy=false,last=0;
 return async function handle(session:string,id:string){
  try{await deps.authorize(session);}catch{return {status:401,body:{error:"Unauthorized"}};}
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))return {status:400,body:{error:"Invalid candidate ID"}};
  if(busy||Date.now()-last<3000)return {status:429,body:{error:"Review busy; retry shortly"}};
  busy=true;last=Date.now();
  try{
   const property=await deps.load(id);
   if(!property)return {status:404,body:{error:"Saved candidate not found"}};
   if(property.candidateId!==id)return {status:503,body:{error:"Candidate identity mismatch"}};
   return {status:200,body:await reviewSavedParcel(property,deps.enabled,deps.fetcher)};
  }catch{return {status:503,body:{error:"Review unavailable"}};}finally{busy=false;}
 };
}
// Instantiate once per process. Route must remain under existing admin session and origin checks.
// Load only from persisted candidates; never accept client-provided evidence, prices, or flags.
