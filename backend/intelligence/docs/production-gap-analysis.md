# PORT production acquisition gap analysis

## Scope and current evidence

The production path starts with directly confirmed buyer requirements and ends with a reconciled escrow disbursement. A parcel match, a price ceiling, a contact candidate and a draft contract each describe different evidence. None establishes a probable sale. The system does not have a calibrated probability model or a verified live closing rate.

The guided acquisition screen derives its next action from the same server-side evidence gates used for qualification. It displays the recorded facts, source references, financial screen and missing checks. Property reviews are saved as bounded encrypted summaries, tied to the buyer, evidence revision and site record. They expire from the guide after seven days. Changing evidence invalidates the saved summary.

| Stage | Implemented | Remaining production dependency |
| --- | --- | --- |
| Buyer demand | Text and CSV intake, per-area confirmation, expiry and restrictions | Obtain direct, current buyer confirmation and document budgets. |
| Parcel discovery | Saved parcel queue, buyer-fit screening, bounded public-source searches in supported jurisdictions | Expand and validate source adapters jurisdiction by jurisdiction. Coverage does not imply live discovery in every state. |
| Off-market screening | Two-source, dated listing check and exclusion of listed, pending or unclear cases | Connect a permitted listing source with sufficient coverage. Until then an operator must check independent sources. County ownership is not listing proof. |
| Seller intent | Dated direct response, request, price and refusal handling | Obtain actual seller responses. An expired listing or ownership record does not prove intent. |
| Valuation | Reviewed comparable sales, outlier and freshness checks, conservative downside screen | Supply sufficient comparable closed sales and resolve land-use, access, utility and hazard differences. A screen is not a formal appraisal. |
| Site diligence | Parcel-bound geometry, site records and supported public hazard checks, with unknowns retained | Obtain authoritative zoning, legal access, utility and title evidence. Site and regulatory determinations require appropriate review. |
| Ownership and contact | Two-record ownership checks, permitted manual corroboration before a response, controlled paid lookup for priced and qualified cases, suppression | Verify authority for entities, trusts and joint owners manually. Verify permitted channels, source rights and independent contact evidence. Provider credentials, billing limits and approved sources remain required for paid starts. |
| Seller conversation | Record direct interest, price and date, and suppress opt-outs | No automatic calling or unsolicited messaging. An authorized operator must obtain and record the response and review channel restrictions. |
| Buyer placement | Record parcel-specific presentation, response and current written offer; enforce conservative net and funding checks | Obtain seller disclosure authority and real buyer acceptance. Assignment permission and legal review remain necessary. |
| Contract | State-specific DocuSign draft and approval checks, duplicate-send reservation | Configure and review the actual state template, signer authority and disclosures. Delivery requires explicit approval and an enabled provider. |
| Closing | Track signed agreement, assignment rights, title, funding, settlement and disbursement reconciliation | Title company and parties must supply actual signed and settlement evidence. Record collected revenue only after reconciliation. |
| Measurement | Recorded status and costs distinguish estimates from actual receipts | Measure mature cohorts, declines, no response, time and actual costs before estimating conversion or scaling spend. |

## Operating order

1. Enter and confirm buyer criteria. Search only within confirmed areas, and review the parcel identity and listing evidence.
2. Review closed-sale evidence. Record owner corroboration. For a parcel with no direct response, compare permitted free contact records only after buyer fit, current listing checks, comparable evidence and ownership checks pass. Paid lookup still requires a priced seller signal, buyer diligence and explicit authorization.
3. Verify the contact and seller response, then record actual costs, target and reserve. Run the property review and document outstanding site and source checks.
4. Record the buyer presentation and written response. Recheck the actual offer, net, funding, authority, title and assignment terms before preparing a contract.
5. Review any unsent contract in the provider, approve delivery explicitly, then track signed documents and title milestones. Reconcile the final statement and escrow payment before recording a close.

## Automation boundaries

Guidance, matching, evidence freshness, economics and queue ranking are recalculated from stored records. Supported public checks run on request with bounded timeouts. Saved summaries are review evidence only. The system does not establish listing clearance, seller willingness, legal authority or a buyer offer by inference. Unknown sources remain unknown.

Full unattended production still needs licensed listing and parcel coverage, jurisdiction-specific diligence sources, verified seller and buyer responses, configured contract delivery, and a title/escrow integration or operator reconciliation. Do not activate bulk outreach or paid searches to fill these gaps. Validate real cases in a small pilot, track the reasons for holds and compare actual outcomes with screens before expanding.

## Acceptance checks

- No unconfirmed buyer, stale listing proof, excluded parcel, unsupported valuation or suppressed contact can advance through the relevant server gates.
- A free contact review never authorizes a paid start, message or contract.
- A changed buyer, parcel, sales evidence or site record invalidates the associated review summary.
- A missing or expired written offer cannot be represented as a sale. A sent or signed document alone cannot be recorded as collected revenue.
