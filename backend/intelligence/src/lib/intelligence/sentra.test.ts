import { describe, it, expect } from 'vitest';
import { calculateDealEconomics } from './calculator';
import { computePropertyBuyerMatch, DEFAULT_MATCHING_WEIGHTS } from './matching';
import { DiscoverySourceAdapter } from './discovery';
import { resolveOwnerIdentity } from './ownerResolution';
import { reconcileSettlementStatement } from '../transactions/closingCoordinator';
import { generateContractDocument } from '../transactions/contracts';

describe('Sentra Deal Economics & Profit Engine', () => {
  it('calculates accurate MAO based on builder price, target assignment fee, and expenses', () => {
    const calc = calculateDealEconomics({
      askingPrice: 28500,
      estimatedMarketValue: 42000,
      builderMaxPrice: 36000,
      targetAssignmentFee: 10000,
      closingExpenses: 1500,
      dueDiligenceExpenses: 500,
      riskReserve: 2000,
      minimumAcceptableFee: 5000,
    });

    // MAO = 36000 - (10000 + 1500 + 500 + 2000) = 22,000
    expect(calc.maximumAllowableOffer).toBe(22000);
    expect(calc.requiresNegotiation).toBe(true);
    expect(calc.askingPriceNet).toBe(3500);
    expect(calc.isViable).toBe(true);
    expect(calc.netTransactionProfit).toBeGreaterThanOrEqual(5000);
    expect(calc.dealOpportunityScore).toBeGreaterThanOrEqual(70);
  });

  it('rejects deals when net profit is below minimum acceptable threshold', () => {
    const calc = calculateDealEconomics({
      askingPrice: 35000,
      estimatedMarketValue: 36000,
      builderMaxPrice: 36000,
      targetAssignmentFee: 3000,
      closingExpenses: 1500,
      dueDiligenceExpenses: 500,
      riskReserve: 1000,
      minimumAcceptableFee: 5000,
    });

    expect(calc.isViable).toBe(false);
    expect(calc.priorityTier).toBe('disqualified');
    expect(calc.rejectionReasons.some((r) => r.includes('below minimum threshold'))).toBe(true);
  });

  it('rejects deals when parcel is landlocked without road access', () => {
    const calc = calculateDealEconomics({
      askingPrice: 20000,
      estimatedMarketValue: 40000,
      builderMaxPrice: 35000,
      hasRoadAccess: false,
    });

    expect(calc.isViable).toBe(false);
    expect(calc.rejectionReasons.some((r) => r.includes('road access'))).toBe(true);
  });
});

describe('Sentra Intelligent Deal Matching Engine', () => {
  it('computes 7-factor weighted score and generates explainable rationale', () => {
    const match = computePropertyBuyerMatch(
      {
        id: 101,
        apn: '24-28-15-000000-012040',
        address: 'Lot 14 CR 540A',
        county: 'Polk',
        state: 'FL',
        acreage: 1.25,
        askingPrice: 28500,
        estimatedMarketValue: 42000,
        zoningClassification: 'RS (Residential Suburban)',
        permittedUses: 'Single-Family Detached Residence',
        roadAccess: 'County Paved Two-Lane Road',
        utilityAvailability: 'Electric at Frontage; City Water at Street',
        floodZone: 'Zone X (Minimal Flood Hazard)',
        wetlandIndicators: 'None Detected',
        confidenceScore: 94,
      },
      {
        id: 301,
        companyName: 'Apex Landmark Builders LLC',
        category: 'residential_builder',
        preferredCounties: ['Polk', 'Lake'],
        preferredStates: ['FL'],
        preferredZoning: ['RS', 'Residential'],
        minAcreage: 0.5,
        maxAcreage: 3.0,
        budgetMin: 20000,
        budgetMax: 50000,
        utilityRequirements: 'Electric at frontage',
        roadAccessRequirements: 'Dedicated paved road',
        status: 'verified_active',
      },
      DEFAULT_MATCHING_WEIGHTS
    );

    expect(match.overallScore).toBeGreaterThanOrEqual(85);
    expect(match.factors.locationScore).toBe(100);
    expect(match.factors.zoningScore).toBe(100);
    expect(match.factors.priceScore).toBe(100);
    expect(match.explanation).toContain('Apex Landmark Builders LLC');
  });
});

describe('Sentra Owner Identity Resolution', () => {
  it('accurately identifies LLC, Trust, and Absentee ownership structures', () => {
    const trustResolution = resolveOwnerIdentity({
      rawOwnerName: 'Eleanor Vance Living Trust',
      propertyAddress: 'Lot 14 CR 540A',
      propertyState: 'FL',
      mailingState: 'NY',
    });

    expect(trustResolution.entityType).toBe('Trust');
    expect(trustResolution.isAbsenteeOwner).toBe(true);

    const llcResolution = resolveOwnerIdentity({
      rawOwnerName: 'Crestwood Capital Holdings LLC',
      propertyAddress: 'Tract 18 Honea Egypt Rd',
      propertyState: 'TX',
      mailingState: 'CA',
    });

    expect(llcResolution.entityType).toBe('LLC');
    expect(llcResolution.isAbsenteeOwner).toBe(true);
  });
});

describe('Sentra Title Settlement & Escrow Reconciliation', () => {
  it('accurately balances gross assignment fee and net realized profit', () => {
    const rec = reconcileSettlementStatement(36000, 24500, 1200, 300, 0);

    expect(rec.isBalanced).toBe(true);
    expect(rec.grossAssignmentFee).toBe(11500);
    expect(rec.netRealizedRevenue).toBe(10000);
  });
});

describe('Sentra Contracts & Assignment Generator', () => {
  it('generates legally reviewed assignment agreement with mandatory disclosures', () => {
    const doc = generateContractDocument({
      contractType: 'assignment_agreement',
      propertyAddress: 'Lot 14 CR 540A',
      county: 'Polk',
      state: 'FL',
      apn: '24-28-15-000000-012040',
      acreage: 1.25,
      sellerName: 'Eleanor Vance Living Trust',
      buyerName: 'Apex Landmark Builders LLC',
      purchasePrice: 24500,
      assignmentFee: 11500,
      earnestMoney: 1000,
      inspectionPeriodDays: 21,
      closingPeriodDays: 30,
    });

    expect(doc.contractType).toBe('assignment_agreement');
    expect(doc.clauses.length).toBeGreaterThanOrEqual(4);
    expect(doc.extractedMetadata.assignmentClauseVerified).toBe(true);
    expect(doc.disclosures.some((d) => d.includes('equitable contractual interest'))).toBe(true);
  });
});
