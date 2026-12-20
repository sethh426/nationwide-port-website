import React, { useState } from 'react';
import {
  BrainCircuit,
  Sparkles,
  CheckCircle2,
  XCircle,
  TrendingUp,
  AlertTriangle,
  Lightbulb,
  Building2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { generateWeeklyIntelligenceReport, WeeklyIntelligenceReport } from '../../lib/automation/learningIntelligence';

export const AiLearningCenterView: React.FC = () => {
  const [report, setReport] = useState<WeeklyIntelligenceReport>(generateWeeklyIntelligenceReport());
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refreshReport = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setReport(generateWeeklyIntelligenceReport());
      setIsRefreshing(false);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BrainCircuit className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Self-Learning Intelligence & Weekly Operational Synthesis
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Continuously learns from completed closings, rejected offers, and due diligence friction. Never silently modifies business rules; generates explainable executive guidance.
          </p>
        </div>

        <button
          onClick={refreshReport}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isRefreshing ? 'animate-spin' : ''}`} />
          Run Strategy Synthesis
        </button>
      </div>

      {/* Model Performance Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-slate-400 block text-[11px] font-mono">Matching Precision</span>
          <span className="text-2xl font-bold text-white font-mono">{report.modelPerformance.matchingEnginePrecision}%</span>
          <span className="text-[10px] text-emerald-400 block">Tested on historical closes</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-slate-400 block text-[11px] font-mono">Offer Acceptance Rate</span>
          <span className="text-2xl font-bold text-cyan-300 font-mono">{report.modelPerformance.offerAcceptanceRate}%</span>
          <span className="text-[10px] text-slate-400 block">Across 21 formal offers</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-slate-400 block text-[11px] font-mono">Contract Close Conversion</span>
          <span className="text-2xl font-bold text-emerald-300 font-mono">{report.modelPerformance.closingConversionRate}%</span>
          <span className="text-[10px] text-emerald-400 block">Signed to escrow funded</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-slate-400 block text-[11px] font-mono">Average Realized Fee</span>
          <span className="text-2xl font-bold text-purple-300 font-mono">${report.modelPerformance.averageNegotiatedSpread.toLocaleString()}</span>
          <span className="text-[10px] text-slate-400 block">Per completed transaction</span>
        </div>
      </div>

      {/* 7 Core Executive Report Dimensions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section 1: What is Working */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-emerald-500/30 space-y-3">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
            <CheckCircle2 className="w-4 h-4" />
            <span>1. What Is Working</span>
          </div>
          <ul className="space-y-2 text-xs text-slate-300">
            {report.keyFindings.whatIsWorking.map((item, i) => (
              <li key={i} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Section 2: What is Failing / Friction */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-rose-500/30 space-y-3">
          <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
            <XCircle className="w-4 h-4" />
            <span>2. What Is Failing / Needs Adaptation</span>
          </div>
          <ul className="space-y-2 text-xs text-slate-300">
            {report.keyFindings.whatIsFailing.map((item, i) => (
              <li key={i} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Section 3: Highest Demand Markets */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-cyan-500/30 space-y-3">
          <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
            <MapPin className="w-4 h-4" />
            <span>3. Where Highest Buyer Demand Exists</span>
          </div>
          <ul className="space-y-2 text-xs text-slate-300">
            {report.keyFindings.highestDemandMarkets.map((item, i) => (
              <li key={i} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Section 4: Buyers Deserving Attention */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-purple-500/30 space-y-3">
          <div className="flex items-center gap-2 text-purple-400 font-bold text-sm">
            <Building2 className="w-4 h-4" />
            <span>4. Buyers Deserving Immediate Focus</span>
          </div>
          <ul className="space-y-2 text-xs text-slate-300">
            {report.keyFindings.buyersDeservingAttention.map((item, i) => (
              <li key={i} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Section 5 & 6: Opportunities & Bottlenecks */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-amber-500/30 space-y-3">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
            <AlertTriangle className="w-4 h-4" />
            <span>5 & 6. Immediate Actions & Closing Bottlenecks</span>
          </div>
          <div className="space-y-2 text-xs text-slate-300">
            <div className="text-white font-semibold">Immediate Priority Deals:</div>
            {report.keyFindings.propertiesDeservingImmediateAction.map((item, i) => (
              <div key={i} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80">
                {item}
              </div>
            ))}
            <div className="text-white font-semibold pt-1">Identified Closing Bottlenecks:</div>
            {report.keyFindings.closingBottlenecks.map((item, i) => (
              <div key={i} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 text-amber-200">
                {item}
              </div>
            ))}
          </div>
        </div>

        {/* Section 7: Revenue Optimization Actions */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-emerald-500/40 space-y-3">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
            <Lightbulb className="w-4 h-4" />
            <span>7. Prescribed Actions to Increase Revenue</span>
          </div>
          <ul className="space-y-2 text-xs text-slate-300">
            {report.keyFindings.revenueOptimizationActions.map((item, i) => (
              <li key={i} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 text-emerald-200 font-medium leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
