import React, { useState } from 'react';
import {
  Calculator,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  RotateCcw,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { calculateDealEconomics, DealEconomicsResult } from '../../lib/intelligence/calculator';
import { PropertyRecord } from '../../lib/data/seedData';

interface OpportunityCalculatorViewProps {
  initialProperty?: PropertyRecord;
  onPushToPipeline?: (calc: DealEconomicsResult) => void;
}

export const OpportunityCalculatorView: React.FC<OpportunityCalculatorViewProps> = ({
  initialProperty,
  onPushToPipeline,
}) => {
  const [askingPrice, setAskingPrice] = useState<number>(initialProperty ? initialProperty.askingPrice : 28500);
  const [estimatedMarketValue, setEstimatedMarketValue] = useState<number>(initialProperty ? initialProperty.estimatedMarketValue : 42000);
  const [builderMaxPrice, setBuilderMaxPrice] = useState<number>(initialProperty ? Math.round(initialProperty.estimatedMarketValue * 0.88) : 36000);
  const [targetAssignmentFee, setTargetAssignmentFee] = useState<number>(10000);
  const [closingExpenses, setClosingExpenses] = useState<number>(1500);
  const [dueDiligenceExpenses, setDueDiligenceExpenses] = useState<number>(500);
  const [riskReserve, setRiskReserve] = useState<number>(2000);
  const [minimumAcceptableFee, setMinimumAcceptableFee] = useState<number>(5000);

  const [hasRoadAccess, setHasRoadAccess] = useState<boolean>(true);
  const [isBuildable, setIsBuildable] = useState<boolean>(true);
  const [isOwnerVerified, setIsOwnerVerified] = useState<boolean>(true);
  const [hasBuyerDemand, setHasBuyerDemand] = useState<boolean>(true);

  const result = calculateDealEconomics({
    askingPrice,
    estimatedMarketValue,
    builderMaxPrice,
    targetAssignmentFee,
    closingExpenses,
    dueDiligenceExpenses,
    riskReserve,
    minimumAcceptableFee,
    hasRoadAccess,
    isBuildable,
    isOwnerVerified,
    hasBuyerDemand,
  });

  const resetToDefault = () => {
    setAskingPrice(28500);
    setEstimatedMarketValue(42000);
    setBuilderMaxPrice(36000);
    setTargetAssignmentFee(10000);
    setClosingExpenses(1500);
    setDueDiligenceExpenses(500);
    setRiskReserve(2000);
    setMinimumAcceptableFee(5000);
    setHasRoadAccess(true);
    setIsBuildable(true);
    setIsOwnerVerified(true);
    setHasBuyerDemand(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Calculator className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Opportunity Profit & Acquisition Calculator
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Calculates Maximum Allowable Offer (MAO), recommended seller entry offers, net wholesale spreads, and risk reserves based on verified builder pricing.
          </p>
        </div>

        <button
          onClick={resetToDefault}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Parameters
        </button>
      </div>

      {/* Main Grid: Left Inputs / Right Real-Time Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Input Controls (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white tracking-tight">
              Transaction Economics & Cost Assumptions
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Input 1: Builder Max Acceptable Price */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Builder Maximum Purchase Price ($)
              </label>
              <input
                type="number"
                value={builderMaxPrice}
                onChange={(e) => setBuilderMaxPrice(Number(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Verified price ceiling from builder acquisition criteria.
              </span>
            </div>

            {/* Input 2: Target Assignment Fee */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Target Gross Assignment Fee ($)
              </label>
              <input
                type="number"
                value={targetAssignmentFee}
                onChange={(e) => setTargetAssignmentFee(Number(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-mono text-emerald-300 focus:outline-none focus:border-emerald-500"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Targeted gross wholesale spread (Standard $10,000).
              </span>
            </div>

            {/* Input 3: Seller Asking Price */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Seller Current Asking Price ($)
              </label>
              <input
                type="number"
                value={askingPrice}
                onChange={(e) => setAskingPrice(Number(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-mono text-slate-200 focus:outline-none focus:border-slate-500"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Initial listing or owner verbal expectations.
              </span>
            </div>

            {/* Input 4: Estimated Market Value */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Estimated Market Value ($)
              </label>
              <input
                type="number"
                value={estimatedMarketValue}
                onChange={(e) => setEstimatedMarketValue(Number(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-mono text-slate-200 focus:outline-none focus:border-slate-500"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Derived from verified vacant land comps within 3 miles.
              </span>
            </div>

            {/* Input 5: Closing Expenses */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Estimated Closing / Title Expenses ($)
              </label>
              <input
                type="number"
                value={closingExpenses}
                onChange={(e) => setClosingExpenses(Number(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-mono text-slate-200 focus:outline-none focus:border-slate-500"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Title insurance, doc prep, closing settlement fees.
              </span>
            </div>

            {/* Input 6: Due Diligence & Risk Reserve */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Risk Reserve & Due Diligence ($)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={dueDiligenceExpenses}
                  onChange={(e) => setDueDiligenceExpenses(Number(e.target.value) || 0)}
                  className="w-1/2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-200"
                  placeholder="Due Diligence"
                  title="Due Diligence"
                />
                <input
                  type="number"
                  value={riskReserve}
                  onChange={(e) => setRiskReserve(Number(e.target.value) || 0)}
                  className="w-1/2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-200"
                  placeholder="Risk Reserve"
                  title="Risk Reserve"
                />
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Soil test/perc + unexpected title cure reserve.
              </span>
            </div>
          </div>

          {/* Feasibility & Demand Guardrails Toggles */}
          <div className="border-t border-slate-800 pt-4 space-y-2">
            <span className="text-xs font-semibold text-white block">
              Feasibility & Risk Guardrails
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-950/60 border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasRoadAccess}
                  onChange={(e) => setHasRoadAccess(e.target.checked)}
                  className="rounded border-slate-700 text-emerald-500"
                />
                <span className="text-slate-300">Legal Road Access</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-950/60 border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isBuildable}
                  onChange={(e) => setIsBuildable(e.target.checked)}
                  className="rounded border-slate-700 text-emerald-500"
                />
                <span className="text-slate-300">Buildable & Cleared</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-950/60 border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isOwnerVerified}
                  onChange={(e) => setIsOwnerVerified(e.target.checked)}
                  className="rounded border-slate-700 text-emerald-500"
                />
                <span className="text-slate-300">Verified Owner</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-slate-950/60 border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasBuyerDemand}
                  onChange={(e) => setHasBuyerDemand(e.target.checked)}
                  className="rounded border-slate-700 text-emerald-500"
                />
                <span className="text-slate-300">Active Demand</span>
              </label>
            </div>
          </div>
        </div>

        {/* Right: Calculated Metrics & Execution Strategy (5 cols) */}
        <div className="lg:col-span-5 bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-white tracking-tight">
                Calculated Deal Economics
              </h2>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase ${
                result.priorityTier === 'high'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : result.priorityTier === 'medium'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
              }`}
            >
              {result.priorityTier} Opportunity
            </span>
          </div>

          {/* Primary Metric: MAO */}
          <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Maximum Allowable Offer (MAO)
            </span>
            <div className="text-3xl font-black text-emerald-400 font-mono tracking-tight">
              ${result.maximumAllowableOffer.toLocaleString()}
            </div>
            <p className="text-[11px] text-slate-400">
              Builder Price (${builderMaxPrice.toLocaleString()}) minus Target Fee ($
              {targetAssignmentFee.toLocaleString()}) minus Closing/Risk ($
              {(closingExpenses + dueDiligenceExpenses + riskReserve).toLocaleString()}).
            </p>
          </div>

          {/* Secondary Financial Metrics */}
          <div className="grid grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Recommended Entry Offer</span>
              <span className="text-base font-bold text-white">
                ${result.recommendedOfferPrice.toLocaleString()}
              </span>
              <span className="text-[10px] text-emerald-400 block">85% of MAO for room</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Estimated Net Profit</span>
              <span className="text-base font-bold text-emerald-300">
                ${result.netTransactionProfit.toLocaleString()}
              </span>
              <span className="text-[10px] text-slate-400 block">After all expenses</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Negotiation Margin</span>
              <span className="text-base font-bold text-cyan-300">
                ${result.negotiationMargin.toLocaleString()}
              </span>
              <span className="text-[10px] text-slate-400 block">Spread to MAO ceiling</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Deal Opportunity Score</span>
              <span className="text-base font-bold text-purple-300">
                {result.dealOpportunityScore} / 100
              </span>
              <span className="text-[10px] text-slate-400 block">Algorithmic rating</span>
            </div>
          </div>

          {/* Viability Warnings or Success confirmation */}
          {result.isViable ? (
            <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>
                Viable deal economics: Net profit exceeds minimum $5,000 threshold with confirmed builder exit.
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300 space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>Transaction Disqualified:</span>
              </div>
              <ul className="list-disc pl-5 text-[11px] space-y-0.5">
                {result.rejectionReasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Action to create offer or push to pipeline */}
          <button
            disabled={!result.isViable}
            onClick={() => {
              if (onPushToPipeline) {
                onPushToPipeline(result);
              }
              alert(`Offer strategy generated: Initial offer of $${result.recommendedOfferPrice.toLocaleString()} prepared with a MAO ceiling of $${result.maximumAllowableOffer.toLocaleString()}.`);
            }}
            className={`w-full py-2.5 px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all ${
              result.isViable
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Generate Offer Draft (${result.recommendedOfferPrice.toLocaleString()})
          </button>
        </div>
      </div>
    </div>
  );
};
