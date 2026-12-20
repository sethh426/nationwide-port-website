/**
 * Sentra Intelligent Deal Matching Engine
 * 
 * Computes multi-factor compatibility between land parcels and active builder criteria.
 * Configurable weights with explainable match rationale.
 */

export interface MatchingWeights {
  locationMatch: number; // default 20%
  zoningMatch: number; // default 20%
  priceMatch: number; // default 20%
  parcelSizeMatch: number; // default 15%
  accessUtilityMatch: number; // default 10%
  feasibilityMatch: number; // default 10%
  dataConfidenceMatch: number; // default 5%
}

export const DEFAULT_MATCHING_WEIGHTS: MatchingWeights = {
  locationMatch: 0.20,
  zoningMatch: 0.20,
  priceMatch: 0.20,
  parcelSizeMatch: 0.15,
  accessUtilityMatch: 0.10,
  feasibilityMatch: 0.10,
  dataConfidenceMatch: 0.05,
};

export interface PropertyMatchData {
  id: number;
  apn: string;
  address: string;
  county: string;
  state: string;
  acreage: number;
  askingPrice: number;
  estimatedMarketValue: number;
  zoningClassification: string;
  permittedUses: string;
  roadAccess: string;
  utilityAvailability: string;
  floodZone: string;
  wetlandIndicators: string;
  confidenceScore: number;
}

export interface BuyerMatchData {
  id: number;
  companyName: string;
  category: string;
  preferredCounties: string[];
  preferredStates: string[];
  preferredZoning: string[];
  minAcreage: number;
  maxAcreage: number;
  budgetMin: number;
  budgetMax: number;
  utilityRequirements: string;
  roadAccessRequirements: string;
  status: string;
}

export interface MatchResult {
  propertyId: number;
  buyerId: number;
  buyerName: string;
  overallScore: number; // 0 - 100
  factors: {
    locationScore: number; // 0 - 100
    zoningScore: number;
    priceScore: number;
    parcelSizeScore: number;
    accessUtilityScore: number;
    feasibilityScore: number;
    dataConfidenceScore: number;
  };
  explanation: string;
  highlights: string[];
  caveats: string[];
}

