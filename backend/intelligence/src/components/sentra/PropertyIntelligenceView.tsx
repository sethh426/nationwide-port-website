import React, { useState } from 'react';
import {
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Compass,
  FileText,
  Calculator,
  GitMerge,
  Search,
} from 'lucide-react';
import { PropertyRecord } from '../../lib/data/seedData';

interface PropertyIntelligenceViewProps {
  properties: PropertyRecord[];
  onSelectForAnalysis: (p: PropertyRecord) => void;
  onSelectForMatching: (p: PropertyRecord) => void;
}

export const PropertyIntelligenceView: React.FC<PropertyIntelligenceViewProps> = ({
  properties,
  onSelectForAnalysis,
  onSelectForMatching,
}) => {
  const [selectedPropertyId, setSelectedPropertyId] = useState<number>(properties[0]?.id || 101);
  const p = properties.find((item) => item.id === selectedPropertyId) || properties[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <MapPin className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Property & Parcel Intelligence Dossier
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            In-depth feasibility screening: APN boundary dimensions, zoning classifications, permitted land uses, flood zone determinations, wetland indicators, and tax status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onSelectForAnalysis(p)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5"
          >
            <Calculator className="w-3.5 h-3.5 text-emerald-400" />
            Calculate Deal
          </button>
          <button
            onClick={() => onSelectForMatching(p)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow"
          >
            <GitMerge className="w-3.5 h-3.5" />
            Find Matching Buyers
          </button>
        </div>
      </div>

      {/* Parcel Selector Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {properties.map((item) => (
          <button
            key={item.id}
            onClick={() => setSelectedPropertyId(item.id)}
            className={`px-3 py-2 rounded-xl border text-left whitespace-nowrap transition-all ${
              selectedPropertyId === item.id
                ? 'bg-emerald-950/40 border-emerald-500/50 text-white shadow-sm'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <span className="font-mono font-bold block">{item.apn}</span>
            <span className="text-[10px] text-slate-400 block">{item.county}, {item.state} ({item.acreage} AC)</span>
          </button>
        ))}
      </div>

      {/* Selected Parcel Deep Dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Physical & Geographic Specifications (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider block">
                VERIFIED PARCEL DOSSIER
              </span>
              <h2 className="text-base font-bold text-white">{p.address}</h2>
              <p className="text-xs text-slate-400 font-mono">
                {p.county} County, {p.state} {p.zip} • APN: {p.apn}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              {p.confidenceScore}% Data Confidence
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Acreage & Dimensions</span>
              <span className="font-bold text-white text-sm">{p.acreage} AC</span>
              <span className="text-[10px] text-slate-400 block">{p.dimensions}</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Asking Price</span>
              <span className="font-bold text-emerald-300 text-sm">${p.askingPrice.toLocaleString()}</span>
              <span className="text-[10px] text-slate-400 block">Est: ${p.estimatedMarketValue.toLocaleString()}</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Property Type</span>
              <span className="font-bold text-slate-200 text-xs">{p.propertyType}</span>
              <span className="text-[10px] text-cyan-400 block">Unimproved Land</span>
            </div>
          </div>

          {/* Feasibility Checklist */}
          <div className="space-y-2 pt-2">
            <div className="text-xs font-bold text-white uppercase font-mono tracking-wider">
              Buildability & Feasibility Indicators:
            </div>
            <div className="space-y-1.5 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
                <span className="text-slate-400">Zoning Classification:</span>
                <span className="text-white font-semibold">{p.zoningClassification}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
                <span className="text-slate-400">Permitted Land Uses:</span>
                <span className="text-slate-200">{p.permittedUses}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
                <span className="text-slate-400">Dedicated Road Access:</span>
                <span className="text-emerald-300 font-semibold">{p.roadAccess}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
                <span className="text-slate-400">Utilities Infrastructure:</span>
                <span className="text-cyan-300 font-semibold">{p.utilityAvailability}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
                <span className="text-slate-400">FEMA Flood Designation:</span>
                <span className="text-slate-200">{p.floodZone}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
                <span className="text-slate-400">USFWS Wetland Index:</span>
                <span className="text-slate-200">{p.wetlandIndicators}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Ownership & Tax Roll Verification (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white tracking-tight">
              Ownership Entity & Tax Roll Dossier
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              Source: {p.source}
            </span>
          </div>

          <div className="space-y-3 text-xs font-mono">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <span className="text-slate-400 block text-[10px]">Recorded Legal Owner</span>
              <span className="text-sm font-bold text-white">{p.ownerName}</span>
              <span className="text-xs text-cyan-300 block">Entity Type: {p.ownerType}</span>
              {p.isAbsentee && (
                <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  ABSENTEE OUT-OF-STATE OWNER (HIGH MOTIVATION)
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Annual Property Taxes:</span>
                <span className="text-white font-bold">${p.propertyTaxes.toLocaleString()} / year</span>
              </div>
              <div className="flex justify-between items-center pt-1">
                <span className="text-slate-400">Tax Delinquency Status:</span>
                <span className={p.taxDelinquent ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                  {p.taxDelinquent ? `Delinquent ($${p.taxDelinquencyAmount.toLocaleString()} Due)` : 'Current & Paid'}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-300 space-y-1 font-sans">
              <div className="font-bold text-white">Acquisition Assessment:</div>
              <p className="text-slate-400 leading-relaxed">
                Parcel cleared preliminary buildability screening with verified paved road access and electrical infrastructure. Title examination recommended upon bilateral execution.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
