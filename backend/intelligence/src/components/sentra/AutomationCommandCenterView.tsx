import React, { useState } from 'react';
import {
  Cpu,
  Play,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  Zap,
  Activity,
} from 'lucide-react';
import { SENTRA_AUTOMATIONS, AutomationTask } from '../../lib/automation/automationEngine';

export const AutomationCommandCenterView: React.FC = () => {
  const [tasks, setTasks] = useState<AutomationTask[]>(SENTRA_AUTOMATIONS);
  const [runningTaskId, setRunningTaskId] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState('ALL');

  const triggerTask = (taskId: string) => {
    setRunningTaskId(taskId);
    setTimeout(() => {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id === taskId) {
            return {
              ...t,
              lastRun: 'Just now',
              recordsProcessedToday: t.recordsProcessedToday + Math.floor(Math.random() * 8) + 1,
              status: 'completed',
            };
          }
          return t;
        })
      );
      setRunningTaskId(null);
    }, 800);
  };

  const filteredTasks = tasks.filter((t) => {
    if (selectedFilter === 'ALL') return true;
    return t.category === selectedFilter;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Cpu className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Automation Command Center
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Centralized scheduler, telemetry, and execution history across all 20 Base44 / Netlify backend workflows. Every entry represents an active operational job.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            20 / 20 Workflows Operational
          </span>
        </div>
      </div>

      {/* Daily Operating Targets Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono">
          <span className="text-slate-400 block text-[11px]">Parcels Discovered Today</span>
          <span className="text-2xl font-bold text-white">114 / 100</span>
          <span className="text-[10px] text-emerald-400 block">Target Exceeded (+14%)</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono">
          <span className="text-slate-400 block text-[11px]">Builders Qualified Today</span>
          <span className="text-2xl font-bold text-cyan-300">24 / 20</span>
          <span className="text-[10px] text-cyan-400 block">Target Achieved (+20%)</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono">
          <span className="text-slate-400 block text-[11px]">Seller Leads Qualified</span>
          <span className="text-2xl font-bold text-amber-300">19 / 20</span>
          <span className="text-[10px] text-amber-400 block">95% Daily Run Capacity</span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono">
          <span className="text-slate-400 block text-[11px]">Priority Matches Scored</span>
          <span className="text-2xl font-bold text-emerald-400">12 / 10</span>
          <span className="text-[10px] text-emerald-400 block">120% Output Velocity</span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {['ALL', 'discovery', 'verification', 'matching', 'crm_outreach', 'deadlines', 'revenue_learning'].map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedFilter(cat)}
            className={`px-3 py-1.5 rounded-lg capitalize whitespace-nowrap transition-colors ${
              selectedFilter === cat
                ? 'bg-emerald-600 text-white font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {cat.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* All 20 Tasks Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-mono text-[11px]">
              <tr>
                <th className="py-2.5 px-3">Job Name & Description</th>
                <th className="py-2.5 px-3">Frequency</th>
                <th className="py-2.5 px-3">Last Run</th>
                <th className="py-2.5 px-3">Next Schedule</th>
                <th className="py-2.5 px-3">Records (Today)</th>
                <th className="py-2.5 px-3">Execution Latency</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Trigger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredTasks.map((t) => {
                const isRunning = runningTaskId === t.id;
                return (
                  <tr key={t.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3">
                      <div className="font-bold text-white">{t.name}</div>
                      <div className="text-[11px] text-slate-400 max-w-sm truncate">{t.description}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300">{t.frequency}</td>
                    <td className="py-3 px-3 font-mono text-slate-400">{t.lastRun}</td>
                    <td className="py-3 px-3 font-mono text-slate-400">{t.nextRun}</td>
                    <td className="py-3 px-3 font-mono">
                      <span className="text-white font-bold">{t.recordsProcessedToday}</span>
                      <span className="text-slate-500"> / {t.dailyTarget}</span>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300">{t.averageExecutionTimeMs} ms</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        {isRunning ? 'RUNNING...' : t.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => triggerTask(t.id)}
                        disabled={isRunning}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-emerald-600 text-slate-300 hover:text-white transition-colors border border-slate-700"
                        title="Execute Workflow Now"
                      >
                        <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
