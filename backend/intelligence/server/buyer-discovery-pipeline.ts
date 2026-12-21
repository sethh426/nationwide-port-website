import {chicagoPermitQuery,parseChicagoPermits} from "./buyer-permit-adapter.js";
import {groupCompanyCandidates} from "./buyer-company-resolution.js";
// Approval must originate from trusted server configuration, never a request body.
export async function discoverChicagoBuyers(config:{approved:boolean;enabled:boolean}, transport:typeof fetch=fetch){
 if(!config.approved||!config.enabled)throw new Error("Source disabled or unapproved");
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await transport(chicagoPermitQuery(),{signal:controller.signal,redirect:"error",headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("Permit source HTTP "+response.status);
  if(!response.headers.get("content-type")?.includes("application/json"))throw new Error("Unexpected content type");
  const reader=response.body?.getReader();
  if(!reader)throw new Error("Missing response body");
  const decoder=new TextDecoder();let size=0,body="";
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1000000)throw new Error("Response exceeds limit");body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}finally{await reader.cancel();}
  const retrievedAt=new Date().toISOString();
  const candidates=parseChicagoPermits(JSON.parse(body),true,retrievedAt);
  return {retrievedAt,candidates,reviewGroups:groupCompanyCandidates(candidates),persisted:false};
 }finally{clearTimeout(timeout);}
}
