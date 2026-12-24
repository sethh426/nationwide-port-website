# Seller list controls and launch review

## Current boundary

Overview → Review seller list → Run list review. The single-admin passkey session and POST origin checks apply. The review reads encrypted seller inquiries and their current management records. It holds prior outreach, opt-outs and blocked numbers, collapses repeated US numbers, and displays up to 50 qualified or matched entries. The latest entry represents a repeated number. A shared number is not proof of common ownership. Missing numbers are not deduplicated by name. Above 5,000 sellers or 10,000 contact and outreach events, review stops until full suppression coverage can be maintained with indexed lookups. No vendor request, export, permission determination or dialing occurs. Existing Pipeline views retain their separate access to full records.

## Before private activation

- Follow the private release policy. Test backup restoration with keys stored independently. Confirm production uses a random 32-byte PORT_DATA_KEY outside source control and web roots, with service-only access. Existing AES-256-GCM uses unique random nonces and binds each record to its purpose and ID. Keep PORT_DATA_KEY for v1. Introduce an independent PORT_DATA_KEY_V2 to all readers before setting PORT_ACTIVE_DATA_VERSION=v2 on writers. Confirm both versions decrypt in staging. Keep all referenced keys for historical records and backups. Roll back writers by resetting the active version and keeping both read keys. Never deploy a v1-only reader after v2 writes. This does not re-encrypt existing records.
- Require HTTPS and local or certificate-verified database connections. Verify least-privilege PostgreSQL grants, encrypted storage and snapshots, administrator revocation and access logging. Restrict logs to operational metadata. Never log request payloads, session values, search inputs or vendor tokens.
- Apply the nginx snippet after checking for duplicate locations and running nginx -t. Check /private, /private/, /private/admin.html and admin API responses including failures for noindex. Confirm an anonymous same-origin JSON POST to /api/admin/list-review gets 401, cross-origin receives 403 and a signed-in review succeeds. Keep private paths out of public navigation and sitemaps. Do not block crawling as a substitute for noindex. The login shell is reachable. Data requires authentication. Check Search Console for older indexed URLs and request removal if present.
- Run staging tests for tampered ciphertext, revocation, timeout, deleted contacts and failure recovery. Confirm no private data appears in analytics, browser storage, URL parameters or public assets.

## Before third-party lookup or calling

1. Record the collection purpose, origin, license for automated commercial use, provider retention and deletion terms, processors and geographic scope. Reject unapproved sources. Verify pricing, set per-run and monthly limits, and keep credentials server-side. Send the minimum lookup fields. Discard unrelated household information. Do not use public listings for this queue without a separate off-market check.
2. Determine applicable law by residence, caller location, campaign purpose and technology. Review privacy notice, sale or sharing, sensitive information, rights requests, incident notification and vendor contracts. Indiana's consumer law has volume and revenue tests. Florida separately defines covered breach data. Do not assume every phone number triggers every statute. Document other states before expanding.
3. Establish a deletion schedule including vendor datasets, activity history, logs and backups. Maintain a separate durable suppression ledger across changed numbers and duplicate leads. Screen internal opt-outs, applicable federal and state registries, prior contact and local hours at use time. For covered FTC calls use registry data no older than 31 days. Verify consent requirements for the channel. A purchase inquiry can differ from a sales solicitation. Keep unclear cases on hold. No automated calls or texts.
4. Assign incident and privacy request owners. Rehearse containment, preservation of evidence, scope assessment and jurisdiction-specific deadlines. Keep evidence of approvals and screening separate from transient research data.

## Session and review safeguards

- Activation invalidates the old session format. Allow 15 minutes between authenticated requests and at most eight hours per login. A new login replaces previous sessions for that passkey. Avoid polling private endpoints. The UI also locks after 15 minutes without pointer or keyboard input.
- Reviews require an empty JSON object, run at most once per session per 15 seconds per process and recheck authorization before release. Historical encrypted contact and outreach events preserve blocks across contact changes while those records exist. This is not an independent suppression ledger. Keep outbound integrations disabled until the ledger and jurisdictional review are complete.
- Nginx suppresses ordinary access logs on private routes. Retain aggregate application events and monitor errors without recording raw URLs, cookies or inputs. Verify host-level logs separately. The asset allowlist is checked at build time. Run admin builds from backend/intelligence inside a full checkout. Confirm the production hostname, nginx syntax and correct private asset root before activation. Confirm the shell rejects query strings, direct source files and alternate hostnames. Static entry aliases redirect to the fixed HTTPS route without carrying parameters.
- For a suspected leak revoke sessions, disable reviews and vendor access, preserve relevant audit evidence and check backup exposure. Rotate compromised keys under a tested recovery plan.

## References

- [OWASP cryptographic storage](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- [Indiana attorney general](https://www.in.gov/attorneygeneral/files/Indiana-Consumer-Data-Protection_Consumer-Bill-of-Rights_CDPCBOR.pdf)
- [Florida 501.171](https://m.flsenate.gov/Statutes/501.171) and [501.059](https://m.flsenate.gov/Statutes/501.059)
- [FTC telemarketing guidance](https://www.ftc.gov/business-guidance/resources/complying-telemarketing-sales-rule) and [47 CFR 64.1200](https://www.law.cornell.edu/cfr/text/47/64.1200)
- [Google noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing)
