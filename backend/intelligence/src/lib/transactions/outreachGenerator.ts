/**
 * Sentra AI Outreach Generator & Approval Gate
 * 
 * Generates personalized, property-specific communications for Sellers and Builders.
 * Enforces strict compliance:
 * - No fabricated prior relationships or simulated defect claims
 * - Transparent principal buyer disclosure
 * - Mandatory human approval gate before transmission
 */

export interface SellerOutreachInput {
  ownerName: string;
  propertyAddress: string;
  county: string;
  state: string;
  apn: string;
  acreage: number;
  initialCashOfferTarget?: number;
  isAbsentee: boolean;
}

export interface BuilderOutreachInput {
  principalContact: string;
  companyName: string;
  propertyAddress: string;
  county: string;
  state: string;
  apn: string;
  acreage: number;
  zoning: string;
  askingOrAssignmentPrice: number;
  utilityStatus: string;
  roadAccess: string;
}

export interface GeneratedCommunication {
  channel: 'email' | 'letter' | 'phone_script';
  subject: string;
  messageBody: string;
  complianceDisclosures: string[];
  requiresApproval: boolean;
  approvalStatus: 'pending_operator_review' | 'approved' | 'rejected';
}

export function draftSellerAcquisitionOutreach(input: SellerOutreachInput): GeneratedCommunication {
  const subject = `Inquiry regarding your vacant land parcel in ${input.county} County, ${input.state} (APN: ${input.apn})`;

  const messageBody = `Dear ${input.ownerName},

I am contacting you directly regarding your ${input.acreage}-acre parcel located in ${input.county} County, ${input.state} (Parcel APN: ${input.apn}).

We are an active private land acquisition company working alongside regional builders to purchase vacant acreage for upcoming residential and land holding projects.

If you have considered selling this property or would welcome a straightforward, all-cash purchase without agent commissions, repair obligations, or listing delays, we would welcome the opportunity to make an offer.

Key terms we provide:
• Cash purchase with no seller-paid broker commissions or closing fees
• Straightforward closing through an established, insured local title company
• Flexible closing timeline to accommodate your tax and schedule requirements
${input.initialCashOfferTarget ? `• Preliminary cash valuation range: approximately $${input.initialCashOfferTarget.toLocaleString()} (subject to standard title and boundary confirmation)` : ''}

If you are open to discussing an offer or reviewing a formal proposal, please reply to this message or call our acquisition desk directly at your earliest convenience.

Sincerely,

Acquisitions Team
Sentra Land Acquisition & Deal Management
Direct Line: (800) 555-0192 | Email: acquisitions@sentra-land.com`;

  return {
    channel: 'email',
    subject,
    messageBody,
    complianceDisclosures: [
      'Sentra operates as a principal contract buyer or contract assignee, not as a listing broker.',
      'All transactions are subject to written purchase agreement and clear title examination by a licensed title company.',
    ],
    requiresApproval: true,
    approvalStatus: 'pending_operator_review',
  };
}

export function draftBuilderDispositionPitch(input: BuilderOutreachInput): GeneratedCommunication {
  const subject = `Available Acquisition Opportunity: ${input.acreage} AC in ${input.county} County (${input.zoning}) for ${input.companyName}`;

  const messageBody = `Hi ${input.principalContact},

I hope you are having a productive week.

We have secured contractual acquisition rights on a prime ${input.acreage}-acre parcel in ${input.county} County, ${input.state} (APN: ${input.apn}) that aligns directly with ${input.companyName}'s active development criteria.

Opportunity Snapshot:
• Location: ${input.propertyAddress}, ${input.county} County, ${input.state}
• Parcel Size: ${input.acreage} Acres
• Current Zoning: ${input.zoning}
• Access & Utilities: ${input.roadAccess} | ${input.utilityStatus}
• Acquisition Pricing: $${input.askingOrAssignmentPrice.toLocaleString()} (All-inclusive contract assignment)
• Feasibility Window: Standard 21-day due diligence inspection period

Full parcel GIS data, flood map overlay, preliminary zoning report, and comparable sales can be reviewed in your builder workspace or sent immediately upon request.

Let me know if you would like us to reserve this parcel for your acquisition team's review this week.

Best regards,

Dispositions & Institutional Partnerships
Sentra Real Estate Wholesaling Platform
Direct Line: (800) 555-0192 | partners@sentra-land.com`;

  return {
    channel: 'email',
    subject,
    messageBody,
    complianceDisclosures: [
      'Sentra holds equitable contractual rights via an assignable purchase and sale agreement.',
      'Assignee must conduct independent development feasibility and environmental due diligence.',
    ],
    requiresApproval: true,
    approvalStatus: 'pending_operator_review',
  };
}
