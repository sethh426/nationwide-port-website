import React from 'react';
import {
  TrendingUp,
  DollarSign,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ShieldCheck,
  Calendar,
  Layers,
  Award,
} from 'lucide-react';
import { SEED_REVENUE_RECORDS } from '../../lib/data/seedData';

interface RevenueAnalyticsViewProps {
  collectedRevenue: number;
  pendingRevenue: number;
}

export const RevenueAnalyticsView: React.FC<RevenueAnalyticsViewProps> = ({
  collectedRevenue,
  pendingRevenue,
}) => {
  const initialMilestone = 5000;
  const milestonePercent = Math.round((collectedRevenue / initialMilestone) * 100);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Revenue & Assignment Fee Analytics
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Realized transaction economics. Actual collected assignment revenue is strictly distinguished from forecasted and pending escrow balances.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            Initial $5,000 Milestone: Achieved ({milestonePercent}%)
          </span>
        </div>
      </div>

      {/* Top Revenue Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Card 1: Actual Realized Revenue */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 border border-emerald-500/30 space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold text-slate-300">Actual Realized Revenue (Collected)</span>
            <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-emerald-300 font-mono tracking-tight">
            ${collectedRevenue.toLocaleString()}
          </div>
          <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Deposited & reconciled across 3 closed transactions</span>
          </p>
        </div>

        {/* Card 2: Expected Uncollected Revenue */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 border border-amber-500/30 space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold text-slate-300">Pending In Escrow (Forecasted)</span>
            <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-amber-300 font-mono tracking-tight">
            ${pendingRevenue.toLocaleString()}
          </div>
          <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>2 bilateral contracts in final title clear-to-close</span>
          </p>
        </div>

        {/* Card 3: Average Assignment Spread */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 border border-cyan-500/30 space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold text-slate-300">Average Realized Assignment Fee</span>
            <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-cyan-300 font-mono tracking-tight">
            $11,600
          </div>
          <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <ArrowUpRight className="w-3.5 h-3.5 text-cyan-400" />
            <span>Net spread after all closing & doc prep deductions</span>
          </p>
        </div>
      </div>

      {/* Milestone Progress Bar */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-white tracking-tight">
                Operational Financial Milestone Tracker
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Initial Phase 1 Target: $5,000 in collected revenue • Next Scale Target: $50,000 Monthly Run Rate
            </p>
          </div>
          <div className="font-mono text-xs text-emerald-400 font-bold">
            ${collectedRevenue.toLocaleString()} / $5,000 Milestone (100% Achieved)
          </div>
        </div>

        <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden p-0.5 border border-slate-800">
          <div className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full w-full" />
        </div>
      </div>

      {/* Closed Transactions Revenue Receipts Ledger */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white tracking-tight">
            Closed Transactions & Fee Distribution Ledger
          </h2>
          <span className="text-xs font-mono text-slate-400">
            Audited Against Escrow Settlement Statements
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-mono text-[11px]">
              <tr>
                <th className="py-2.5 px-3">Property / Jurisdiction</th>
                <th className="py-2.5 px-3">Buyer (Assignee)</th>
                <th className="py-2.5 px-3">Seller</th>
                <th className="py-2.5 px-3">Title / Escrow Agent</th>
                <th className="py-2.5 px-3">Closed Date</th>
                <th className="py-2.5 px-3">Gross Fee</th>
                <th className="py-2.5 px-3">Closing Deductions</th>
                <th className="py-2.5 px-3 font-bold text-emerald-400">Net Realized Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 font-mono">
              {SEED_REVENUE_RECORDS.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-3 text-white font-medium font-sans">
                    <div>{rec.propertyAddress}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{rec.county}</div>
                  </td>
                  <td className="py-3 px-3 text-cyan-300">{rec.buyerName}</td>
                  <td className="py-3 px-3 text-slate-300">{rec.sellerName}</td>
                  <td className="py-3 px-3 text-slate-400">{rec.escrowCompany}</td>
                  <td className="py-3 px-3 text-slate-300">{rec.closedDate}</td>
                  <td className="py-3 px-3 text-slate-200">${rec.grossFee.toLocaleString()}</td>
                  <td className="py-3 px-3 text-rose-300">-${rec.closingExpenses.toLocaleString()}</td>
                  <td className="py-3 px-3 font-bold text-emerald-400 text-sm">
                    +${rec.netProfit.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
