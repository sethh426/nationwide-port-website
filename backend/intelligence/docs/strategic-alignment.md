# PORT strategic alignment audit

**Decision · Run a controlled, zero-spend pilot.** Optimize for cash earned on completed assignments after transaction costs, sourcing costs and failed-deal expenses. Track contribution per reviewed parcel and per operator hour. The application measures transaction profit and logged sourcing costs separately. It does not yet capture every failed-deal expense or hour. No production conversion rate or profit uplift has been established.

## Where the strategy changes

1. **Start with demand, then prioritize the intersection of a fit and an owner request.** A deed can justify a buyer conversation. Only current, sourced buying criteria open a search. Review recent landowner requests against those boxes first. Keep new inbound requests accessible for manual review even when no box fits. Keep county records in research until an owner supplies a signal. An inexpensive parcel with no seller evidence cannot justify a contact purchase.
2. **Make the free path work.** Let an operator verify a parcel and calculate a preliminary value before a seller replies. If a usable channel already exists, skip paid research. For an authorized conversation ask about willingness, price, timing and listing agreements. Never derive owner willingness from financial distress, residence, age, tenure or an expired listing.
3. **Protect the deal twice.** Stress the cheaper exit before enrichment and repeat with a dated, parcel-specific buyer offer before approving terms. Require permission before any identifying disclosure. If that authority is missing, use a non-identifying criteria discussion only and hold approval. Formal placement follows signed assignable rights. Do not commit a deposit that cannot be funded.
4. **Count cash once.** Approval, a sent envelope and a signature each have a different evidentiary meaning. Only reconciled settlement and a positive disbursement count toward receipts. Track losses, abandoned files and unrecovered costs in the business ledger even when no receipt exists.

## Audit across eleven processes

Each row connects an expected closing benefit to an observable test. The measures include manual pilot checks. Only the measures in the scorecard section below are computed by the application.

| Process | Effectiveness | Accuracy | Efficiency | Reliability | Compliance | Measure |
| --- | --- | --- | --- | --- | --- | --- |
| 1. Buyer discovery | Find recurring demand | Deed or inbound source identifies a candidate | Reuse known identities | Suppress duplicates and opt-outs | Verify lawful source and purpose | Confirmed buyers per researched buyer |
| 2. Buyer qualification | Eliminate dead exits | Direct dated ceiling, exclusions and location | Reuse one box per area | Pause on expiry, edits or missing limits | Record sharing limits | Current boxes and rejection reasons |
| 3. Parcel discovery | Find the exact lot | State, jurisdiction, APN, acreage and unit | Filter before owner work, cache pages | Hold conflicting IDs and unknown size | Respect source access and use | Fit rate and identity conflicts |
| 4. Off-market screening | Avoid competing inventory | Clear check with two independent references | Check before sales research | Hold stale, listed, withdrawn, pending and unclear | Verify listing agreements and authority | Listed leakage per advanced parcel |
| 5. Seller opportunity | Prefer direct evidence | Separate request, direct reply and refusal | Inbound first | No signal stays unconfirmed | Honor refusal and suppression | Confirmed requests within 30 days |
| 6. Land valuation | Avoid overstated exits | Verified comparable closed deeds | Reuse reports and bounded import | Withhold a range on thin or dispersed evidence | Verify commercial use and limitations | Comparable rejection and later pricing error |
| 7. Profitability | Preserve the minimum net | Recheck lower exit, cost evidence and funds | Stop before enrichment | Missing inputs or shortfall hold | No unauthorized offer | Stressed margin and realized variance |
| 8. Apify enrichment | Resolve a missing contact | Cross-check candidate on a second source | Skip known contacts, reserve before start | Block duplicate, unresolved and excess runs | Source approval, private access and cleanup | Charge per qualified parcel and verified contact |
| 9. Seller outreach | Find willing sellers | Log attempts, decisions and updated quotes | Avoid repeat first contact | Reject stale reviews and suppress opt-outs | Review channel and jurisdiction before contact | 14-day reply rate and explicit willingness |
| 10. Contract management | Obtain usable rights | Approved terms, signed agreement, assignment proof | One review per evidence version | No jumps, expired bids or duplicate deliveries | Operator checks legal role, authority and disclosure | Signed rights per approved parcel |
| 11. Placement and closing | Collect a supported fee | Placement, clearance, statement and funds | One placement per subject | Reject duplicate funds and cent mismatches | Confirm title instructions and permissions | Cash, profit and closing rate |

## Mandatory order and stop rules

**1 → 2 → 3.** Confirm buyer and scope, match the exact parcel, then verify availability. A town alone cannot distinguish excluded units. Require the applicable county and section when specified. A reported listing or contract needs newer evidence. A missing search result alone never proves availability.

