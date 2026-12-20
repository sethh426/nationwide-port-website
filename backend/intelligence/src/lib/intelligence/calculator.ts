/**
 * Sentra Profit Engine & Deal Analysis Calculator
 * 
 * Implements strict land wholesaling transaction economics:
 * MAO = Verified Buyer Price - Target Assignment Fee - Closing Expenses - Due Diligence - Risk Reserve
 */

export interface DealEconomicsInput {
  askingPrice: number;
  estimatedMarketValue: number;
  builderMaxPrice: number;
  targetAssignmentFee?: number; // default $10,000 or 15-20% of spread
  closingExpenses?: number; // default $1,500
  dueDiligenceExpenses?: number; // default $500
  riskReserve?: number; // default $2,000
  minimumAcceptableFee?: number; // default $5,000
  hasRoadAccess?: boolean;
  isBuildable?: boolean;
  isOwnerVerified?: boolean;
  hasBuyerDemand?: boolean;
}

export interface DealEconomicsResult {
  askingPrice: number;
  estimatedMarketValue: number;
  builderMaxPrice: number;
  targetAssignmentFee: number;
  closingExpenses: number;
  dueDiligenceExpenses: number;
  riskReserve: number;
  maximumAllowableOffer: number; // MAO
  recommendedOfferPrice: number; // initial entry offer (e.g., 80% of MAO for negotiation room)
  estimatedAcquisitionPrice: number;
  proposedAssignmentFee: number;
  grossAssignmentRevenue: number;
  netTransactionProfit: number;
  askingPriceNet: number;
  requiresNegotiation: boolean;
  negotiationMargin: number;
  minimumAcceptableFee: number;
  dealOpportunityScore: number; // 0 - 100
  priorityTier: 'high' | 'medium' | 'low' | 'disqualified';
  isViable: boolean;
  rejectionReasons: string[];
  metrics: {
    roiPercentage: number;
    profitMarginOnBuilderPrice: number;
    spreadAmount: number;
    discountFromMarketValue: number;
  };
}

