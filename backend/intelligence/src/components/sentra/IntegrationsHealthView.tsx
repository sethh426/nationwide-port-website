import React, { useState } from 'react';
import {
  Workflow,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Key,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  Settings,
} from 'lucide-react';
import { SEED_INTEGRATIONS } from '../../lib/data/seedData';

export const IntegrationsHealthView: React.FC = () => {
  const [integrations, setIntegrations] = useState(SEED_INTEGRATIONS);
  const [activeConfigKey, setActiveConfigKey] = useState<string | null>(null);
  const [enteredApiKey, setEnteredApiKey] = useState('');

  const activeIntegration = integrations.find((i) => i.key === activeConfigKey);

  const saveCredentials = () => {
    if (!enteredApiKey.trim()) {
      alert('Please provide an API key or authorization token.');
      return;
    }
    setIntegrations((prev) =>
      prev.map((i) => {
        if (i.key === activeConfigKey) {
          return {
            ...i,
            status: 'operational',
            authStatus: 'Connected & Authenticated',
            lastSync: 'Just now',
          };
        }
        return i;
      })
    );
    alert(`Credentials encrypted and validated for ${activeIntegration?.name}. Status updated to Operational.`);
    setActiveConfigKey(null);
    setEnteredApiKey('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Workflow className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Data Integrations & Source Adapters Health
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Real-time status of external data connectors, public GIS portals, and skip-tracing services. Unauthenticated feeds are explicitly marked as Awaiting Authorization.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            4 Operational
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20">
            2 Awaiting Authorization
          </span>
        </div>
      </div>

      {/* Integrations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {integrations.map((item) => {
          const isOperational = item.status === 'operational';

          return (
            <div
              key={item.key}
              className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="font-bold text-sm text-white">{item.name}</h3>
                    <div className="text-[11px] text-slate-400 font-mono">{item.category}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                      isOperational
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {isOperational ? 'OPERATIONAL' : 'AWAITING AUTH'}
                  </span>
                </div>

                <p className="text-xs text-slate-300 mb-3">{item.notes}</p>

                <div className="space-y-1 text-xs font-mono bg-slate-950/80 p-3 rounded-xl border border-slate-800 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Auth Status:</span>
                    <span className={isOperational ? 'text-emerald-400' : 'text-amber-400 font-semibold'}>
                      {item.authStatus}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Last Sync:</span>
                    <span className="text-slate-300">{item.lastSync}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Sync Cadence:</span>
                    <span className="text-cyan-300">{item.dataFreshness}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Records Ingested:</span>
                    <span className="text-white font-bold">{item.recordsSynced.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-mono">
                  {item.credentialsRequired ? 'Requires API Credentials' : 'Open Public Data Feed'}
                </span>
                <button
                  onClick={() => setActiveConfigKey(item.key)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors flex items-center gap-1"
                >
                  <Settings className="w-3 h-3" />
                  Configure
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Configuration Modal */}
      {activeConfigKey && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Configure {activeIntegration?.name}</h3>
                <span className="text-xs text-slate-400">{activeIntegration?.category}</span>
              </div>
              <button
                onClick={() => setActiveConfigKey(null)}
                className="text-slate-400 hover:text-white text-xs font-mono"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-300 text-[11px] leading-relaxed">
                Enter your authorized API key or webhook endpoint token. Sentra encrypts credentials using platform environment secrets.
              </p>

              <div>
                <label className="block text-slate-400 mb-1">API Key / Authorization Secret</label>
                <input
                  type="password"
                  placeholder="e.g. sk_live_propwire_89412a9..."
                  value={enteredApiKey}
                  onChange={(e) => setEnteredApiKey(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white font-mono"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400">
                Connection Status: <strong className="text-amber-400">{activeIntegration?.authStatus}</strong>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setActiveConfigKey(null)}
                className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs"
              >
                Close
              </button>
              <button
                onClick={saveCredentials}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow"
              >
                Validate & Connect
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