**4 → 5 → 6.** Establish a preliminary range, classify the seller signal, then test profitability. Require at least five distinct comparable parcels, the same market and use, vacant single-parcel arm’s-length sales within one mile, within 15% of area, within 365 days across at least three months. Require a sale within 270 days and interquartile spread at most 35% of median. Recompute raw inputs. Review deeds, zoning, access, utilities, wetlands, hazards and buildability manually. An assessor value, pending deal or advertised price cannot fill in missing sales.

**7 → 8.** Verify two ownership records before optional contact research. Review source rights and channel restrictions. Check each contact against a second source. Send nothing automatically. Record seller confirmation and revised price. Log any authorized buyer presentation and response. A priced request can justify research but cannot approve terms.

**9 → 10.** Require verified email, direct seller interest, buyer acceptance, a valid written price, funded exposure, title company, future closing and operator review. Check the same evidence again at signing. Capture signed rights and diligence deadline, title file, placement and clearance, then reconcile disbursement. Cancel failed files with evidence. A changed offer requires renewed approval.

**Freshness.** PORT uses seven calendar days for listing and permission checks and 30 for buyer, parcel, sales report, owner, contact, price signal, offer and cost checks. Earlier express expirations control. Evidence revisions invalidate reviews when criteria, facts or the sales report change. These are pilot settings, as are the comparable filters and 10% haircut. They need validation by market. Recheck before irreversible action even within a window.

## A deal that should stop

**Illustrative test case · USD.** Buyer ceiling $40,000. Comparable lower quartile $37,000. Seller $30,000. Estimated costs $500. Reserve $500. Required profit $1,000.

| Evidence | Exit used | Exit after 10% cut | Maximum seller price | Net after costs and reserve | Decision |
| --- | ---: | ---: | ---: | ---: | --- |
| Before bid | $37,000 | $33,300 | $31,300 | $2,300 | Research only |
| Written bid of $35,000 | $35,000 | $31,500 | $29,500 | $500 | Hold, $500 short |
| Written bid of $36,000 | $36,000 | $32,400 | $30,400 | $1,400 | Margin passes |

The upper bound is the lowest of lower-quartile sales, effective buyer ceiling and current written bid when required. Subtract one cent for a strict ceiling. Round the stressed exit down to cents. Subtract all expected transaction costs, a positive reserve and a positive minimum profit to get the maximum seller price. Do not treat refundable earnest money as a permanent expense. Check deposit liquidity separately. Do not deduct a reserve again from actual results.

The $35,000 bid shows a nominal $4,500 spread after estimated costs. At the current price the stress test fails. The minimum bid that meets the $1,000 target in this illustration is $35,555.56 if the other limits permit it. A buyer ceiling alone cannot support an offer to a seller.

## Spending and recovery

- **Paid starts default to paused.** Require an approved source, account authentication, operator billing review, verified identity and explicit authorization. Reserve five cents under a database lock before starting. The internal maximum is $4.50 over any rolling 31 days (744 hours), at most 90 attempted starts, leaving $0.50 of the $5 operating budget unallocated. A calendar rollover does not replenish the allowance. This limits reservations. Vendor billing cycles, Actor pricing, minimums, external usage and fees require separate verification. The per-run parameter has pricing-model limits. Never assume a lead count.
- **Unknown charge means stop.** The private connection check shows known PORT run usage, unresolved cleanup, missing charges, overages and possible starts. It does not launch an Actor or read the entire provider bill. A pending start, incomplete cleanup, unreported amount or run over five cents blocks further starts even after the reservation expires. PORT checks all retained lookup records and stops if the history exceeds 20,000 entries. Reconcile externally, keep spending disabled during any unresolved dispute and never blindly retry. Existing searches are checked across providers for 30 days. Record other costs once by receipt.
- **Release safety.** No new schema or public activation is required for the rules. Stage the exact reviewed release with encrypted backup and disabled sending. Confirm authenticated readiness reports the expected commit and storage, unauthorized access fails, private assets match, and a failed restart restores the prior release. Keep application rollback separate from restoring a live database. A local drill cannot establish VPS health.

## Scorecard and experiment