export function calculateDealEconomics(input: DealEconomicsInput): DealEconomicsResult {
  const {
    askingPrice,
    estimatedMarketValue,
    builderMaxPrice,
    targetAssignmentFee = 10000,
    closingExpenses = 1500,
    dueDiligenceExpenses = 500,
    riskReserve = 2000,
    minimumAcceptableFee = 5000,
    hasRoadAccess = true,
    isBuildable = true,
    isOwnerVerified = true,
    hasBuyerDemand = true,
  } = input;

  // Maximum Allowable Offer (MAO)
  // MAO = verified buyer price minus target assignment fee minus transaction expenses minus risk reserve
  const totalDeductions = Math.max(targetAssignmentFee, minimumAcceptableFee) + closingExpenses + dueDiligenceExpenses + riskReserve;
  const maximumAllowableOffer = Math.max(0, builderMaxPrice - totalDeductions);

  // Recommended initial entry offer: 85% of MAO to allow negotiation margin
  const recommendedOfferPrice = Math.round(maximumAllowableOffer * 0.85 / 500) * 500;

  // Expected negotiated acquisition price
  const estimatedAcquisitionPrice = Math.min(
    maximumAllowableOffer,
    Math.max(recommendedOfferPrice, Math.round(askingPrice * 0.8))
  );

  // Calculated assignment fee based on estimated acquisition price
  const grossAssignmentRevenue = Math.max(0, builderMaxPrice - estimatedAcquisitionPrice);
  const netTransactionProfit = builderMaxPrice - estimatedAcquisitionPrice - closingExpenses - dueDiligenceExpenses;
  const askingPriceNet = builderMaxPrice - askingPrice - closingExpenses - dueDiligenceExpenses - riskReserve;
  const negotiationMargin = Math.max(0, maximumAllowableOffer - estimatedAcquisitionPrice);

  const spreadAmount = builderMaxPrice - estimatedAcquisitionPrice;
  const discountFromMarketValue = estimatedMarketValue > 0
    ? Math.round(((estimatedMarketValue - estimatedAcquisitionPrice) / estimatedMarketValue) * 100)
    : 0;

  const profitMarginOnBuilderPrice = builderMaxPrice > 0
    ? Math.round((netTransactionProfit / builderMaxPrice) * 100)
    : 0;

  const roiPercentage = (closingExpenses + dueDiligenceExpenses) > 0
    ? Math.round((netTransactionProfit / (closingExpenses + dueDiligenceExpenses)) * 100)
    : 0;

  // Rejection rules and disqualifications
  const rejectionReasons: string[] = [];
  if (!hasBuyerDemand) {
    rejectionReasons.push('No verified builder demand exists in this county/zoning tier.');
  }
  if (!hasRoadAccess) {
    rejectionReasons.push('No legal road access confirmed (landlocked parcel).');
  }
  if (!isBuildable) {
    rejectionReasons.push('Development restrictions or severe wetland/flood hazard make proposed use infeasible.');
  }
  if (!isOwnerVerified) {
    rejectionReasons.push('Ownership title cannot be definitively established.');
  }
  if (targetAssignmentFee < minimumAcceptableFee && askingPriceNet < minimumAcceptableFee) {
    rejectionReasons.push('Target assignment fee and current asking-price profit are below minimum threshold; renegotiation required.');
  }
  if (netTransactionProfit - riskReserve < minimumAcceptableFee) {
    rejectionReasons.push(`Net profit ($${netTransactionProfit.toLocaleString()}) below minimum threshold ($${minimumAcceptableFee.toLocaleString()}).`);
  }
  if (askingPrice > builderMaxPrice * 1.1) {
    rejectionReasons.push('Seller asking price severely exceeds builder maximum acceptable price.');
  }

  // Calculate Deal Opportunity Score (0 - 100)
  let score = 50;

  // Margin component (up to +25)
  if (netTransactionProfit >= 15000) score += 25;
  else if (netTransactionProfit >= 10000) score += 20;
  else if (netTransactionProfit >= 7500) score += 15;
  else if (netTransactionProfit >= 5000) score += 10;
  else score -= 15;

  // Buyer demand component (up to +20)
  if (hasBuyerDemand) score += 20;
  else score -= 30;

  // Buildability & access (up to +15)
  if (hasRoadAccess && isBuildable) score += 15;
  else score -= 25;

  // Ownership verification (up to +10)
  if (isOwnerVerified) score += 10;
  else score -= 20;

  // Discount depth (up to +10)
  if (discountFromMarketValue >= 40) score += 10;
  else if (discountFromMarketValue >= 25) score += 5;

  const dealOpportunityScore = Math.max(0, Math.min(100, score));

  // Determine priority tier
  let priorityTier: 'high' | 'medium' | 'low' | 'disqualified' = 'low';
  if (rejectionReasons.length > 0) {
    priorityTier = 'disqualified';
  } else if (dealOpportunityScore >= 80 && netTransactionProfit >= 10000) {
    priorityTier = 'high';
  } else if (dealOpportunityScore >= 65 && netTransactionProfit >= 6000) {
    priorityTier = 'medium';
  }

  return {
    askingPrice,
    estimatedMarketValue,
    builderMaxPrice,
    targetAssignmentFee,
    closingExpenses,
    dueDiligenceExpenses,
    riskReserve,
    maximumAllowableOffer,
    recommendedOfferPrice,
    estimatedAcquisitionPrice,
    proposedAssignmentFee: grossAssignmentRevenue,
    grossAssignmentRevenue,
    netTransactionProfit,
    askingPriceNet,
    requiresNegotiation: askingPrice > maximumAllowableOffer,
    negotiationMargin,
    minimumAcceptableFee,
    dealOpportunityScore,
    priorityTier,
    isViable: rejectionReasons.length === 0,
    rejectionReasons,
    metrics: {
      roiPercentage,
      profitMarginOnBuilderPrice,
      spreadAmount,
      discountFromMarketValue,
    },
  };
}
