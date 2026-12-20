import React from 'react';
import {
  Radar,
  Building2,
  MapPin,
  TrendingUp,
  FileText,
  CheckCircle2,
  Zap,
  Activity,
  Flame,
} from 'lucide-react';

export const BuyerDemandRadarView: React.FC = () => {
  const demandSignals = [
    {
      id: 1,
      buyerName: 'Apex Landmark Builders LLC',
      signalType: 'New Construction Permits',
      source: 'Polk County Building Division Portal',
      date: 'Dec 14, 2026',
      county: 'Polk County, FL',
      description: 'Filed 8 single-family residential permits along the CR 540A corridor. Actively expanding lot inventory.',
      urgency: 'Extreme',
    },
    {
      id: 2,
      buyerName: 'Horizon Crest Residential Group',
      signalType: 'Planning Commission Application',
      source: 'Montgomery County Commissioners Court Agenda',
      date: 'Dec 12, 2026',
      county: 'Montgomery County, TX',
      description: 'Submitted preliminary plat review for 12 custom acreage home sites. Actively seeking contiguous 2 to 5-acre tracts.',
      urgency: 'High',
    },
    {
      id: 3,
      buyerName: 'Desert Vista Land Partners',
      signalType: 'Public Land Acquisition Request',
      source: 'Direct Sourcing Submission',
      date: 'Dec 11, 2026',
      county: 'Pinal County, AZ',
      description: 'Allocated $400,000 for Q1 land acquisitions of 2 to 10-acre rural residential parcels in Casa Grande / Eloy.',
      urgency: 'High',
    },
    {
      id: 4,
      buyerName: 'Carolina Heritage Homes & Land',
      signalType: 'Recorded Deed Purchase',
      source: 'Johnston County Register of Deeds',
      date: 'Dec 09, 2026',
      county: 'Johnston County, NC',
      description: 'Closed on 3 residential infill lots at $38,000/lot. Looking for immediate pipeline replenishment.',
      urgency: 'Moderate',
    },
  ];

  const countyDemandMeters = [
    {
      county: 'Polk County, FL',
      intensity: 'Extreme',
      score: 96,
      activeBuilders: 6,
      monthlyPermits: 142,
      sweetSpot: '0.5 - 2.5 AC Residential Lots under $45,000',
    },
    {
      county: 'Montgomery County, TX',
      intensity: 'High',
      score: 92,
      activeBuilders: 5,
      monthlyPermits: 118,
      sweetSpot: '1.0 - 5.0 AC Unrestricted Acreage under $65,000',
    },
    {
      county: 'Pinal County, AZ',
      intensity: 'High',
      score: 89,
      activeBuilders: 4,
      monthlyPermits: 94,
      sweetSpot: '2.5 - 10 AC Desert Lots with Power under $60,000',
    },
    {
      county: 'Johnston County, NC',
      intensity: 'Moderate',
      score: 85,
      activeBuilders: 4,
      monthlyPermits: 82,
      sweetSpot: '1.0 - 3.0 AC Suburban Transitional under $55,000',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Radar className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Buyer Demand Radar & Sourcing Signals
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Monitors building permits, planning agendas, development announcements, and recorded deed purchases to identify exactly what builders want before land is under contract.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            Live Radar Active (Trailing 14 Days)
          </span>
        </div>
      </div>

      {/* County Demand Concentration Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {countyDemandMeters.map((m) => (
          <div
            key={m.county}
            className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-white">{m.county}</span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                  m.intensity === 'Extreme'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : m.intensity === 'High'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                }`}
              >
                {m.intensity} Demand
              </span>
            </div>

            <div className="space-y-1 font-mono text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Demand Score:</span>
                <span className="text-emerald-400 font-bold">{m.score} / 100</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Active Builders:</span>
                <span className="text-white">{m.activeBuilders} Verified</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Monthly Permits:</span>
                <span className="text-cyan-300">{m.monthlyPermits} Filings</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-300">
              <span className="text-slate-400 block text-[10px] uppercase font-mono">Acquisition Sweet Spot:</span>
              {m.sweetSpot}
            </div>
          </div>
        ))}
      </div>

      {/* Real-Time Demand Signals Stream */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            Verified Buyer Demand Signals Stream
          </h2>
          <span className="text-xs font-mono text-slate-400">
            Source: County Feeds & Direct Sourcing Submissions
          </span>
        </div>

        <div className="space-y-3">
          {demandSignals.map((sig) => (
            <div
              key={sig.id}
              className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-all space-y-2"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-white">{sig.buyerName}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                    {sig.signalType}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">• {sig.county}</span>
                </div>
                <span className="text-xs font-mono text-slate-400">{sig.date}</span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed font-sans">{sig.description}</p>

              <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800/80">
                <span>Provenance: {sig.source}</span>
                <span className="text-emerald-400 font-semibold">Ready for Matching</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
