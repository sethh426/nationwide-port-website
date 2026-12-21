import {chicagoDiscoveryConfig,createBuyerDiscoveryLimiter} from "./buyer-discovery-config.js";
import {discoverChicagoBuyers} from "./buyer-discovery-pipeline.js";
import {reviewChicagoCandidate} from "./buyer-review-service.js";
export function createBuyerDiscoveryHandler(deps:{authorize:(session:string)=>Promise<unknown>;config?:typeof chicagoDiscoveryConfig;discover?:typeof discoverChicagoBuyers;review?:typeof reviewChicagoCandidate}){
 const allow=createBuyerDiscoveryLimiter();
 return async (request:{session:string;method:string;path:string;body?:unknown;origin?:string;contentType?:string})=>{
  const base="/api/admin/buyer-discovery/chicago";
  if(request.path!==base&&request.path!==base+"/review")return null;
  try{await deps.authorize(request.session);}catch{return {status:401,body:{error:"Unauthorized"}};}
  const review=request.path.endsWith("/review");
  if(request.method!==(review?"POST":"GET"))return {status:405,body:{error:"Method not allowed"}};
  if(review&&(request.origin!=="https://nationwideport.com"||request.contentType?.split(";")[0]!=="application/json"))return {status:403,body:{error:"Forbidden"}};
  const config=(deps.config??chicagoDiscoveryConfig)();
  if(!config.approved||!config.enabled)return {status:503,body:{error:"Source awaiting activation"}};
  if(!allow())return {status:429,body:{error:"Try again later"}};
  try{
   const body=review?await (deps.review??reviewChicagoCandidate)(request.session,request.body,{authorize:deps.authorize,config,discover:deps.discover}):await (deps.discover??discoverChicagoBuyers)(config);
   return {status:200,body};
  }catch{return {status:503,body:{error:"Buyer discovery request could not be completed"}};}
 };
}