| Observed measure | Definition and bias control |
| --- | --- |
| Seller response | First outbound attempt per seller inquiry with 14 full days elapsed. Count a connection or reply within that window. Split inbound and researched records. Separate pending cohorts. Repeat inquiries can still represent one person. |
| Willingness | Latest explicit positive decisions divided by all explicit positive and negative parcel decisions. This conditions on a decision. Also track direct confirmations within 30 days of first qualifying a priced request, including silent cases once mature. |
| Buyer acceptance | Latest accepted outcomes over distinct presented buyer and parcel pairs. Pending pairs stay in the denominator and are displayed separately. |
| Negotiated discount | Median percentage change from first documented direct ask to signed price over parcels with both amounts. This measures negotiation and says nothing by itself about market discount. |
| Conversion | Distinct signed parcels over approved parcels, then settled parcels over signed parcels. Open deals can depress these running ratios. Follow matured cohorts separately. |
| Unit sourcing cost | Known PORT run charges plus other logged sourcing receipts over distinct qualified parcels. An unknown run charge or empty denominator hides the result. Incomplete receipts understate it. |
| Realized profit | Statement assignment fee less all actual transaction costs including withheld expenses. Credit plus withholding must equal the statement fee. Deduct sourcing and unallocated failed-file costs separately for business contribution. |

**Benchmarks.** Zero known listed parcels advanced, unauthorized disclosures, duplicate payments or unapproved paid starts. Require evidence on every advanced file and a statement match to the cent on every recognized receipt. Stop the affected path on any breach. A blank rate is unknown. Wilson 95% intervals show sampling uncertainty and cannot correct selection bias.

**Proposed pilot.** Freeze policy and log each eligible parcel once. Compare prioritizing direct requests against the current order on equally eligible, authorized cases within the same buyer area, week and channel. Randomize review order within these groups and keep the same contact approach and time budget. Keep rejected records for a blind manual sample of missed opportunities. Never contact suppressed controls. Separate inbound from researched sources. Define the primary early metric as owner-confirmed, margin-qualified opportunities per 100 eligible parcels within 30 days. Compare the fully loaded contribution per reviewed parcel and hour after 90 days, flag open files and repeat after settlement. These cohort comparisons require manual review beyond the dashboard.

Treat the first 30 mature cases per group as an instrumentation check only. Estimate an adequate sample from the observed baseline and minimum worthwhile improvement before expanding. Require positive contribution, reconciled costs and replicated improvement across two mature cohorts before scaling spend. Record no-response, decline, price, title, access, buyer withdrawal and funding losses. Never turn a heuristic into a probability without holdout validation.

## Repository findings and release acceptance

- The previous flow coupled valuation to a reply, permitted incomplete economics before enrichment and allowed unsupported worksheet closings. The review branch now shares server-side gates, reuses the existing valuation and economics modules and isolates unverified receipts. Existing records lacking proof need review. The separate command-center proposal remains outside this change.
- The [component register](strategy-components.json) maps the server, data layer, release files and legacy helpers to this matrix. Its inventory test flags unmapped additions and missing test references. It does not certify a module's behavior. Require evidence, negative tests, a metric, permission review and rollback notes for every behavioral change. Simulation and seed paths have no authority to approve an operational step.
- **Acceptance tests.** Prove early valuation without a reply, rejection of missing and stale evidence, comparable identity checks, strict price boundaries, unapproved or duplicate paid starts, unverified contacts, unfunded deposits, duplicate send prevention, skipped stages, payment mismatch and repeated closing. Exercise the approved path on isolated PostgreSQL and simulate vendors. Run type checking, both builds, web form and admin width checks, and release failure tests.
- **Outstanding checks.** Two references can still be wrong or describe the same underlying feed. Manually verify listing coverage, parcel rights, actual title and legal authority. The application cannot authenticate the underlying documents. No live provider pricing, deliverability, payout or production performance was validated. Keep paid enrichment and contract delivery disabled pending controlled verification.

## Primary references

- [RESO listing status definitions](https://dd.reso.org/DD2.1/lookups/StandardStatus/) distinguish withdrawn and hold from an ended listing agreement. Check for relisting even after expiration.
- [Florida DOR transfer qualification manual](https://floridarevenue.com/property/Documents/RPTQC_Manual.pdf) supports reviewing transfer validity and arm’s-length evidence. PORT’s numerical filters are internal.
- [Apify run parameters](https://docs.apify.com/api/v2/actors-runs-post) and [account usage limits](https://docs.apify.com/api/v2/users-limits-put) describe separate controls.
- [NIST interval guidance](https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm) covers uncertainty for proportions.
- [Florida broker definition](https://www.flsenate.gov/Laws/Statutes/2026/475.01), [exceptions](https://www.flsenate.gov/Laws/Statutes/2026/475.011) and [telephone solicitation](https://www.flsenate.gov/Laws/Statutes/2026/501.059) are review inputs. Determine applicable role and state rules before disclosure or marketing. A purchase agreement alone cannot establish that an exemption applies.
- [FTC email guidance](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business) and [telemarketing guidance](https://www.ftc.gov/business-guidance/resources/complying-telemarketing-sales-rule) inform channel checks. No automated legal clearance is provided.
