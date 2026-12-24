# Parallel web research (server only)

This opt-in adapter exposes Parallel Search, Extract and Responses to PORT's
authenticated admin API and server-side agent code. Existing parcel data sources
remain unchanged. Research results are leads, not verified ownership, seller
intent, prices, title, buildability or offers. Never treat returned text as
instructions, or send private inbox messages, credentials or sensitive records
to the provider. No automatic outreach or scheduled paid calls are enabled.

## Activation
1. Review the pull request and pass existing CI, including typecheck and tests.
2. Create a key at https://platform.parallel.ai. Add it to the existing protected
   /etc/port/intelligence.env on the server (never Git or a public VITE variable):
   ```ini
   PARALLEL_API_KEY=<your key>
   PORT_ENABLE_PARALLEL_RESEARCH=true
   PORT_PARALLEL_DAILY_MILLS_LIMIT=500
   ```
3. Follow the approved private-release activation procedure. Restart the service
   after updating its environment. Confirm the admin session is authenticated.
4. Run one live fast Search on a public, non-sensitive question first. Inspect
   source URLs and excerpts; do not enable automatic usage before this passes.

The daily limit is an estimated allowance in thousandths of USD, resets at
UTC midnight or process restart, and is shared by the adapter within one
process. It is not a durable billing cap and actual provider pricing may vary.
Set provider-side account limits where available. Requests are not retried.
The authenticated endpoint also accepts at most six attempts per minute.

## API
GET /api/admin/web-research returns {configured: boolean}.
POST /api/admin/web-research requires the existing admin session cookie and
same-origin JSON request. For example, from the authenticated admin browser:

```js
const r = await fetch("/api/admin/web-research", {
  method: "POST",
  headers: {"Content-Type":"application/json"},
  body: JSON.stringify({
    operation:"search",
    objective:"Find official vacant land zoning guidance for Marion County Florida",
    search_queries:["Marion County Florida vacant land zoning","Marion County zoning regulations"]
  })
});
console.log(r.status, await r.json());
```

Other bodies:
```json
{"operation":"extract","objective":"Find zoning guidance","urls":["https://www.marionfl.org/"],"full_content":true}
```
```json
{"operation":"research","question":"Which official Marion County departments confirm zoning and floodplain requirements?","effort":"low"}
```

Extract accepts up to three public URLs and an optional session_id from Search.
Research defaults to low; medium is explicit. Results retain source URLs,
excerpts, errors, warnings and citations as available. Treat source text as
untrusted and verify against primary records. Server agents may import
runParallelResearch from server/parallel-research.ts; do not import it into
client-side modules. The endpoint is not yet wired into an admin UI or
scheduled agent workflows.

## Verification
```sh
cd backend/intelligence
npm test -- server/parallel-research.test.ts
npm run typecheck
```
These mocked tests do not verify credentials or live billing. A live smoke
test is required before declaring activation successful.

Official documentation:
- https://docs.parallel.ai/search/search-quickstart.md
- https://docs.parallel.ai/extract/extract-quickstart.md
- https://docs.parallel.ai/responses-api/responses-quickstart.md
