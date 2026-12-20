/**
 * Sentra Buyer Demand Radar
 * 
 * Aggregates development signals, building permit filings, planning commission agendas,
 * and builder land-acquisition announcements to compute buyer urgency and active demand density.
 */

export interface DemandSignal {
  id: number;
  buyerId: number;
  companyName: string;
  signalType: 'permit_application' | 'planning_commission' | 'public_announcement' | 'land_acquisition_page' | 'recent_purchase';
  source: string;
  signalDate: string;
  county: string;
  state: string;
  description: string;
  confidenceLevel: 'Verified' | 'High' | 'Moderate';
}

export interface CountyDemandSummary {
  county: string;
  state: string;
  activeBuilderCount: number;
  recentPermitsCount: number;
  demandIntensity: 'Extreme' | 'High' | 'Moderate' | 'Low';
  dominantCategory: string;
  averageAcreageSought: string;
  typicalBudgetCeiling: number;
}

export function evaluateBuyerActivityStatus(recentSignalsCount: number, daysSinceLastSignal: number): {
  status: 'verified_active' | 'potential_active' | 'unverified' | 'inactive';
  urgencyScore: number;
} {
  if (recentSignalsCount >= 2 && daysSinceLastSignal <= 45) {
    return { status: 'verified_active', urgencyScore: 95 };
  }
  if (recentSignalsCount >= 1 && daysSinceLastSignal <= 90) {
    return { status: 'potential_active', urgencyScore: 75 };
  }
  if (daysSinceLastSignal <= 180) {
    return { status: 'unverified', urgencyScore: 50 };
  }
  return { status: 'inactive', urgencyScore: 20 };
}
