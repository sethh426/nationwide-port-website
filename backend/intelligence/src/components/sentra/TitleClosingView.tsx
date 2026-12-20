import React, { useState } from 'react';
import {
  Landmark,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileCheck,
  ShieldCheck,
  DollarSign,
  Phone,
  Mail,
  Building,
} from 'lucide-react';
import { reconcileSettlementStatement } from '../../lib/transactions/closingCoordinator';

export const TitleClosingView: React.FC = () => {
  // Settlement Statement Reconciliation state
  const [buyerTotal, setBuyerTotal] = useState(36000);
  const [sellerNet, setSellerNet] = useState(24500);
  const [closingFees, setClosingFees] = useState(1200);
  const [recordingTax, setRecordingTax] = useState(300);

  const settlement = reconcileSettlementStatement(buyerTotal, sellerNet, closingFees, recordingTax, 0);

  const titleCompanies = [
    {
      id: 1,
      name: 'First American Title Company of Florida',
      location: 'Lakeland & Tampa, FL',
      officer: 'Sarah Jenkins, Senior Escrow Officer',
      email: 'sjenkins@firstam.com',
      phone: '(863) 555-0188',
      rating: '4.9 ★',
      investorFriendly: true,
      activeEscrows: 1,
      notes: 'Experienced in assignment fee disbursement directly on HUD/ALTA settlement statements.',
    },
    {
      id: 2,
      name: 'Old Republic National Title Insurance Co',
      location: 'Conroe & The Woodlands, TX',
      officer: 'Brenton Morales, Closing Attorney',
      email: 'bmorales@oldrepublic.com',
      phone: '(936) 555-0124',
      rating: '4.8 ★',
      investorFriendly: true,
      activeEscrows: 1,
      notes: 'Comfortable with Texas Property Code 5.086 equitable interest disclosures.',
    },
    {
      id: 3,
      name: 'Fidelity National Title Agency of North Carolina',
      location: 'Raleigh & Clayton, NC',
      officer: 'Emily Crawford, Escrow Specialist',
      email: 'ecrawford@fnf.com',
      phone: '(919) 555-0155',
      rating: '4.9 ★',
      investorFriendly: true,
      activeEscrows: 1,
      notes: 'IOLTA attorney escrow trust accounts for all earnest money and assignment fee payouts.',
    },
    {
      id: 4,
      name: 'Pioneer Title Agency',
      location: 'Casa Grande, AZ',
      officer: 'Danielle Brooks, Title Officer',
      email: 'dbrooks@pioneertitle.com',
      phone: '(520) 555-0177',
      rating: '4.7 ★',
      investorFriendly: true,
      activeEscrows: 0,
      notes: 'Standard Arizona assignment disclosure addenda on file.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Landmark className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Title, Escrow & Closing Management
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Coordinates investor-friendly closing companies, tracks title commitments and lien searches, and reconciles closing settlement statements before booking realized revenue.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            3 Completed Closings ($34,500)
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20">
            2 In Title Examination ($23,500)
          </span>
        </div>
      </div>

      {/* Grid: Escrow Milestones / Settlement Statement Reconciler */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Active Closing Milestones Tracker (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-emerald-400" />
              Active Closing File: Polk County FL (APN 24-28-15-000000-012040)
            </h2>
            <span className="text-[10px] font-mono text-amber-400 font-bold px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/30">
              TARGET CLOSING: DEC 28, 2026
            </span>
          </div>

          {/* Stepper Milestones */}
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/30 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">1. Escrow Account Opened & Earnest Money Received</div>
                  <div className="text-[11px] text-slate-400 font-mono">First American Title #FATCO-FL-2026-89412 • $1,000 Earnest in Escrow</div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold">COMPLETED</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/30 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">2. Title Commitment & Municipal Lien Search</div>
                  <div className="text-[11px] text-slate-400 font-mono">Marketable Title Confirmed; No Tax or Environmental Liens Found</div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold">CLEARED</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/30 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">3. Assignment Agreement & Fee Disclosed on ALTA</div>
                  <div className="text-[11px] text-slate-400 font-mono">Assignment Fee of $11,500 Listed on Settlement Line 1108 to Sentra</div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold">VERIFIED</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-amber-500/30 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                <div>
                  <div className="font-semibold text-white">4. Clear to Close & Wire Funding Scheduled</div>
                  <div className="text-[11px] text-slate-400 font-mono">Buyer Wire Scheduled Dec 27; Seller Deed Execution in Office Dec 28</div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-amber-400 font-bold">PENDING FUNDING</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Closing Rule Enforced: Assignment revenue will remain marked as &quot;Pending In Escrow&quot; until Title Officer confirms final county deed recording and wire confirmation.
            </span>
          </div>
        </div>

        {/* Right: Settlement Statement Reconciler (5 cols) */}
        <div className="lg:col-span-5 bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-400" />
              Settlement Statement Fee Reconciler
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Validates ALTA / HUD settlement figures against underlying contracts.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Buyer Gross Contract Price ($)</label>
              <input
                type="number"
                value={buyerTotal}
                onChange={(e) => setBuyerTotal(Number(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-mono text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Seller Underlying Purchase Price ($)</label>
              <input
                type="number"
                value={sellerNet}
                onChange={(e) => setSellerNet(Number(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-mono text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Closing & Title Fees ($)</label>
                <input
                  type="number"
                  value={closingFees}
                  onChange={(e) => setClosingFees(Number(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Transfer Taxes ($)</label>
                <input
                  type="number"
                  value={recordingTax}
                  onChange={(e) => setRecordingTax(Number(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-mono text-white"
                />
              </div>
            </div>

            {/* Reconciliation Output Card */}
            <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-2 font-mono">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Gross Assignment Fee:</span>
                <span className="font-bold text-cyan-300">${settlement.grossAssignmentFee.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Title & Escrow Deductions:</span>
                <span className="font-bold text-rose-300">-${(closingFees + recordingTax).toLocaleString()}</span>
              </div>
              <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-sm">
                <span className="font-bold text-white">Net Realized Revenue:</span>
                <span className="font-black text-emerald-400 text-base">${settlement.netRealizedRevenue.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Investor-Friendly Title Companies Directory */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold text-white tracking-tight">
          Investor-Friendly Title & Closing Companies Directory
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {titleCompanies.map((tc) => (
            <div
              key={tc.id}
              className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-all space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm text-white">{tc.name}</h3>
                  <div className="text-xs text-slate-400">{tc.location}</div>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {tc.rating} INVESTOR-VERIFIED
                </span>
              </div>

              <p className="text-xs text-slate-300 font-mono">
                Closing Contact: <strong className="text-white">{tc.officer}</strong>
              </p>

              <div className="text-[11px] text-slate-400 font-mono flex items-center gap-4">
                <span className="flex items-center gap-1">
                  <Mail className="w-3 h-3 text-slate-400" />
                  {tc.email}
                </span>
                <span className="flex items-center gap-1">
                  <Phone className="w-3 h-3 text-slate-400" />
                  {tc.phone}
                </span>
              </div>

              <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                {tc.notes}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