export function computePropertyBuyerMatch(
  property: PropertyMatchData,
  buyer: BuyerMatchData,
  weights: MatchingWeights = DEFAULT_MATCHING_WEIGHTS
): MatchResult {
  const highlights: string[] = [];
  const caveats: string[] = [];

  // 1. Location Score (20%)
  const stateMatches = buyer.preferredStates.some(
    (s) => s.toLowerCase() === property.state.toLowerCase() || buyer.preferredStates.includes('*')
  );
  const countyMatches = buyer.preferredCounties.some(
    (c) => c.toLowerCase() === property.county.toLowerCase() || buyer.preferredCounties.includes('*')
  );

  let locationScore = 0;
  if (stateMatches && countyMatches) {
    locationScore = 100;
    highlights.push(`Direct territory match in ${property.county} County, ${property.state}.`);
  } else if (stateMatches) {
    locationScore = 60;
    caveats.push(`State matches (${property.state}), but county (${property.county}) is outside primary target list.`);
  } else {
    locationScore = 10;
    caveats.push(`Property state (${property.state}) outside builder active footprint.`);
  }

  // 2. Zoning Score (20%)
  const zoningText = (property.zoningClassification + ' ' + property.permittedUses).toLowerCase();
  const zoningMatches = buyer.preferredZoning.some((z) => zoningText.includes(z.toLowerCase()));

  let zoningScore = 0;
  if (zoningMatches) {
    zoningScore = 100;
    highlights.push(`Zoning (${property.zoningClassification}) supports buyer's preferred development category.`);
  } else if (zoningText.includes('residential') || zoningText.includes('agricultural') || zoningText.includes('mixed')) {
    zoningScore = 65;
    caveats.push(`Zoning classification (${property.zoningClassification}) requires standard zoning variance review.`);
  } else {
    zoningScore = 20;
    caveats.push(`Zoning (${property.zoningClassification}) may not align with builder permitted uses.`);
  }

  // 3. Price Score (20%)
  let priceScore = 0;
  if (property.askingPrice <= buyer.budgetMax && property.askingPrice >= buyer.budgetMin) {
    priceScore = 100;
    highlights.push(`Asking price ($${property.askingPrice.toLocaleString()}) well within buyer's budget cap of $${buyer.budgetMax.toLocaleString()}.`);
  } else if (property.askingPrice < buyer.budgetMin) {
    priceScore = 85;
    highlights.push(`Sub-budget opportunity: $${property.askingPrice.toLocaleString()} is below maximum acquisition threshold.`);
  } else if (property.askingPrice <= buyer.budgetMax * 1.15) {
    priceScore = 55;
    caveats.push(`Asking price ($${property.askingPrice.toLocaleString()}) slightly above target budget ($${buyer.budgetMax.toLocaleString()}); requires seller discount.`);
  } else {
    priceScore = 15;
    caveats.push(`Asking price exceeds builder maximum purchase ceiling by >15%.`);
  }

  // 4. Parcel Size Score (15%)
  let parcelSizeScore = 0;
  if (property.acreage >= buyer.minAcreage && property.acreage <= buyer.maxAcreage) {
    parcelSizeScore = 100;
    highlights.push(`Acreage (${property.acreage} ac) fits buyer target specification (${buyer.minAcreage} - ${buyer.maxAcreage} ac).`);
  } else if (property.acreage >= buyer.minAcreage * 0.8 && property.acreage <= buyer.maxAcreage * 1.25) {
    parcelSizeScore = 65;
    caveats.push(`Acreage (${property.acreage} ac) close to threshold bounds (${buyer.minAcreage} - ${buyer.maxAcreage} ac).`);
  } else {
    parcelSizeScore = 20;
    caveats.push(`Acreage (${property.acreage} ac) diverges significantly from target model.`);
  }

  // 5. Access and Utilities (10%)
  let accessUtilityScore = 50;
  const accessLower = property.roadAccess.toLowerCase();
  const utilityLower = property.utilityAvailability.toLowerCase();

  if (accessLower.includes('paved') || accessLower.includes('county maintained')) {
    accessUtilityScore += 25;
    highlights.push('Verified paved direct road access.');
  } else {
    caveats.push('Road access is unpaved or requires easement verification.');
  }

  if (utilityLower.includes('electric') || utilityLower.includes('public water')) {
    accessUtilityScore += 25;
    highlights.push('Utilities present at street frontage.');
  } else {
    caveats.push('Utility connection requires well/septic or extension engineering.');
  }
  accessUtilityScore = Math.min(100, accessUtilityScore);

  // 6. Development Feasibility (10%)
  let feasibilityScore = 70;
  if (property.floodZone.toLowerCase().includes('zone x') || property.floodZone.toLowerCase().includes('minimal')) {
    feasibilityScore += 15;
  } else {
    feasibilityScore -= 25;
    caveats.push(`Flood Zone risk: ${property.floodZone}.`);
  }

  if (property.wetlandIndicators.toLowerCase().includes('none')) {
    feasibilityScore += 15;
  } else {
    feasibilityScore -= 25;
    caveats.push(`Potential wetland indicator: ${property.wetlandIndicators}.`);
  }
  feasibilityScore = Math.max(10, Math.min(100, feasibilityScore));

  // 7. Data Confidence (5%)
  const dataConfidenceScore = Math.min(100, property.confidenceScore);

  // Weighted overall calculation
  const weightedSum =
    locationScore * weights.locationMatch +
    zoningScore * weights.zoningMatch +
    priceScore * weights.priceMatch +
    parcelSizeScore * weights.parcelSizeMatch +
    accessUtilityScore * weights.accessUtilityMatch +
    feasibilityScore * weights.feasibilityMatch +
    dataConfidenceScore * weights.dataConfidenceMatch;

  const overallScore = Math.round(weightedSum);

  const explanation = [
    `Parcel in ${property.county}, ${property.state} (${property.acreage} ac) matches ${buyer.companyName}'s target development criteria with a ${overallScore}/100 confidence fit.`,
    highlights.slice(0, 2).join(' '),
    caveats.length > 0 ? `Key due diligence item: ${caveats[0]}` : 'All initial screening criteria satisfied.',
  ].join(' ');

  return {
    propertyId: property.id,
    buyerId: buyer.id,
    buyerName: buyer.companyName,
    overallScore,
    factors: {
      locationScore,
      zoningScore,
      priceScore,
      parcelSizeScore,
      accessUtilityScore,
      feasibilityScore,
      dataConfidenceScore,
    },
    explanation,
    highlights,
    caveats,
  };
}
