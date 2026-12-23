# PORT Land Exchange v1
The public site consumes only a reviewed aggregate snapshot, not CRM rows or demo data. The default snapshot has no publishable markets. A missing ZIP is unknown, not zero demand.

## Private CRM handoff
Export a private JSON array outside the repository and outside any web root. For each distinct buyer organization and explicitly approved ZIP, a human reviewer must confirm organizationKey (stable internal organization identifier, not contact identity), zip (five digits), status active, evidenceKind direct_buyer_confirmation, evidenceRef (private traceable CRM evidence), verifiedOn (UTC YYYY-MM-DD), publicationApproved true. Do not convert permit signals, inferred matches or seeded rows into direct confirmations. Approval must specifically allow public aggregate publication; revoke it on withdrawal. Never commit raw input or evidence. Organization IDs must be normalized across CRM duplicates.

Generate a proposed public snapshot locally in a secure environment:
`node scripts/exchange-data.mjs /private/approved-criteria.json > /private/reviewed-snapshot.json`
Inspect the aggregate output before replacing content/exchange-public.json. Only ZIP, band and expiration leave the private handoff. Three distinct organizations are required; no price bands or names. Publish only markets authorized for public disclosure by PORT. Re-run on changed or revoked criteria; remove affected entries and redeploy promptly. Browser hides expired entries even if no rebuild has run. Build validation rejects unknown fields. No public CRM endpoint is added.

## Next milestone
Integrate the export with the verified production buyer CRM once its runtime schema and permission flags are confirmed; do not use seeded data. Review withdrawal procedure and validate live deployments, forms and actual evidence. No automatic outreach or publication of individual buyer requirements. For rejection research, begin with genuine reviewed outcomes and publish only anonymized cohorts with explicit approval and methodology. No index or simulator claims until sufficient evidence exists.
