import React, { useState } from 'react';
import {
  Kanban,
  DollarSign,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Landmark,
  ArrowRight,
  ShieldAlert,
  ChevronRight,
} from 'lucide-react';
import { DealPipelineRecord } from '../../lib/data/seedData';

interface DealPipelineViewProps {
  deals: DealPipelineRecord[];
  onSelectDeal?: (deal: DealPipelineRecord) => void;
}

export const PIPELINE_STAGES = [
  'Discovered',
  'Ownership Verification',
  'Buyer Demand Verification',
  'Qualified Opportunity',
  'Seller Contacted',
  'Seller Interested',
  'Offer Submitted',
  'Negotiation',
  'Purchase Agreement Signed',
  'Due Diligence',
  'Buyer Secured',
  'Assignment Agreement Signed',
  'Title & Closing',
  'Closed Successfully',
  'Failed or Terminated',
] as const;

export const DealPipelineView: React.FC<DealPipelineViewProps> = ({
  deals,
  onSelectDeal,
}) => {
  const [dealList, setDealList] = useState<DealPipelineRecord[]>(deals);
  const [selectedDeal, setSelectedDeal] = useState<DealPipelineRecord | null>(deals[0] || null);

  const advanceDealStage = (dealId: number) => {
    setDealList((prev) =>
      prev.map((deal) => {
        if (deal.id === dealId) {
          const currentIndex = PIPELINE_STAGES.indexOf(deal.stage as any);
          if (currentIndex < PIPELINE_STAGES.length - 2) {
            const nextStage = PIPELINE_STAGES[currentIndex + 1];
            // Guard: Cannot mark closed without closing confirmation check
            if (nextStage === 'Closed Successfully') {
              const confirmClosing = window.confirm(
                'CLOSING AUDIT REQUIRED:\nHas the Title Company confirmed final deed recording and wire disbursement of the assignment fee to Sentra operating account?'
              );
              if (!confirmClosing) return deal;
            }
            return {
              ...deal,
              stage: nextStage,
              stageNumber: currentIndex + 2,
            };
          }
        }
        return deal;
      })
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Kanban className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              15-Stage Deal Management & Transaction Workspace
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Tracks every deal across the full transaction lifecycle from discovery through bilateral contract, due diligence, assignment execution, and title escrow funding.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            {dealList.filter((d) => d.stage === 'Closed Successfully').length} Closed
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20">
            {dealList.filter((d) => d.stage !== 'Closed Successfully' && d.stage !== 'Failed or Terminated').length} Underway
          </span>
        </div>
      </div>

      {/* Main Grid: Active Deals Table & Stage Stepper */}
      <div className="space-y-4">
        {dealList.map((deal) => {
          const currentStageIndex = PIPELINE_STAGES.indexOf(deal.stage as any);
          const isClosed = deal.stage === 'Closed Successfully';

          return (
            <div
              key={deal.id}
              className={`p-5 rounded-2xl border transition-all ${
                isClosed
                  ? 'bg-slate-950/80 border-slate-800 opacity-90'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-700 shadow-md'
              }`}
            >
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h3 className="font-bold text-base text-white">{deal.dealName}</h3>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        isClosed
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      Stage {deal.stageNumber}/15: {deal.stage.toUpperCase()}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                      APN: {deal.apn} ({deal.acreage} AC)
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Seller: <span className="text-slate-200">{deal.ownerName}</span> • Buyer Partner: <span className="text-emerald-300">{deal.buyerName}</span>
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0 font-mono text-xs">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Purchase Price</span>
                    <span className="font-bold text-slate-200">${deal.agreedPurchasePrice.toLocaleString()}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Buyer Exit Price</span>
                    <span className="font-bold text-cyan-300">${deal.buyerMaxPrice.toLocaleString()}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Gross Spread</span>
                    <span className="font-bold text-emerald-400 text-sm">+${deal.assignmentFee.toLocaleString()}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Net Realized</span>
                    <span className="font-bold text-emerald-300 text-sm">${deal.estimatedNetProfit.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* 15-Stage Stepper Visualization */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-[10px] font-mono text-slate-400">
                  <span>Progress Lifecycle ({deal.stageNumber} of 15 Stages)</span>
                  <span className="text-emerald-400 font-semibold">{deal.stage}</span>
                </div>
                <div className="grid grid-cols-15 gap-1 h-2 bg-slate-950 rounded-full p-0.5 overflow-hidden border border-slate-800">
                  {PIPELINE_STAGES.slice(0, 14).map((stageName, idx) => {
                    const isPassed = idx < deal.stageNumber;
                    const isCurrent = idx === deal.stageNumber - 1;
                    return (
                      <div
                        key={stageName}
                        title={`Stage ${idx + 1}: ${stageName}`}
                        className={`h-full rounded-sm transition-all ${
                          isCurrent
                            ? 'bg-amber-400 animate-pulse'
                            : isPassed
                            ? 'bg-emerald-500'
                            : 'bg-slate-800'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Transaction Milestones & Deadlines */}
              <div className="mt-4 pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-4 text-slate-400 font-mono text-[11px]">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    Inspection Closes: <strong className="text-white">{deal.inspectionDeadline}</strong>
                  </span>
                  <span className="flex items-center gap-1">
                    <Landmark className="w-3.5 h-3.5 text-cyan-400" />
                    Target Closing: <strong className="text-white">{deal.closingDeadline}</strong>
                  </span>
                  <span className="hidden md:inline text-slate-500">
                    Escrow: {deal.escrowNumber}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {!isClosed && (
                    <button
                      onClick={() => advanceDealStage(deal.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
                    >
                      Advance to Next Stage
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
