import React from 'react';
import {
  ShieldCheck,
  DollarSign,
  TrendingUp,
  Cpu,
  Layers,
  Bell,
  HelpCircle,
  ExternalLink,
  Zap,
} from 'lucide-react';

interface NavbarProps {
  activeView: string;
  onSelectView: (view: string) => void;
  collectedRevenue: number;
  pendingRevenue: number;
  activeDealsCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onSelectView,
  collectedRevenue,
  pendingRevenue,
  activeDealsCount,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 text-slate-100">
      <div className="flex items-center justify-between px-4 lg:px-6 h-16">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-700 flex items-center justify-center shadow-lg shadow-emerald-950/50 border border-emerald-400/30">
            <Layers className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-emerald-400 bg-clip-text text-transparent">
                SENTRA
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                OPERATIONAL
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono tracking-wider hidden sm:block">
              Autonomous Land Acquisition & Deal-Making Engine
            </p>
          </div>
        </div>

        {/* Center: High-Impact Revenue & Pipeline Ticker */}
        <div className="hidden md:flex items-center gap-4 bg-slate-950/70 border border-slate-800/80 px-4 py-1.5 rounded-xl shadow-inner font-mono text-xs">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <DollarSign className="w-3.5 h-3.5" />
            <span className="text-slate-400">Collected Revenue:</span>
            <span className="font-bold text-emerald-300">
              ${collectedRevenue.toLocaleString()}
            </span>
          </div>
          <div className="w-px h-3 bg-slate-800" />
          <div className="flex items-center gap-1.5 text-amber-400">
            <TrendingUp className="w-3.5 h-3.5" />
            <span className="text-slate-400">In Escrow:</span>
            <span className="font-bold text-amber-300">
              ${pendingRevenue.toLocaleString()}
            </span>
          </div>
          <div className="w-px h-3 bg-slate-800" />
          <div className="flex items-center gap-1.5 text-cyan-400">
            <Zap className="w-3.5 h-3.5" />
            <span className="text-slate-400">Active Deals:</span>
            <span className="font-bold text-cyan-300">{activeDealsCount} Underway</span>
          </div>
        </div>

        {/* Right: Operational Status & Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onSelectView('calculator')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white font-medium text-xs transition-colors shadow-sm shadow-emerald-900"
          >
            <DollarSign className="w-3.5 h-3.5" />
            Deal Calculator
          </button>
          <button
            onClick={() => onSelectView('outreach')}
            className="relative p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors border border-slate-700/60"
            title="Outreach Approvals Queue"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          </button>
          <button
            onClick={() => onSelectView('compliance')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-mono border border-slate-700/60"
            title="State Compliance Verified"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="hidden lg:inline">Legal Shield</span>
          </button>
        </div>
      </div>
    </header>
  );
};
