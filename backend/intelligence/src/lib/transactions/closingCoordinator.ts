/**
 * Sentra Title & Closing Coordinator
 * 
 * Manages title commitments, escrow milestones, settlement statement reconciliation,
 * and confirms that no transaction is booked as closed revenue until funds are distributed.
 */

export interface ClosingMilestone {
  stage: 'escrow_opened' | 'title_commitment_ordered' | 'lien_search_received' | 'clear_to_close' | 'closing_statement_approved' | 'funded_and_recorded';
  isComplete: boolean;
  completedDate?: string;
  notes: string;
}

export interface SettlementReconciliation {
  grossContractPrice: number; // Buyer total purchase
  sellerUnderlyingPrice: number; // Seller net/payout
  grossAssignmentFee: number; // Spread
  closingExpenses: number; // Title insurance, doc prep, escrow fee
  recordingAndTransferTaxes: number;
  dueDiligenceReimbursements: number;
  netRealizedRevenue: number;
  isBalanced: boolean;
}

export function reconcileSettlementStatement(
  buyerTotalPurchase: number,
  sellerUnderlyingPrice: number,
  closingExpenses: number = 1200,
  transferTaxes: number = 300,
  dueDiligenceCosts: number = 500
): SettlementReconciliation {
  const grossAssignmentFee = Math.max(0, buyerTotalPurchase - sellerUnderlyingPrice);
  const totalDeductions = closingExpenses + transferTaxes + dueDiligenceCosts;
  const netRealizedRevenue = Math.max(0, grossAssignmentFee - totalDeductions);

  const isBalanced = (sellerUnderlyingPrice + grossAssignmentFee) === buyerTotalPurchase;

  return {
    grossContractPrice: buyerTotalPurchase,
    sellerUnderlyingPrice,
    grossAssignmentFee,
    closingExpenses,
    recordingAndTransferTaxes: transferTaxes,
    dueDiligenceReimbursements: dueDiligenceCosts,
    netRealizedRevenue,
    isBalanced,
  };
}
