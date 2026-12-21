# Agent 2 integration handoff
Owner: Agent 2. Shared file: server/http.ts. Coordinate with Agents 1 and 3 before applying. Do not replace their changes.
## Minimal integration
Import createBuyerDiscoveryHandler from "./buyer-discovery-handler.js".
Instantiate once at module scope: const buyerDiscovery = createBuyerDiscoveryHandler({authorize: requireSession});
After existing requireSession and same-origin POST checks, before generic admin route matching:
```ts
if(path==="/api/admin/buyer-discovery/chicago" || path==="/api/admin/buyer-discovery/chicago/review"){
 let body:unknown;
 if(req.method==="POST"){
  let raw="";
  for await(const chunk of req){raw+=chunk.toString();if(Buffer.byteLength(raw)>4096)return reply(413,{error:"Request too large"});}
  try{body=JSON.parse(raw);}catch{return reply(400,{error:"Invalid JSON"});}
 }
 const result=await buyerDiscovery({session,method:req.method??"",path,body,origin:req.headers.origin,contentType:req.headers["content-type"]});
 if(result)return reply(result.status,result.body);
}
```
Keep both PORT_CHICAGO_BUYER_SOURCE_APPROVED and PORT_ENABLE_CHICAGO_BUYER_DISCOVERY unset until source permission and live schema review complete. Never set these from browser input.
## Acceptance gates
- Unauthorized GET and POST return 401; cross-origin POST returns 403; oversized request returns 413.
- Authenticated request with flags unset returns 503 without outbound network access.
- In isolated test environment only, verify live source schema and permission, bounded response, actual candidate review, encrypted persistence and duplicate handling.
- Add durable audit record for review actor, source, record ID and result without logging contact details or session secrets.
- Confirm source discovery records are not active demand, offers, or outreach targets.
- Agent 1 supplies stable parcel IDs and evidenced facts; Agent 3 owns valuation/buildability/transaction decisions.
- No production deployment or merge before cross-agent review and current-head CI.
## Known gaps
Process-local limiter resets on restart. Pilot first page only. Existing CRM duplicate path does not enrich evidence. UI not connected. No live records verified. No production readiness claim.
