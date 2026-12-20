/**
 * Sentra Transaction Contracts & Document Engine
 * 
 * Manages legally reviewed assignable Purchase & Sale Agreements,
 * Assignment of Contract agreements, and closing escrow instructions.
 */

export interface ContractDraftInput {
  contractType: 'purchase_and_sale' | 'assignment_agreement' | 'double_close_escrow';
  propertyAddress: string;
  county: string;
  state: string;
  apn: string;
  acreage: number;
  sellerName: string;
  buyerName?: string;
  purchasePrice: number;
  assignmentFee?: number;
  earnestMoney: number;
  inspectionPeriodDays: number;
  closingPeriodDays: number;
  assignedClosingCompany?: string;
}

export interface ContractDocument {
  title: string;
  contractType: string;
  clauses: {
    heading: string;
    text: string;
  }[];
  extractedMetadata: {
    parties: string;
    legalDescription: string;
    apn: string;
    purchasePrice: string;
    earnestMoney: string;
    assignmentClauseVerified: boolean;
    inspectionDeadlineDays: number;
    closingDeadlineDays: number;
    contingencyList: string[];
  };
  disclosures: string[];
  requiresLegalReview: boolean;
}

export function generateContractDocument(input: ContractDraftInput): ContractDocument {
  const isAssignment = input.contractType === 'assignment_agreement';

  if (isAssignment) {
    return {
      title: `ASSIGNMENT OF PURCHASE AND SALE AGREEMENT — PARCEL ${input.apn}`,
      contractType: 'assignment_agreement',
      clauses: [
        {
          heading: '1. Recitals and Assignment of Rights',
          text: `For valuable consideration of $${(input.assignmentFee || 10000).toLocaleString()} (the "Assignment Fee"), Assignor (Sentra / ClubSP Land Acquisition LLC) hereby transfers, conveys, and assigns to Assignee (${input.buyerName || 'Qualified Builder / Buyer'}) all right, title, and contractual interest in and to that certain Purchase and Sale Agreement dated for the property located at ${input.propertyAddress}, County of ${input.county}, State of ${input.state}, APN: ${input.apn} (${input.acreage} Acres).`,
        },
        {
          heading: '2. Underlying Purchase Price and Escrow Funding',
          text: `Assignee expressly assumes all performance duties under the Underlying Purchase Agreement, including the direct funding of the underlying Purchase Price of $${input.purchasePrice.toLocaleString()} to the Escrow / Title Company at closing.`,
        },
        {
          heading: '3. Payment of Assignment Fee',
          text: `The Assignment Fee shall be disbursed directly to Assignor by the closing title company upon successful final recording and closing of the underlying conveyance. If closing fails due to seller title default, Assignee earnest deposit shall be returned in full.`,
        },
        {
          heading: '4. Non-Warranty of Physical Site Conditions',
          text: `Assignee acknowledges having conducted independent zoning, environmental, soil, wetland, access, and utility feasibility diligence during the inspection contingency timeframe.`,
        },
      ],
      extractedMetadata: {
        parties: `Assignor: Sentra Land Holdings / Assignee: ${input.buyerName || 'Buyer'}`,
        legalDescription: `${input.propertyAddress}, ${input.county} County, ${input.state}`,
        apn: input.apn,
        purchasePrice: `$${input.purchasePrice.toLocaleString()} (Underlying) + $${(input.assignmentFee || 0).toLocaleString()} (Assignment Fee)`,
        earnestMoney: `$${input.earnestMoney.toLocaleString()}`,
        assignmentClauseVerified: true,
        inspectionDeadlineDays: input.inspectionPeriodDays,
        closingDeadlineDays: input.closingPeriodDays,
        contingencyList: [
          'Clear marketable insurable title policy',
          'Verification of physical and legal road access',
          'Builder feasibility acceptance',
        ],
      },
      disclosures: [
        'Mandatory Wholesaling Disclosure: Assignor holds equitable contractual interest only and is not the current recorded deed holder of the real property.',
        'Transaction will close through a licensed and insured Title / Escrow Company.',
      ],
      requiresLegalReview: true,
    };
  }

  // Standard Assignable Purchase & Sale Agreement
  return {
    title: `REAL ESTATE PURCHASE AND SALE AGREEMENT (ASSIGNABLE) — PARCEL ${input.apn}`,
    contractType: 'purchase_and_sale',
    clauses: [
      {
        heading: '1. Agreement to Sell and Purchase',
        text: `Seller (${input.sellerName}) agrees to sell and Buyer (Sentra / ClubSP Land Acquisition LLC and/or assigns) agrees to purchase the unimproved real property situated in ${input.county} County, ${input.state}, described as APN ${input.apn}, containing approximately ${input.acreage} acres, more or less.`,
      },
      {
        heading: '2. Purchase Price and Earnest Money Deposit',
        text: `The total Purchase Price is $${input.purchasePrice.toLocaleString()} cash at closing. Buyer shall deposit Earnest Money of $${input.earnestMoney.toLocaleString()} with the designated Title / Closing Agent within five (5) business days of mutual execution.`,
      },
      {
        heading: '3. Assignability Clause',
        text: `Seller acknowledges and agrees that Buyer may assign its rights, duties, and interest in this Agreement to a qualified building partner or affiliate prior to closing, without altering the agreed purchase price or closing terms to Seller.`,
      },
      {
        heading: '4. Due Diligence and Inspection Period',
        text: `Buyer shall have a period of ${input.inspectionPeriodDays} days from the Effective Date to review title, verify zoning, evaluate soil perc feasibility, confirm road access, and complete customary land diligence. If Buyer deems the property unsuitable for its intended development in its sole discretion, Buyer may terminate this Agreement and receive an immediate refund of earnest money.`,
      },
      {
        heading: '5. Title, Closing and Prorations',
        text: `Closing shall occur within ${input.closingPeriodDays} days of mutual acceptance through ${input.assignedClosingCompany || 'a licensed title and escrow company'}. Seller shall convey clear, insurable, marketable fee simple title via Special or General Warranty Deed, free and clear of all liens and encumbrances. Property taxes shall be prorated to the date of closing.`,
      },
    ],
    extractedMetadata: {
      parties: `Seller: ${input.sellerName} / Buyer: Sentra Land Holdings and/or assigns`,
      legalDescription: `${input.propertyAddress}, ${input.county}, ${input.state}`,
      apn: input.apn,
      purchasePrice: `$${input.purchasePrice.toLocaleString()}`,
      earnestMoney: `$${input.earnestMoney.toLocaleString()}`,
      assignmentClauseVerified: true,
      inspectionDeadlineDays: input.inspectionPeriodDays,
      closingDeadlineDays: input.closingPeriodDays,
      contingencyList: [
        'Clear marketable title free of unrecorded liens or back tax liabilities',
        'Zoning and buildability confirmation for intended residential/commercial use',
        'Verification of dedicated ingress/egress road access',
      ],
    },
    disclosures: [
      'Buyer is acting as a principal investor / contract purchaser and not as a licensed real estate broker representing Seller.',
      'Contract contains express right to assign contractual rights.',
    ],
    requiresLegalReview: true,
  };
}
