import React from 'react';
import {
  DollarSign,
  TrendingUp,
  ShieldAlert,
  Users,
  Building2,
  CheckCircle2,
  Clock,
  ArrowRight,
  AlertCircle,
  FileCheck,
  Zap,
  MapPin,
  Target,
  Sparkles,
  Kanban,
  Calculator,
} from 'lucide-react';
import { PropertyRecord, BuyerRecord, DealPipelineRecord } from '../../lib/data/seedData';

interface ExecutiveDashboardProps {
  properties: PropertyRecord[];
  buyers: BuyerRecord[];
  deals: DealPipelineRecord[];
  collectedRevenue: number;
  pendingRevenue: number;
  onNavigate: (view: string) => void;
  onOpenCalculatorWithProperty?: (property: PropertyRecord) => void;
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  properties,
  buyers,
  deals,
  collectedRevenue,
  pendingRevenue,
  onNavigate,
  onOpenCalculatorWithProperty,
}) => {
  const activeDeals = deals.filter((d) => d.stage !== 'Closed Successfully' && d.stage !== 'Failed or Terminated');
  const closedDeals = deals.filter((d) => d.stage === 'Closed Successfully');
  const averageFee = closedDeals.length > 0
    ? Math.round(closedDeals.reduce((sum, d) => sum + d.assignmentFee, 0) / closedDeals.length)
    : 11600;

  return (
    <div className="space-y-6">
      {/* Executive Alert & Mission Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900/90 to-emerald-950/40 border border-emerald-500/30 rounded-2xl p-5 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2 py-0.5 text-[11px] font-mono font-bold tracking-wider rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                ACTIVE OPERATIONAL REVENUE DESK
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Buyer-First Contract Assignment Protocol
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Executive Acquisition & Wholesale Command
            </h1>
            <p className="text-sm text-slate-300 max-w-3xl mt-1">
              Sentra matches verified vacant acreage to active regional builders, secures assignable purchase contracts, and coordinates title closings to realize assignment fees.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => onNavigate('pipeline')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-all"
            >
              <Kanban className="w-4 h-4 text-emerald-400" />
              View Deal Pipeline
            </button>
            <button
              onClick={() => onNavigate('outreach')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-all shadow-lg shadow-emerald-950"
            >
              <Zap className="w-4 h-4" />
              Outreach Approvals (4)
            </button>
          </div>
        </div>
      </div>

      {/* Primary Financial & Operational KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Actual Collected Assignment Revenue */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 relative">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-2">
            <span>Collected Assignment Revenue</span>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-300 font-mono tracking-tight">
            ${collectedRevenue.toLocaleString()}
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-400">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Net escrow funds deposited (3 closed deals)</span>
          </div>
        </div>

        {/* Card 2: Expected Pending Revenue */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 relative">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-2">
            <span>In Escrow / Pending Closing</span>
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-300 font-mono tracking-tight">
            ${pendingRevenue.toLocaleString()}
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-400">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>2 deals under contract in title examination</span>
          </div>
        </div>

        {/* Card 3: Average Assignment Spread */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 relative">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-2">
            <span>Average Assignment Fee</span>
            <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-cyan-300 font-mono tracking-tight">
            ${averageFee.toLocaleString()}
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-400">
            <Target className="w-3.5 h-3.5 text-cyan-400" />
            <span>Exceeds $10,000 target spread baseline</span>
          </div>
        </div>

        {/* Card 4: Qualified Network & Pipeline Velocity */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 relative">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-2">
            <span>Verified Active Builders</span>
            <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-purple-300 font-mono tracking-tight">
            {buyers.length} Active Buyers
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-400">
            <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />
            <span>100% with documented acquisition criteria</span>
          </div>
        </div>
      </div>

      {/* Two-Column Core Operations Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Highest-Priority Next Actions */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" />
              <h2 className="text-base font-bold text-white tracking-tight">
                Highest-Priority Operational Actions
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-400">
              Operator Approval Required
            </span>
          </div>

          <div className="space-y-3">
            {/* Action Item 1 */}
            <div className="p-4 rounded-xl bg-slate-950/70 border border-emerald-500/30 hover:border-emerald-500/60 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    TITLE & CLOSING READY
                  </span>
                  <span className="text-xs font-semibold text-white">
                    Polk County FL (1.25 AC) — Final Closing Statement Review
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  First American Title issued settlement statement for Escrow #FATCO-FL-2026-89412. $11,500 assignment fee disbursement scheduled for Dec 28.
                </p>
              </div>
              <button
                onClick={() => onNavigate('closing')}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
              >
                Review Settlement
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Action Item 2 */}
            <div className="p-4 rounded-xl bg-slate-950/70 border border-amber-500/30 hover:border-amber-500/60 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    SELLER COUNTEROFFER
                  </span>
                  <span className="text-xs font-semibold text-white">
                    Montgomery County TX (2.8 AC) — Counter received at $32,000
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Crestwood Capital Holdings counteroffered $32,000. Verified builder ceiling is $45,000. MAO is $38,000. Potential net wholesale profit: $11,000.
                </p>
              </div>
              <button
                onClick={() => onNavigate('pipeline')}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
              >
                Accept & Draft Contract
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Action Item 3 */}
            <div className="p-4 rounded-xl bg-slate-950/70 border border-cyan-500/30 hover:border-cyan-500/60 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    BUILDER MATCH READY
                  </span>
                  <span className="text-xs font-semibold text-white">
                    Pinal County AZ (4.5 AC) — Match with Desert Vista Land Partners
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  92/100 weighted compatibility score. Pre-screened cash offer at $34,000 provides an expected $14,000 assignment fee spread.
                </p>
              </div>
              <button
                onClick={() => onNavigate('matching')}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
              >
                Review Match Details
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Conversion Funnel & Compliance Shield */}
        <div className="space-y-4">
          {/* Conversion Funnel Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white tracking-tight">
                Conversion Velocity
              </h3>
              <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                85.7% Close Rate
              </span>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between items-center text-slate-300">
                <span>1. Discovered Parcels</span>
                <span className="font-bold text-white">114 Today</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-slate-600 w-full" />
              </div>

              <div className="flex justify-between items-center text-slate-300 pt-1">
                <span>2. Qualified Opportunities</span>
                <span className="font-bold text-cyan-400">22 Active</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-cyan-500 w-[65%]" />
              </div>

              <div className="flex justify-between items-center text-slate-300 pt-1">
                <span>3. Contracts Bilateral</span>
                <span className="font-bold text-amber-400">5 Executed</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-amber-500 w-[35%]" />
              </div>

              <div className="flex justify-between items-center text-slate-300 pt-1">
                <span>4. Closed & Distributed</span>
                <span className="font-bold text-emerald-400">3 Closed</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 w-[24%]" />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <div className="text-slate-300 font-medium">Average Cycle Velocity:</div>
              <div>• Discovery to Contract: <span className="text-white font-mono">11 Days</span></div>
              <div>• Contract to Closing: <span className="text-white font-mono">13 Days</span></div>
              <div>• Total Cycle: <span className="text-emerald-400 font-mono font-bold">24 Days Average</span></div>
            </div>
          </div>

          {/* Legal Compliance Badge */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-xs space-y-2">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold">
              <FileCheck className="w-4 h-4" />
              <span>Legal & Compliance Shield Active</span>
            </div>
            <p className="text-slate-400 text-[11px]">
              All assignments governed by state-specific disclosure addenda. Contractual equitable interest strictly distinguished from legal fee-simple title.
            </p>
            <button
              onClick={() => onNavigate('compliance')}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium underline block pt-1"
            >
              View 8-State Wholesaling Matrix →
            </button>
          </div>
        </div>
      </div>

      {/* Active High-Yield Opportunities Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">
              Verified High-Spread Acquisition Opportunities
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Screened for road access, flood/wetland clearance, verified ownership, and active buyer demand.
            </p>
          </div>
          <button
            onClick={() => onNavigate('discovery')}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
          >
            Explore National Discovery ({properties.length} Total)
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-mono text-[11px]">
              <tr>
                <th className="py-2.5 px-3">Parcel / APN</th>
                <th className="py-2.5 px-3">Location & Zoning</th>
                <th className="py-2.5 px-3">Size</th>
                <th className="py-2.5 px-3">Asking / Market</th>
                <th className="py-2.5 px-3">Builder Max Price</th>
                <th className="py-2.5 px-3">Potential Spread</th>
                <th className="py-2.5 px-3">Confidence</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {properties.slice(0, 4).map((p) => {
                const spread = Math.max(0, p.estimatedMarketValue - p.askingPrice);
                return (
                  <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-mono font-medium text-white">
                      <div>{p.apn}</div>
                      <div className="text-[11px] text-slate-400">{p.address}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-200">
                        {p.county} County, {p.state}
                      </div>
                      <div className="text-[11px] text-slate-400">{p.zoningClassification}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300">
                      {p.acreage} AC
                    </td>
                    <td className="py-3 px-3 font-mono">
                      <div className="text-slate-200">${p.askingPrice.toLocaleString()}</div>
                      <div className="text-[10px] text-slate-400">
                        Est. Val: ${p.estimatedMarketValue.toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-cyan-300">
                      ${Math.round(p.estimatedMarketValue * 0.88).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-emerald-400">
                      +${spread.toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        {p.confidenceScore}% Verified
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => {
                          if (onOpenCalculatorWithProperty) {
                            onOpenCalculatorWithProperty(p);
                          } else {
                            onNavigate('calculator');
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition-colors border border-slate-700 inline-flex items-center gap-1"
                      >
                        <Calculator className="w-3 h-3 text-emerald-400" />
                        Analyze
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
