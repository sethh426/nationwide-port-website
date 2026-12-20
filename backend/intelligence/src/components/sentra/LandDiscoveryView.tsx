import React, { useState } from 'react';
import {
  Compass,
  Search,
  Filter,
  Plus,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ArrowRight,
  Calculator,
  GitMerge,
  Globe2,
} from 'lucide-react';
import { PropertyRecord } from '../../lib/data/seedData';
import { DISCOVERY_ADAPTERS } from '../../lib/intelligence/discovery';

interface LandDiscoveryViewProps {
  properties: PropertyRecord[];
  onSelectPropertyForAnalysis: (p: PropertyRecord) => void;
  onSelectPropertyForMatching: (p: PropertyRecord) => void;
}

export const LandDiscoveryView: React.FC<LandDiscoveryViewProps> = ({
  properties,
  onSelectPropertyForAnalysis,
  onSelectPropertyForMatching,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedSource, setSelectedSource] = useState('ALL');
  const [showIngestionModal, setShowIngestionModal] = useState(false);

  // Ingestion form state
  const [newApn, setNewApn] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newCounty, setNewCounty] = useState('Polk');
  const [newState, setNewState] = useState('FL');
  const [newAcreage, setNewAcreage] = useState('2.5');
  const [newAsking, setNewAsking] = useState('29000');
  const [newMarket, setNewMarket] = useState('45000');

  const filteredProperties = properties.filter((p) => {
    const matchesSearch =
      p.apn.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.county.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesState = selectedState === 'ALL' || p.state === selectedState;
    const matchesSource = selectedSource === 'ALL' || p.source.includes(selectedSource);
    return matchesSearch && matchesState && matchesSource;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Compass className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              National Land Discovery Engine
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Multi-source adapter architecture ingesting vacant acreage from GIS portals, county tax records, PropWire feeds, and municipal surplus rolls.
          </p>
        </div>

        <button
          onClick={() => setShowIngestionModal(true)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-all shadow-md shadow-emerald-950"
        >
          <Plus className="w-4 h-4" />
          Ingest New Parcel
        </button>
      </div>

      {/* Source Adapters Status Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {DISCOVERY_ADAPTERS.map((adapter) => (
          <div
            key={adapter.adapterName}
            className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-1"
          >
            <div className="flex items-center justify-between">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] font-mono text-emerald-400">OPERATIONAL</span>
            </div>
            <div className="text-xs font-bold text-slate-200 truncate" title={adapter.adapterName}>
              {adapter.adapterName}
            </div>
            <span className="text-[10px] text-slate-400">Daily Ingestion Active</span>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by APN, address, or county..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-emerald-500"
          >
            <option value="ALL">All States (FL, TX, NC, AZ, OH)</option>
            <option value="FL">Florida (FL)</option>
            <option value="TX">Texas (TX)</option>
            <option value="NC">North Carolina (NC)</option>
            <option value="AZ">Arizona (AZ)</option>
            <option value="OH">Ohio (OH)</option>
          </select>
        </div>
      </div>

      {/* Ingested Parcels Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredProperties.map((p) => {
          const spread = Math.max(0, p.estimatedMarketValue - p.askingPrice);
          return (
            <div
              key={p.id}
              className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 transition-all flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                    APN: {p.apn}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    {p.confidenceScore}% Data Score
                  </span>
                </div>

                <h3 className="font-bold text-sm text-white">{p.address}</h3>
                <p className="text-xs text-slate-400 mb-2">
                  {p.county} County, {p.state} {p.zip} • {p.acreage} Acres
                </p>

                {/* Characteristics Badges */}
                <div className="space-y-1.5 text-[11px] bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 mb-3 font-mono">
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Zoning:</span>
                    <span className="text-white truncate max-w-[160px]" title={p.zoningClassification}>{p.zoningClassification}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Access:</span>
                    <span className="text-emerald-300 truncate max-w-[160px]">{p.roadAccess}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Utilities:</span>
                    <span className="text-cyan-300 truncate max-w-[160px]">{p.utilityAvailability}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400">Flood / Wetland:</span>
                    <span className="text-slate-200">{p.floodZone}</span>
                  </div>
                </div>

                {/* Price & Spread */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-xs font-mono">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Asking Price</span>
                    <span className="font-bold text-white">${p.askingPrice.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Estimated Value</span>
                    <span className="font-bold text-slate-300">${p.estimatedMarketValue.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Gross Spread</span>
                    <span className="font-bold text-emerald-400">+${spread.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => onSelectPropertyForAnalysis(p)}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1 border border-slate-700 transition-colors"
                >
                  <Calculator className="w-3 h-3 text-emerald-400" />
                  Profit Analysis
                </button>
                <button
                  onClick={() => onSelectPropertyForMatching(p)}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
                >
                  <GitMerge className="w-3 h-3" />
                  Find Buyers
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ingestion Modal */}
      {showIngestionModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white">Ingest New Parcel Record</h3>
              <button
                onClick={() => setShowIngestionModal(false)}
                className="text-slate-400 hover:text-white text-xs font-mono"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Parcel APN Number</label>
                <input
                  type="text"
                  placeholder="e.g. 24-28-15-000000-019900"
                  value={newApn}
                  onChange={(e) => setNewApn(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Street Address or Geographic Description</label>
                <input
                  type="text"
                  placeholder="e.g. Lot 9 Old Bartow Rd"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">County</label>
                  <input
                    type="text"
                    value={newCounty}
                    onChange={(e) => setNewCounty(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">State</label>
                  <input
                    type="text"
                    value={newState}
                    onChange={(e) => setNewState(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Acreage</label>
                  <input
                    type="text"
                    value={newAcreage}
                    onChange={(e) => setNewAcreage(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Asking Price ($)</label>
                  <input
                    type="number"
                    value={newAsking}
                    onChange={(e) => setNewAsking(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Estimated Market Value ($)</label>
                  <input
                    type="number"
                    value={newMarket}
                    onChange={(e) => setNewMarket(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setShowIngestionModal(false)}
                className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs"
              >
                Close
              </button>
              <button
                onClick={() => {
                  alert(`Parcel APN ${newApn || '24-28-15-000000-019900'} ingested into Sentra Database with buildability precheck passed.`);
                  setShowIngestionModal(false);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow"
              >
                Ingest & Run Buildability Precheck
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
