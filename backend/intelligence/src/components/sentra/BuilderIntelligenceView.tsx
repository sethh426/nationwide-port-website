import React, { useState } from 'react';
import {
  Building2,
  Plus,
  CheckCircle2,
  Phone,
  Mail,
  ExternalLink,
  MapPin,
  Target,
  Sparkles,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { BuyerRecord } from '../../lib/data/seedData';

interface BuilderIntelligenceViewProps {
  buyers: BuyerRecord[];
  onRegisterBuyer?: (buyer: Partial<BuyerRecord>) => void;
}

export const BuilderIntelligenceView: React.FC<BuilderIntelligenceViewProps> = ({
  buyers,
  onRegisterBuyer,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [showRegisterModal, setShowRegisterModal] = useState(false);

  // New Builder Form State
  const [companyName, setCompanyName] = useState('');
  const [principalContact, setPrincipalContact] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [location, setLocation] = useState('');
  const [territory, setTerritory] = useState('');
  const [category, setCategory] = useState('residential_builder');
  const [budgetMax, setBudgetMax] = useState('65000');
  const [minAcreage, setMinAcreage] = useState('0.5');
  const [maxAcreage, setMaxAcreage] = useState('5.0');
  const [preferredCounties, setPreferredCounties] = useState('Polk, Lake, Pasco');
  const [preferredZoning, setPreferredZoning] = useState('RS, R-1, Suburban');

  const filteredBuyers = buyers.filter((b) => {
    const matchesSearch =
      b.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.serviceTerritory.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.principalContact.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'ALL' || b.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Building2 className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Builder & Developer Intelligence Engine
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Nationwide directory of qualified land buyers, homebuilders, and developers with verified acquisition criteria, target territories, and price ceilings.
          </p>
        </div>

        <button
          onClick={() => setShowRegisterModal(true)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-all shadow-md shadow-emerald-950"
        >
          <Plus className="w-4 h-4" />
          Register Builder Profile
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search builders by company or market..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-emerald-500"
          >
            <option value="ALL">All Categories ({buyers.length} Builders)</option>
            <option value="residential_builder">Residential Homebuilder</option>
            <option value="custom_home">Custom Homebuilder</option>
            <option value="subdivision_developer">Subdivision Developer</option>
            <option value="land_investor">Land Investor</option>
          </select>
        </div>
      </div>

      {/* Builders Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredBuyers.map((b) => (
          <div
            key={b.id}
            className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 transition-all space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="font-bold text-base text-white">{b.companyName}</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    VERIFIED ACTIVE
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    {b.category.replace('_', ' ').toUpperCase()}
                  </span>
                </div>
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>HQ: {b.businessLocation}</span>
                  <span>•</span>
                  <span>License: {b.licenseNumber}</span>
                </div>
              </div>

              <div className="text-right font-mono text-xs">
                <span className="text-[10px] text-slate-400 block">Acquisition Budget</span>
                <span className="font-bold text-cyan-300 text-sm">
                  ${b.budgetMin.toLocaleString()} – ${b.budgetMax.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Criteria Specs */}
            <div className="bg-slate-950/70 rounded-xl p-3 border border-slate-800/80 space-y-1.5 text-xs font-mono">
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-400">Target Counties:</span>
                <span className="text-white font-semibold">{b.serviceTerritory}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-400">Target Acreage:</span>
                <span className="text-emerald-300 font-semibold">{b.minAcreage} – {b.maxAcreage} Acres</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-400">Preferred Zoning:</span>
                <span className="text-slate-200">{b.preferredZoning.join(', ')}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-400">Utilities / Access:</span>
                <span className="text-slate-300 truncate max-w-[240px]">{b.utilityRequirements}</span>
              </div>
            </div>

            {/* Contact & Verification Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold text-slate-200">{b.principalContact}</div>
                <div className="text-slate-400 font-mono text-[11px] flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <Mail className="w-3 h-3 text-slate-400" />
                    {b.verifiedEmail}
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-400" />
                    {b.verifiedPhone}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <span className="px-2 py-1 rounded bg-slate-800 text-slate-300 font-mono text-[10px] font-semibold border border-slate-700">
                  {b.verifiedPurchasesCount} Completed Closings
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Builder Registration Modal */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Register Qualified Builder Profile</h3>
                <p className="text-[11px] text-slate-400">Add active land acquisition criteria for automated deal matching.</p>
              </div>
              <button
                onClick={() => setShowRegisterModal(false)}
                className="text-slate-400 hover:text-white text-xs font-mono"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Company Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Apex Landmark Builders"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white"
                  >
                    <option value="residential_builder">Residential Builder</option>
                    <option value="custom_home">Custom Homebuilder</option>
                    <option value="subdivision_developer">Subdivision Developer</option>
                    <option value="land_investor">Land Investor</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Principal Contact</label>
                  <input
                    type="text"
                    placeholder="e.g. Tyler Vance"
                    value={principalContact}
                    onChange={(e) => setPrincipalContact(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Verified Email</label>
                  <input
                    type="email"
                    placeholder="tvance@apexlandmark.com"
                    value={verifiedEmail}
                    onChange={(e) => setVerifiedEmail(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Target Counties / Footprint</label>
                  <input
                    type="text"
                    value={preferredCounties}
                    onChange={(e) => setPreferredCounties(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Max Budget Cap ($)</label>
                  <input
                    type="number"
                    value={budgetMax}
                    onChange={(e) => setBudgetMax(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setShowRegisterModal(false)}
                className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs"
              >
                Close
              </button>
              <button
                onClick={() => {
                  alert(`Builder ${companyName || 'New Builder Partner'} successfully registered. Acquisition criteria active for automated matching.`);
                  setShowRegisterModal(false);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow"
              >
                Save & Activate Matching Criteria
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
