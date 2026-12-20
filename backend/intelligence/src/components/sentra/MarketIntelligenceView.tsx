import React from 'react';
import {
  Globe2,
  TrendingUp,
  MapPin,
  Building2,
  ShieldCheck,
  CheckCircle2,
  Award,
} from 'lucide-react';

export const MarketIntelligenceView: React.FC = () => {
  const targetMarkets = [
    {
      rank: 1,
      county: 'Polk County',
      state: 'FL',
      score: 96,
      demandLevel: 'Extreme',
      medianPrice: 38500,
      permitGrowth: '+28% YoY',
      competition: 'Moderate',
      regulatoryRisk: 'Low / Favorable',
      rationale: 'Massive builder migration between Tampa and Orlando. Fast lot absorption for suburban R-1 infill.',
    },
    {
      rank: 2,
      county: 'Montgomery County',
      state: 'TX',
      score: 92,
      demandLevel: 'High',
      medianPrice: 52000,
      permitGrowth: '+22% YoY',
      competition: 'Moderate',
      regulatoryRisk: 'Moderate / Clear Disclosures',
      rationale: 'Unrestricted acreage high demand for custom builds and barndominiums north of Houston.',
    },
    {
      rank: 3,
      county: 'Pinal County',
      state: 'AZ',
      score: 89,
      demandLevel: 'High',
      medianPrice: 48000,
      permitGrowth: '+19% YoY',
      competition: 'Low',
      regulatoryRisk: 'Low / Favorable',
      rationale: 'Infill growth along I-10 corridor between Phoenix and Tucson. Entry-level builders expanding footprint.',
    },
    {
      rank: 4,
      county: 'Johnston County',
      state: 'NC',
      score: 85,
      demandLevel: 'Moderate',
      medianPrice: 44000,
      permitGrowth: '+16% YoY',
      competition: 'Low',
      regulatoryRisk: 'Low / Favorable',
      rationale: 'Research Triangle suburban commuter corridor. Strong demand for 1 to 3-acre residential tracts.',
    },
    {
      rank: 5,
      county: 'Butler County',
      state: 'OH',
      score: 81,
      demandLevel: 'Moderate',
      medianPrice: 36000,
      permitGrowth: '+11% YoY',
      competition: 'Low',
      regulatoryRisk: 'Low / Favorable',
      rationale: 'Cincinnati-Dayton growth corridor. Rural residential infill with stable public water tie-ins.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Globe2 className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Nationwide Market Opportunity Intelligence
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Ranks county markets by active builder demand, permit filing velocity, median vacant land acquisition spreads, and state regulatory risk.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            Top 5 High-Yield Sourcing Corridors
          </span>
        </div>
      </div>

      {/* Target Markets Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-mono text-[11px]">
              <tr>
                <th className="py-2.5 px-3">Rank & County</th>
                <th className="py-2.5 px-3">Opportunity Score</th>
                <th className="py-2.5 px-3">Builder Demand</th>
                <th className="py-2.5 px-3">Median Land Price</th>
                <th className="py-2.5 px-3">Permit Trend</th>
                <th className="py-2.5 px-3">Competition</th>
                <th className="py-2.5 px-3">Regulatory Shield</th>
                <th className="py-2.5 px-3">Market Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {targetMarkets.map((m) => (
                <tr key={m.rank} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-slate-800 text-emerald-400 font-mono font-bold flex items-center justify-center text-[11px]">
                        #{m.rank}
                      </span>
                      <span className="font-bold text-white text-sm">
                        {m.county}, {m.state}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-emerald-400 text-sm">
                    {m.score} / 100
                  </td>
                  <td className="py-3 px-3 font-mono text-cyan-300 font-semibold">{m.demandLevel}</td>
                  <td className="py-3 px-3 font-mono text-slate-200">${m.medianPrice.toLocaleString()}</td>
                  <td className="py-3 px-3 font-mono text-emerald-400 font-semibold">{m.permitGrowth}</td>
                  <td className="py-3 px-3 text-slate-300">{m.competition}</td>
                  <td className="py-3 px-3 font-mono text-[11px] text-slate-300">{m.regulatoryRisk}</td>
                  <td className="py-3 px-3 text-slate-400 max-w-xs">{m.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
