# Agent 3 integration handoff
Reviewed PR 23 head c8f806721b92e43a80da6ed79f53579e9b053660 and PR 24 head c623ac94697222d2ce3bc70088207bd7d85b3909.
## Property repository
Agent 1 Indiana candidate persistence uses port_parcel_candidates.id with unique state/jurisdiction_id/assessment_id. Resolve the persisted ID, not an address or newly generated ID. Indiana assessment identifiers must not be relabeled as APNs without evidence. Current Indiana evidence explicitly leaves acreage unknown and ownership/buildability/availability unverified. Do not construct a valuation subject until acreage, market and use are evidenced.
## Buyer repository
Agent 2 reviewBuyerMatch returns criteria_match, needs_evidence or incompatible, and explicitly sets offerConfirmed:false. Criteria maxPrice is not a parcel-specific offer. Discovered businesses and CRM records are not offers. The Agent 3 offer resolver must return null until a separate active, parcel-specific written offer record with price in cents, buyer ID, evidence ID and expiry is available and reviewed.
## Shared server
Agent 2 currently changes server/http.ts. Agent 3 will not modify that file until coordinated review. Use existing authentication and same-origin protections; resolve all records server-side, never trust client evidence flags. Existing deal engine is authoritative for transaction stages and revenue. No duplicate database or automatic transaction execution.
## Acceptance
- Resolve persisted parcel and buyer IDs, reject cross-record mismatch.
- Unknown acreage or missing comps produces unavailable valuation, not zero.
- Criteria matches never create documented offer or projected eligible revenue.
- Verify current-head combined CI, unauthorized requests, encrypted persistence and audit trails.
- Live source permission, coverage and geometry validation remain separate gates.
No merge or deployment authorized by this handoff.
