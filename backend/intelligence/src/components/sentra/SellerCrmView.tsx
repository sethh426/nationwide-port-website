import React, { useState } from 'react';
import {
  UserCheck,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Phone,
  Mail,
  Send,
  Calendar,
  ChevronRight,
} from 'lucide-react';
import { PropertyRecord } from '../../lib/data/seedData';

interface SellerCrmViewProps {
  properties: PropertyRecord[];
  onDraftOutreach?: (p: PropertyRecord) => void;
}

export const SellerCrmView: React.FC<SellerCrmViewProps> = ({
  properties,
  onDraftOutreach,
}) => {
  const [selectedStage, setSelectedStage] = useState('ALL');

  const sellerLeads = [
    {
      id: 1,
      ownerName: 'Eleanor Vance Living Trust',
      propertyAddress: 'Lot 14 CR 540A, Lakeland, FL',
      apn: '24-28-15-000000-012040',
      county: 'Polk County, FL',
      stage: 'Under Contract',
      category: 'Actively Interested',
      askingPrice: 28500,
      agreedOffer: 24500,
      lastContact: 'Dec 14, 2026',
      nextFollowUp: 'Dec 22, 2026',
      notes: 'Executed assignable purchase contract. Escrow deposit verified with First American Title.',
    },
    {
      id: 2,
      ownerName: 'Crestwood Capital Holdings LLC',
      propertyAddress: 'Tract 18 Honea Egypt Rd, Montgomery, TX',
      apn: '0142-00-01800',
      county: 'Montgomery County, TX',
      stage: 'Negotiating',
      category: 'Price Sensitive',
      askingPrice: 38000,
      agreedOffer: 32000,
      lastContact: 'Dec 15, 2026',
      nextFollowUp: 'Dec 18, 2026',
      notes: 'Counteroffered $32,000 cash. Within MAO ceiling ($38,000). Preparing revised bilateral draft.',
    },
    {
      id: 3,
      ownerName: 'Marcus J. Holloway',
      propertyAddress: 'Parcel 88 W McCartney Rd, Casa Grande, AZ',
      apn: '503-44-118B',
      county: 'Pinal County, AZ',
      stage: 'Interested',
      category: 'Open to Offers',
      askingPrice: 42000,
      agreedOffer: 34000,
      lastContact: 'Dec 13, 2026',
      nextFollowUp: 'Dec 19, 2026',
      notes: 'Owner expressed interest in cash sale without broker fees. Sent preliminary offer memorandum.',
    },
    {
      id: 4,
      ownerName: 'Harold G. Miller Estate',
      propertyAddress: 'Lot 7 Old Oxford Rd, Hamilton, OH',
      apn: '048-0021-004',
      county: 'Butler County, OH',
      stage: 'Initial Outreach',
      category: 'Researching',
      askingPrice: 29000,
      agreedOffer: 22000,
      lastContact: 'Dec 11, 2026',
      nextFollowUp: 'Dec 20, 2026',
      notes: 'Initial inquiry letter prepared. Awaiting operator transmission approval.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <UserCheck className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Seller Acquisition CRM & Pipeline
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Manages qualified property owner relationships, interaction history, motivation categorization, negotiation strategies, and formal offer tracking.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            {sellerLeads.length} Active Seller Leads
          </span>
        </div>
      </div>

      {/* Seller Lead Cards */}
      <div className="space-y-3">
        {sellerLeads.map((lead) => (
          <div
            key={lead.id}
            className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all space-y-3"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="font-bold text-base text-white">{lead.ownerName}</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    {lead.stage.toUpperCase()}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                    {lead.category}
                  </span>
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  {lead.propertyAddress} • APN: {lead.apn} ({lead.county})
                </div>
              </div>

              <div className="flex items-center gap-4 font-mono text-xs">
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Asking</span>
                  <span className="font-bold text-slate-300">${lead.askingPrice.toLocaleString()}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Target Cash Offer</span>
                  <span className="font-bold text-emerald-400 text-sm">${lead.agreedOffer.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed font-sans">{lead.notes}</p>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs font-mono text-slate-400">
              <div className="flex items-center gap-4">
                <span>Last Contact: <strong className="text-white">{lead.lastContact}</strong></span>
                <span>Follow-Up: <strong className="text-amber-400">{lead.nextFollowUp}</strong></span>
              </div>

              <button
                onClick={() => alert(`Opening negotiation memorandum for ${lead.ownerName}...`)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 border border-slate-700"
              >
                Log Interaction
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
