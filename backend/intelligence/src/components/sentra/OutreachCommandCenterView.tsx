import React, { useState } from 'react';
import {
  Send,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Mail,
  User,
  Building2,
  FileCheck,
  Clock,
} from 'lucide-react';
import {
  draftSellerAcquisitionOutreach,
  draftBuilderDispositionPitch,
  GeneratedCommunication,
} from '../../lib/transactions/outreachGenerator';

interface PendingMessageItem {
  id: string;
  recipientType: 'seller' | 'buyer';
  recipientName: string;
  propertyApn: string;
  propertyLocation: string;
  comm: GeneratedCommunication;
  status: 'pending' | 'approved' | 'rejected';
}

export const OutreachCommandCenterView: React.FC = () => {
  const [messages, setMessages] = useState<PendingMessageItem[]>([
    {
      id: 'out-01',
      recipientType: 'seller',
      recipientName: 'Eleanor Vance Living Trust',
      propertyApn: '24-28-15-000000-012040',
      propertyLocation: 'Polk County, FL (1.25 AC)',
      comm: draftSellerAcquisitionOutreach({
        ownerName: 'Eleanor Vance Living Trust',
        propertyAddress: 'Lot 14 CR 540A',
        county: 'Polk',
        state: 'FL',
        apn: '24-28-15-000000-012040',
        acreage: 1.25,
        initialCashOfferTarget: 24500,
        isAbsentee: true,
      }),
      status: 'pending',
    },
    {
      id: 'out-02',
      recipientType: 'buyer',
      recipientName: 'Apex Landmark Builders LLC (Tyler Vance)',
      propertyApn: '24-28-15-000000-012040',
      propertyLocation: 'Polk County, FL (1.25 AC)',
      comm: draftBuilderDispositionPitch({
        principalContact: 'Tyler Vance',
        companyName: 'Apex Landmark Builders LLC',
        propertyAddress: 'Lot 14 CR 540A, Lakeland, FL',
        county: 'Polk',
        state: 'FL',
        apn: '24-28-15-000000-012040',
        acreage: 1.25,
        zoning: 'RS (Residential Suburban)',
        askingOrAssignmentPrice: 36000,
        utilityStatus: 'Electric at Frontage; City Water at Street',
        roadAccess: 'County Paved Two-Lane Road',
      }),
      status: 'pending',
    },
    {
      id: 'out-03',
      recipientType: 'seller',
      recipientName: 'Crestwood Capital Holdings LLC',
      propertyApn: '0142-00-01800',
      propertyLocation: 'Montgomery County, TX (2.8 AC)',
      comm: draftSellerAcquisitionOutreach({
        ownerName: 'Crestwood Capital Holdings LLC',
        propertyAddress: 'Tract 18 Honea Egypt Rd',
        county: 'Montgomery',
        state: 'TX',
        apn: '0142-00-01800',
        acreage: 2.8,
        initialCashOfferTarget: 31000,
        isAbsentee: true,
      }),
      status: 'pending',
    },
    {
      id: 'out-04',
      recipientType: 'buyer',
      recipientName: 'Horizon Crest Residential (Garrett McAllister)',
      propertyApn: '0142-00-01800',
      propertyLocation: 'Montgomery County, TX (2.8 AC)',
      comm: draftBuilderDispositionPitch({
        principalContact: 'Garrett McAllister',
        companyName: 'Horizon Crest Residential Group',
        propertyAddress: 'Tract 18 Honea Egypt Rd, Montgomery, TX',
        county: 'Montgomery',
        state: 'TX',
        apn: '0142-00-01800',
        acreage: 2.8,
        zoning: 'Unrestricted Acreage',
        askingOrAssignmentPrice: 45000,
        utilityStatus: 'Electric at Pole; Well & Septic Area',
        roadAccess: 'Paved County Road Frontage',
      }),
      status: 'pending',
    },
  ]);

  const approveMessage = (id: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status: 'approved' } : m))
    );
  };

  const rejectMessage = (id: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status: 'rejected' } : m))
    );
  };

  const pendingCount = messages.filter((m) => m.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Send className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Outreach Command Center & Human Approval Gate
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Strict human-in-the-loop governance: No outbound offer, representation, or contract brief is transmitted without verified operator authorization.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20">
            {pendingCount} Awaiting Operator Review
          </span>
        </div>
      </div>

      {/* Compliance Shield Alert */}
      <div className="p-4 rounded-2xl bg-slate-900/90 border border-emerald-500/30 text-xs text-slate-300 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <div className="font-bold text-white mb-0.5">
            Operational Outreach Guardrails Active
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Every draft is anchored to verified public parcel records and active buyer criteria. Sentra operates transparently as a principal buyer/assignor. Simulated prior conversations, fabricated property defects, or misleading claims are strictly prohibited.
          </p>
        </div>
      </div>

      {/* Messages Review Queue */}
      <div className="space-y-4">
        {messages.map((item) => (
          <div
            key={item.id}
            className={`p-5 rounded-2xl border transition-all ${
              item.status === 'approved'
                ? 'bg-slate-950/60 border-emerald-500/40 opacity-90'
                : item.status === 'rejected'
                ? 'bg-slate-950/60 border-rose-500/30 opacity-70'
                : 'bg-slate-900 border-slate-800 shadow-md'
            }`}
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3 mb-3">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                    item.recipientType === 'seller'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  }`}
                >
                  {item.recipientType === 'seller' ? 'Seller Acquisition Inquiry' : 'Builder Pitch Brief'}
                </span>
                <span className="font-bold text-sm text-white">
                  {item.recipientName}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  • {item.propertyLocation}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {item.status === 'approved' && (
                  <span className="flex items-center gap-1 text-emerald-400 font-mono text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    Approved & Transmitted
                  </span>
                )}
                {item.status === 'rejected' && (
                  <span className="flex items-center gap-1 text-rose-400 font-mono text-xs font-semibold">
                    <XCircle className="w-4 h-4" />
                    Rejected / Needs Revision
                  </span>
                )}
                {item.status === 'pending' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => rejectMessage(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/50 hover:text-rose-300 text-slate-300 text-xs font-medium border border-slate-700 transition-colors"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => approveMessage(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve & Transmit
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Subject Line */}
            <div className="text-xs font-mono text-slate-300 mb-2">
              <span className="text-slate-400 font-semibold">Subject:</span> {item.comm.subject}
            </div>

            {/* Message Body Preview */}
            <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800/80 font-mono text-xs text-slate-200 whitespace-pre-line leading-relaxed max-h-52 overflow-y-auto">
              {item.comm.messageBody}
            </div>

            {/* Compliance Disclosures Attached */}
            <div className="mt-3 pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2 text-[10px] text-slate-400 font-mono">
              <span className="text-slate-400 font-bold uppercase">Mandatory Disclosures:</span>
              {item.comm.complianceDisclosures.map((disc, idx) => (
                <span key={idx} className="bg-slate-800 px-2 py-0.5 rounded text-slate-300">
                  {disc}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
