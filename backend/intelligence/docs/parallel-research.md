# Parallel research

The private, authenticated `/api/admin/web-research` endpoint reports configuration on GET. POST accepts a search, extract or separately approved research request. Use the existing admin session and same-origin JSON protection. Provider output is unverified evidence and must be independently reviewed.

## Setup

The integration is off by default. An operator must set the server-only `PARALLEL_API_KEY`, `PORT_ENABLE_PARALLEL_RESEARCH=true`, `PORT_PARALLEL_BILLING_REVIEWED=true` and a positive `PORT_PARALLEL_DAILY_CALL_UNITS` limit. Set `PORT_PARALLEL_RESPONSES_APPROVED=true` separately to allow the Responses operation. Do not commit keys or send private owner information to the provider.

Set a spending limit in the provider account before enabling. The application limit counts calls or extracted URLs in memory, resets on restart and does not cap dollar charges. Responses may cost more than search. No automatic retries are made.

## Request examples

```json
{"operation":"search","objective":"Find official county land sales","search_queries":["county vacant land sales"]}
```

```json
{"operation":"extract","objective":"Review public parcel records","urls":["https://www.example.gov/records"],"full_content":true}
```

```json
{"operation":"research","question":"Compare public county land research sources","effort":"low"}
```

Search and extract use the Parallel v1 API. Responses require separate approval and may time out. The test suite uses mocked provider responses; a live, budget-approved smoke test remains necessary before enabling production use.
