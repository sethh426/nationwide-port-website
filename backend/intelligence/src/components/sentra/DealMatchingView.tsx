import React, { useState } from 'react';
import {
  GitMerge,
  Building2,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Sparkles,
  ArrowRight,
  Send,
  Eye,
} from 'lucide-react';
import { PropertyRecord, BuyerRecord } from '../../lib/data/seedData';
import {
  computePropertyBuyerMatch,
  MatchingWeights,
  DEFAULT_MATCHING_WEIGHTS,
} from '../../lib/intelligence/matching';

interface DealMatchingViewProps {
  properties: PropertyRecord[];
  buyers: BuyerRecord[];
  onDraftOutreach?: (property: PropertyRecord, buyer: BuyerRecord) => void;
}

export const DealMatchingView: React.FC<DealMatchingViewProps> = ({
  properties,
  buyers,
  onDraftOutreach,
}) => {
  const [selectedPropertyId, setSelectedPropertyId] = useState<number>(properties[0]?.id || 101);
  const [selectedBuyerId, setSelectedBuyerId] = useState<number>(buyers[0]?.id || 301);
  const [weights, setWeights] = useState<MatchingWeights>(DEFAULT_MATCHING_WEIGHTS);
  const [showWeightSliders, setShowWeightSliders] = useState<boolean>(false);

  const selectedProperty = properties.find((p) => p.id === selectedPropertyId) || properties[0];
  const selectedBuyer = buyers.find((b) => b.id === selectedBuyerId) || buyers[0];

  // Compute matches for selected property across all buyers
  const matchesForProperty = buyers.map((b) => {
    return computePropertyBuyerMatch(
      {
        id: selectedProperty.id,
        apn: selectedProperty.apn,
        address: selectedProperty.address,
        county: selectedProperty.county,
        state: selectedProperty.state,
        acreage: selectedProperty.acreage,
        askingPrice: selectedProperty.askingPrice,
        estimatedMarketValue: selectedProperty.estimatedMarketValue,
        zoningClassification: selectedProperty.zoningClassification,
        permittedUses: selectedProperty.permittedUses,
        roadAccess: selectedProperty.roadAccess,
        utilityAvailability: selectedProperty.utilityAvailability,
        floodZone: selectedProperty.floodZone,
        wetlandIndicators: selectedProperty.wetlandIndicators,
        confidenceScore: selectedProperty.confidenceScore,
      },
      {
        id: b.id,
        companyName: b.companyName,
        category: b.category,
        preferredCounties: b.preferredCounties,
        preferredStates: b.preferredStates,
        preferredZoning: b.preferredZoning,
        minAcreage: b.minAcreage,
        maxAcreage: b.maxAcreage,
        budgetMin: b.budgetMin,
        budgetMax: b.budgetMax,
        utilityRequirements: b.utilityRequirements,
        roadAccessRequirements: b.roadAccessRequirements,
        status: b.status,
      },
      weights
    );
  }).sort((a, b) => b.overallScore - a.overallScore);

  const topMatch = matchesForProperty[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <GitMerge className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Intelligent Deal Matching Engine
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Calculates multi-factor compatibility between verified land parcels and active builder acquisition criteria. Every match produces transparent explainability.
          </p>
        </div>

        <button
          onClick={() => setShowWeightSliders(!showWeightSliders)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-colors"
        >
          <Sliders className="w-3.5 h-3.5" />
          {showWeightSliders ? 'Hide Scoring Weights' : 'Configure Weights'}
        </button>
      </div>

      {/* Configurable Weights Panel */}
      {showWeightSliders && (
        <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              7-Factor Algorithmic Weight Configuration
            </span>
            <span className="text-[11px] font-mono text-emerald-400">
              Total Weight: 100%
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block text-[10px]">Location ({Math.round(weights.locationMatch * 100)}%)</label>
              <input
                type="range"
                min="0.05"
                max="0.4"
                step="0.05"
                value={weights.locationMatch}
                onChange={(e) => setWeights({ ...weights, locationMatch: parseFloat(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block text-[10px]">Zoning ({Math.round(weights.zoningMatch * 100)}%)</label>
              <input
                type="range"
                min="0.05"
                max="0.4"
                step="0.05"
                value={weights.zoningMatch}
                onChange={(e) => setWeights({ ...weights, zoningMatch: parseFloat(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block text-[10px]">Price ({Math.round(weights.priceMatch * 100)}%)</label>
              <input
                type="range"
                min="0.05"
                max="0.4"
                step="0.05"
                value={weights.priceMatch}
                onChange={(e) => setWeights({ ...weights, priceMatch: parseFloat(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block text-[10px]">Acreage ({Math.round(weights.parcelSizeMatch * 100)}%)</label>
              <input
                type="range"
                min="0.05"
                max="0.3"
                step="0.05"
                value={weights.parcelSizeMatch}
                onChange={(e) => setWeights({ ...weights, parcelSizeMatch: parseFloat(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block text-[10px]">Utilities ({Math.round(weights.accessUtilityMatch * 100)}%)</label>
              <input
                type="range"
                min="0.05"
                max="0.25"
                step="0.05"
                value={weights.accessUtilityMatch}
                onChange={(e) => setWeights({ ...weights, accessUtilityMatch: parseFloat(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block text-[10px]">Feasibility ({Math.round(weights.feasibilityMatch * 100)}%)</label>
              <input
                type="range"
                min="0.05"
                max="0.25"
                step="0.05"
                value={weights.feasibilityMatch}
                onChange={(e) => setWeights({ ...weights, feasibilityMatch: parseFloat(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-400 block text-[10px]">Confidence ({Math.round(weights.dataConfidenceMatch * 100)}%)</label>
              <input
                type="range"
                min="0.01"
                max="0.15"
                step="0.01"
                value={weights.dataConfidenceMatch}
                onChange={(e) => setWeights({ ...weights, dataConfidenceMatch: parseFloat(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* Selector: Choose Property to Match */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
        <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">
          Select Parcel to Match Against Active Buyers:
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {properties.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelectedPropertyId(p.id)}
              className={`p-3 rounded-xl border text-left transition-all ${
                selectedPropertyId === p.id
                  ? 'bg-emerald-950/40 border-emerald-500/50 text-white shadow-sm'
                  : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-xs font-bold">{p.apn}</span>
                <span className="text-[10px] font-mono text-emerald-400 font-semibold">{p.acreage} AC</span>
              </div>
              <div className="text-xs font-medium truncate text-slate-200">{p.address}</div>
              <div className="text-[11px] text-slate-400">
                {p.county}, {p.state} • ${p.askingPrice.toLocaleString()} Asking
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Match Results Feed */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white tracking-tight">
            Ranked Buyer Compatibility Matches for APN {selectedProperty.apn}
          </h2>
          <span className="text-xs font-mono text-slate-400">
            {matchesForProperty.length} Active Buyers Evaluated
          </span>
        </div>

        <div className="space-y-3">
          {matchesForProperty.map((match, idx) => {
            const matchedBuyer = buyers.find((b) => b.id === match.buyerId);
            const isTop = idx === 0;

            return (
              <div
                key={match.buyerId}
                className={`p-5 rounded-2xl border transition-all ${
                  isTop
                    ? 'bg-slate-900 border-emerald-500/40 shadow-lg shadow-emerald-950/20'
                    : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-base text-white">
                        {match.buyerName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                          match.overallScore >= 85
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : match.overallScore >= 70
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {match.overallScore}/100 Match Score
                      </span>
                      {isTop && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          PRIMARY BUYER FIT
                        </span>
                      )}
                    </div>

                    {/* Rationale explanation */}
                    <p className="text-xs text-slate-300 font-medium leading-relaxed">
                      {match.explanation}
                    </p>

                    {/* Factor Score Pills */}
                    <div className="flex flex-wrap gap-2 pt-1 font-mono text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                        Territory: {match.factors.locationScore}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                        Zoning: {match.factors.zoningScore}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                        Price Cap: {match.factors.priceScore}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                        Parcel Size: {match.factors.parcelSizeScore}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                        Utilities/Access: {match.factors.accessUtilityScore}%
                      </span>
                    </div>
                  </div>

                  {/* Right Action: Outreach Pitch Draft */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        if (matchedBuyer && onDraftOutreach) {
                          onDraftOutreach(selectedProperty, matchedBuyer);
                        } else {
                          alert(`Drafting buyer disposition pitch to ${match.buyerName} for APN ${selectedProperty.apn}...`);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-950"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Draft Buyer Pitch
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
