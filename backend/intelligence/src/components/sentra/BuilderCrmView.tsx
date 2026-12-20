import React from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  ShieldCheck,
  DollarSign,
  Phone,
  Mail,
  ChevronRight,
} from 'lucide-react';
import { BuyerRecord } from '../../lib/data/seedData';

interface BuilderCrmViewProps {
  buyers: BuyerRecord[];
}

export const BuilderCrmView: React.FC<BuilderCrmViewProps> = ({ buyers }) => {
  const buyerPipelines = [
    {
      id: 1,
      buyerName: 'Apex Landmark Builders LLC',
      contact: 'Tyler Vance, VP Acquisition',
      stage: 'Assignment Executed (In Closing)',
      dealName: 'Polk FL 1.25 AC (CR 540A)',
      purchaseBudget: 36000,
      assignmentFeeSpread: 11500,
      proofOfFunds: 'Verified Escrow Wire Deposit ($1,000)',
      closingDate: 'Dec 28, 2026',
      relationshipTier: 'Repeat Builder (2 Previous Closes)',
    },
    {
      id: 2,
      buyerName: 'Horizon Crest Residential Group',
      contact: 'Garrett McAllister, Partner',
      stage: 'Reviewing Contract Terms',
      dealName: 'Montgomery TX 2.8 AC (Honea Egypt)',
      purchaseBudget: 45000,
      assignmentFeeSpread: 14000,
      proofOfFunds: 'Bank Letter on File ($250,000 Credit Line)',
      closingDate: 'Jan 20, 2027',
      relationshipTier: 'Active Strategic Partner',
    },
    {
      id: 3,
      buyerName: 'Carolina Heritage Homes & Land',
      contact: 'Devon Richardson, Sourcing Lead',
      stage: 'Assignment Deposited with Attorney',
      dealName: 'Johnston NC 1.85 AC (Hwy 42)',
      purchaseBudget: 38000,
      assignmentFeeSpread: 12000,
      proofOfFunds: 'IOLTA Trust Deposit Confirmed ($1,500)',
      closingDate: 'Jan 05, 2027',
      relationshipTier: 'Verified Active Buyer',
    },
    {
      id: 4,
      buyerName: 'Desert Vista Land Partners',
      contact: 'Sloane Hendricks, Real Estate Lead',
      stage: 'Feasibility Review (Site Visit)',
      dealName: 'Pinal AZ 4.5 AC (McCartney Rd)',
      purchaseBudget: 48000,
      assignmentFeeSpread: 14000,
      proofOfFunds: 'Institutional Fund Allocation Letter',
      closingDate: 'Jan 30, 2027',
      relationshipTier: 'High-Volume Land Investor',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Briefcase className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Builder & Disposition Acquisition CRM
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Tracks repeat builder relationships, proof of funds verification, site visit requests, and assignment contract executions.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            {buyerPipelines.length} Active Disposition Files
          </span>
        </div>
      </div>

      {/* Dispositions Cards */}
      <div className="space-y-3">
        {buyerPipelines.map((item) => (
          <div
            key={item.id}
            className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all space-y-3"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="font-bold text-base text-white">{item.buyerName}</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    {item.stage.toUpperCase()}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    {item.relationshipTier}
                  </span>
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  Primary Contact: <strong className="text-slate-200">{item.contact}</strong> • Matched Deal: <strong className="text-white">{item.dealName}</strong>
                </div>
              </div>

              <div className="flex items-center gap-4 font-mono text-xs">
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Buyer Purchase Price</span>
                  <span className="font-bold text-cyan-300">${item.purchaseBudget.toLocaleString()}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Net Assignment Spread</span>
                  <span className="font-bold text-emerald-400 text-sm">+${item.assignmentFeeSpread.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs font-mono text-slate-300">
              <div>
                Proof of Funds: <span className="text-emerald-400 font-semibold">{item.proofOfFunds}</span>
              </div>
              <div className="text-slate-400">
                Target Closing: <strong className="text-white">{item.closingDate}</strong>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-800/80">
              <button
                onClick={() => alert(`Opening builder disposition file for ${item.buyerName}...`)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 border border-slate-700"
              >
                View Disposition File
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
