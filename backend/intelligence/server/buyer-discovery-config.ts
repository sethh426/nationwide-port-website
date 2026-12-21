// Server-only configuration. Approval and activation are separate explicit gates.
export function chicagoDiscoveryConfig(env:Record<string,string|undefined>=process.env){
 return {approved:env.PORT_CHICAGO_BUYER_SOURCE_APPROVED==="true",enabled:env.PORT_ENABLE_CHICAGO_BUYER_DISCOVERY==="true"};
}
export function createBuyerDiscoveryLimiter(max=6,windowMs=60000){
 let count=0,until=0;
 return (now=Date.now())=>{
  if(now>=until){count=0;until=now+windowMs;}
  return ++count<=max;
 };
}
