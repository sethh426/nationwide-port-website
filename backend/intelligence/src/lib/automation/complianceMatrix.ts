/**
 * Sentra State Compliance & Legal Rules Matrix
 * 
 * Enforces state-specific wholesaling statutes, mandatory equitable interest disclosures,
 * licensing restrictions, and advertising compliance controls.
 */

export interface StateComplianceRule {
  state: string;
  stateCode: string;
  wholesalingPermitted: boolean;
  licensingRequired: boolean;
  mandatoryAssignmentDisclosure: boolean;
  requiredDisclosures: string;
  earnestMoneyGuidelines: string;
  doubleClosingRecommended: boolean;
  advertisingRule: string;
  regulatoryRiskScore: 'Low / Favorable' | 'Moderate / Strict Disclosures' | 'High / Requires License or Double Close';
}

export const STATE_COMPLIANCE_DATABASE: Record<string, StateComplianceRule> = {
  FL: {
    state: 'Florida',
    stateCode: 'FL',
    wholesalingPermitted: true,
    licensingRequired: false,
    mandatoryAssignmentDisclosure: true,
    requiredDisclosures: 'Wholesaler must disclose in writing that they hold equitable interest under contract and are assigning contractual rights, not marketing legal title.',
    earnestMoneyGuidelines: 'Standard $500 - $1,000 held by licensed title company escrow agent.',
    doubleClosingRecommended: false,
    advertisingRule: 'Advertisements must state "Contract for sale and purchase for assignment" and must not claim ownership of real property.',
    regulatoryRiskScore: 'Low / Favorable',
  },
  TX: {
    state: 'Texas',
    stateCode: 'TX',
    wholesalingPermitted: true,
    licensingRequired: false,
    mandatoryAssignmentDisclosure: true,
    requiredDisclosures: 'Texas Property Code Section 5.086 requires explicit written disclosure to both seller and prospective assignee of equitable interest nature prior to entering contract.',
    earnestMoneyGuidelines: 'Option fee or earnest deposit held in escrow by title company.',
    doubleClosingRecommended: false,
    advertisingRule: 'Strict prohibition against marketing real property without a broker license. Must market only the contractual right to purchase.',
    regulatoryRiskScore: 'Moderate / Strict Disclosures',
  },
  NC: {
    state: 'North Carolina',
    stateCode: 'NC',
    wholesalingPermitted: true,
    licensingRequired: false,
    mandatoryAssignmentDisclosure: true,
    requiredDisclosures: 'Must explicitly disclose contractual role as principal buyer/assignor with assignability provision in initial agreement.',
    earnestMoneyGuidelines: 'Due diligence fee paid to seller; earnest money deposit held in attorney trust account.',
    doubleClosingRecommended: false,
    advertisingRule: 'Must clearly state assignment of contract rights.',
    regulatoryRiskScore: 'Low / Favorable',
  },
  AZ: {
    state: 'Arizona',
    stateCode: 'AZ',
    wholesalingPermitted: true,
    licensingRequired: false,
    mandatoryAssignmentDisclosure: true,
    requiredDisclosures: 'Arizona Wholesaling Disclosure Law requires written disclosure to all parties that wholesaler holds contractual interest and will receive assignment fee.',
    earnestMoneyGuidelines: '$1,000 deposited with certified Arizona title/escrow company.',
    doubleClosingRecommended: false,
    advertisingRule: 'Must not advertise property for sale as owner; must advertise contract for assignment.',
    regulatoryRiskScore: 'Moderate / Strict Disclosures',
  },
  GA: {
    state: 'Georgia',
    stateCode: 'GA',
    wholesalingPermitted: true,
    licensingRequired: false,
    mandatoryAssignmentDisclosure: true,
    requiredDisclosures: 'Clear written notice in purchase contract allowing assignment and stating buyer is an investor seeking wholesale profit.',
    earnestMoneyGuidelines: 'Held by closing attorney in IOLTA trust account.',
    doubleClosingRecommended: false,
    advertisingRule: 'Must advertise equitable interest or assignable contract only.',
    regulatoryRiskScore: 'Low / Favorable',
  },
  OH: {
    state: 'Ohio',
    stateCode: 'OH',
    wholesalingPermitted: true,
    licensingRequired: false,
    mandatoryAssignmentDisclosure: true,
    requiredDisclosures: 'Disclose assignable purchase contract and that assignor acts solely as contractual principal.',
    earnestMoneyGuidelines: 'Held in title company escrow.',
    doubleClosingRecommended: false,
    advertisingRule: 'Must clearly identify transaction as assignment of contract rights.',
    regulatoryRiskScore: 'Low / Favorable',
  },
  IN: {
    state: 'Indiana',
    stateCode: 'IN',
    wholesalingPermitted: true,
    licensingRequired: false,
    mandatoryAssignmentDisclosure: true,
    requiredDisclosures: 'Full disclosure of equitable interest status and intent to assign contract for fee.',
    earnestMoneyGuidelines: 'Standard $500 - $1,000 title company escrow deposit.',
    doubleClosingRecommended: false,
    advertisingRule: 'Must advertise assignable purchase contract, not real property.',
    regulatoryRiskScore: 'Low / Favorable',
  },
  IL: {
    state: 'Illinois',
    stateCode: 'IL',
    wholesalingPermitted: true,
    licensingRequired: true, // Illinois wholesaling act requires broker license if more than 1 transaction per 24 months or double close
    mandatoryAssignmentDisclosure: true,
    requiredDisclosures: 'Illinois Real Estate License Act restricts wholesaling to one transaction in 12 months unless licensed, or requires double closing (A-to-B, B-to-C).',
    earnestMoneyGuidelines: 'Escrow deposit with licensed title company.',
    doubleClosingRecommended: true,
    advertisingRule: 'Requires licensed broker or double-close closing structure.',
    regulatoryRiskScore: 'High / Requires License or Double Close',
  },
};
