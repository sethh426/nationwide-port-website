import React, { useState } from 'react';
import {
  ShieldCheck,
  Scale,
  AlertTriangle,
  CheckCircle2,
  FileText,
  UserCheck,
  Lock,
} from 'lucide-react';
import { STATE_COMPLIANCE_DATABASE, StateComplianceRule } from '../../lib/automation/complianceMatrix';

export const ComplianceSettingsView: React.FC = () => {
  const [selectedState, setSelectedState] = useState<string>('FL');
  const activeRule = STATE_COMPLIANCE_DATABASE[selectedState] || STATE_COMPLIANCE_DATABASE['FL'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              State Wholesaling Compliance & Governance Matrix
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Jurisdictional legal rules governing assignable purchase agreements, mandatory equitable interest disclosures, advertising restrictions, and double-closing requirements.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            8 States Configured & Monitored
          </span>
        </div>
      </div>

      {/* State Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {Object.keys(STATE_COMPLIANCE_DATABASE).map((stCode) => {
          const rule = STATE_COMPLIANCE_DATABASE[stCode];
          const isSelected = selectedState === stCode;
          return (
            <button
              key={stCode}
              onClick={() => setSelectedState(stCode)}
              className={`px-3.5 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${
                isSelected
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {rule.state} ({rule.stateCode})
            </button>
          );
        })}
      </div>

      {/* Selected State Legal Detail Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider block">
              LEGAL DOSSIER
            </span>
            <h2 className="text-xl font-bold text-white">
              {activeRule.state} ({activeRule.stateCode}) Wholesaling Statutes
            </h2>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-mono font-bold ${
              activeRule.regulatoryRiskScore.includes('Low')
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : activeRule.regulatoryRiskScore.includes('Moderate')
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
            }`}
          >
            Regulatory Risk: {activeRule.regulatoryRiskScore}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-slate-400 block text-[11px]">Contract Assignment Legality</span>
            <span className="text-sm font-bold text-emerald-400">
              {activeRule.wholesalingPermitted ? 'Permitted under Common Law Contract Rights' : 'Restricted'}
            </span>
            <p className="text-[11px] text-slate-400 font-sans">
              Buyer holds assignable equitable interest and conveys contract rights, not deed.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-slate-400 block text-[11px]">Real Estate Licensing Trigger</span>
            <span className="text-sm font-bold text-cyan-300">
              {activeRule.licensingRequired ? 'License Mandatory or Double Close' : 'Not Required for Principal Assignor'}
            </span>
            <p className="text-[11px] text-slate-400 font-sans">
              Acting as contractual principal exempts operator from broker licensing statutes.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-slate-400 block text-[11px]">Mandatory Disclosure Statute</span>
            <span className="text-sm font-bold text-amber-300">
              {activeRule.mandatoryAssignmentDisclosure ? 'Mandatory Written Addendum Required' : 'Standard'}
            </span>
            <p className="text-[11px] text-slate-400 font-sans">
              {activeRule.requiredDisclosures}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <span className="text-slate-400 block text-[11px]">Advertising & Marketing Rules</span>
            <span className="text-sm font-bold text-slate-200">
              Strict Equitable Interest Advertising Only
            </span>
            <p className="text-[11px] text-slate-400 font-sans">
              {activeRule.advertisingRule}
            </p>
          </div>
        </div>

        {/* Earnest Money & Double Closing Notes */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-xs space-y-2">
          <div className="font-semibold text-white">Earnest Money & Escrow Trust Accounting:</div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            {activeRule.earnestMoneyGuidelines}
          </p>
          {activeRule.doubleClosingRecommended && (
            <div className="p-2 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px]">
              <strong>Double Closing Protocol Recommended:</strong> In {activeRule.state}, closing A-to-B with transactional funding followed by B-to-C conveyance is advised to avoid state licensing disputes.
            </div>
          )}
        </div>
      </div>

      {/* Operator Roles & Governance */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
          <Lock className="w-4 h-4 text-emerald-400" />
          Operator Role-Based Access Controls
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
          <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-1">
            <div className="text-emerald-400 font-bold">1. Operator (Full Admin)</div>
            <p className="text-slate-400 text-[11px] font-sans">
              Approves contracts, authorizes title disbursements, sets risk reserves, submits binding offers.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div className="text-cyan-300 font-bold">2. Acquisitions Lead</div>
            <p className="text-slate-400 text-[11px] font-sans">
              Researches parcels, reviews owner contacts, drafts seller inquiries, calculates initial spreads.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div className="text-purple-300 font-bold">3. Dispositions Lead</div>
            <p className="text-slate-400 text-[11px] font-sans">
              Manages builder relationships, registers criteria, pitches matched opportunities, coordinates earnest deposits.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
