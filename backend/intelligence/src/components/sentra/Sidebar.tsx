import React from 'react';
import {
  LayoutDashboard,
  Compass,
  MapPin,
  Users,
  Building2,
  Radar,
  GitMerge,
  Calculator,
  UserCheck,
  Briefcase,
  Send,
  Kanban,
  FileText,
  Landmark,
  TrendingUp,
  Globe2,
  BrainCircuit,
  Cpu,
  Workflow,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';

export interface SidebarProps {
  activeView: string;
  onSelectView: (view: string) => void;
  pendingApprovalsCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  pendingApprovalsCount = 4,
}) => {
  const navigationGroups = [
    {
      group: 'Overview',
      items: [
        { id: 'dashboard', label: 'Executive Command Center', icon: LayoutDashboard },
      ],
    },
    {
      group: 'Intelligence Engines',
      items: [
        { id: 'discovery', label: 'National Land Discovery', icon: Compass },
        { id: 'properties', label: 'Property Intelligence', icon: MapPin },
        { id: 'owners', label: 'Owner Intelligence', icon: Users },
        { id: 'builders', label: 'Builder & Buyer Portal', icon: Building2 },
        { id: 'demand_radar', label: 'Buyer Demand Radar', icon: Radar },
        { id: 'matching', label: 'Intelligent Deal Matching', icon: GitMerge },
        { id: 'calculator', label: 'Opportunity Calculator', icon: Calculator },
      ],
    },
    {
      group: 'Deal CRM & Transactions',
      items: [
        { id: 'seller_crm', label: 'Seller Acquisition CRM', icon: UserCheck },
        { id: 'buyer_crm', label: 'Builder Acquisition CRM', icon: Briefcase },
        {
          id: 'outreach',
          label: 'Outreach Command Center',
          icon: Send,
          badge: pendingApprovalsCount > 0 ? `${pendingApprovalsCount} Pending` : undefined,
        },
        { id: 'pipeline', label: 'Deal Pipeline (15 Stages)', icon: Kanban },
        { id: 'contracts', label: 'Contracts & Documents', icon: FileText },
        { id: 'closing', label: 'Title & Closing Manager', icon: Landmark },
        { id: 'revenue', label: 'Revenue Analytics', icon: TrendingUp },
      ],
    },
    {
      group: 'Operations & Scale',
      items: [
        { id: 'markets', label: 'Market Intelligence', icon: Globe2 },
        { id: 'ai_learning', label: 'AI Learning Center', icon: BrainCircuit },
        { id: 'automation', label: 'Automation Command Center', icon: Cpu },
        { id: 'integrations', label: 'Integrations & Feeds', icon: Workflow },
        { id: 'compliance', label: 'Settings & Compliance', icon: ShieldCheck },
      ],
    },
  ];

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 text-slate-300 select-none">
      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-6 scrollbar-thin scrollbar-thumb-slate-800">
        {navigationGroups.map((group) => (
          <div key={group.group}>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold px-2.5 mb-1.5">
              {group.group}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectView(item.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 shadow-sm'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge ? (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold">
                        {item.badge}
                      </span>
                    ) : isActive ? (
                      <ChevronRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Operator Footer Status */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-950/40 text-[11px] font-mono text-slate-400">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Operational Desk
          </span>
          <span className="text-slate-400">v2.4 Live</span>
        </div>
        <div className="text-[10px] text-slate-400 mt-1 truncate">
          Base44 Unified Architecture
        </div>
      </div>
    </aside>
  );
};
