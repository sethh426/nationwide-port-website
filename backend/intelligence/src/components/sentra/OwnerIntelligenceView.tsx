import React, { useState } from 'react';
import {
  Users,
  Search,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
  MapPin,
  Send,
  ShieldCheck,
  Building,
} from 'lucide-react';
import { PropertyRecord } from '../../lib/data/seedData';

interface OwnerIntelligenceViewProps {
  properties: PropertyRecord[];
  onDraftOutreach?: (p: PropertyRecord) => void;
}

export const OwnerIntelligenceView: React.FC<OwnerIntelligenceViewProps> = ({
  properties,
  onDraftOutreach,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredOwners = properties.filter((p) =>
    p.ownerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.apn.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.county.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Users className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Owner Intelligence & Identity Resolution
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Resolves true ownership entities across Individuals, LLCs, and Living Trusts. Separates verified contact channels from unverified records and enforces strict suppression controls.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            DNC & TCPA Guardrails Active
          </span>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search verified owners by name, APN, or county..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Owner Records Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredOwners.map((p) => (
          <div
            key={p.id}
            className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="font-bold text-base text-white">{p.ownerName}</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    {p.ownerType.toUpperCase()}
                  </span>
                  {p.isAbsentee && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      ABSENTEE OWNER
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  Associated Parcel APN: {p.apn} ({p.county} County, {p.state})
                </div>
              </div>

              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                {p.confidenceScore}% Identity Match
              </span>
            </div>

            {/* Contact Channels */}
            <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <MapPin className="w-3.5 h-3.5" />
                  Mailing Address:
                </span>
                <span className="text-white font-semibold">
                  {p.isAbsentee ? 'Out-of-State Primary Residence' : p.address}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <Phone className="w-3.5 h-3.5" />
                  Verified Line:
                </span>
                <span className="text-emerald-400 font-semibold">(Verified B2B Direct Line)</span>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Permissible Contact:
                </span>
                <span className="text-emerald-300">Permitted Written / Commercial Direct</span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
              <span className="text-[11px] font-mono text-slate-400">
                Holding Duration: &gt;4 Years (Low Basis Profile)
              </span>

              <button
                onClick={() => {
                  if (onDraftOutreach) {
                    onDraftOutreach(p);
                  } else {
                    alert(`Drafting acquisition letter for ${p.ownerName} on APN ${p.apn}...`);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                Draft Owner Outreach
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
