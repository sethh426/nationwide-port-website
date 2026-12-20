import React, { useState } from 'react';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { ExecutiveDashboard } from './ExecutiveDashboard';
import { LandDiscoveryView } from './LandDiscoveryView';
import { PropertyIntelligenceView } from './PropertyIntelligenceView';
import { OwnerIntelligenceView } from './OwnerIntelligenceView';
import { BuilderIntelligenceView } from './BuilderIntelligenceView';
import { BuyerDemandRadarView } from './BuyerDemandRadarView';
import { DealMatchingView } from './DealMatchingView';
import { OpportunityCalculatorView } from './OpportunityCalculatorView';
import { SellerCrmView } from './SellerCrmView';
import { BuilderCrmView } from './BuilderCrmView';
import { OutreachCommandCenterView } from './OutreachCommandCenterView';
import { DealPipelineView } from './DealPipelineView';
import { ContractsDocumentsView } from './ContractsDocumentsView';
import { TitleClosingView } from './TitleClosingView';
import { RevenueAnalyticsView } from './RevenueAnalyticsView';
import { MarketIntelligenceView } from './MarketIntelligenceView';
import { AiLearningCenterView } from './AiLearningCenterView';
import { AutomationCommandCenterView } from './AutomationCommandCenterView';
import { IntegrationsHealthView } from './IntegrationsHealthView';
import { ComplianceSettingsView } from './ComplianceSettingsView';

import {
  SEED_PROPERTIES,
  SEED_BUYERS,
  SEED_PIPELINE_DEALS,
  PropertyRecord,
  BuyerRecord,
} from '../../lib/data/seedData';

export const SentraCommandCenter: React.FC = () => {
  const [activeView, setActiveView] = useState<string>('dashboard');
  const [properties, setProperties] = useState<PropertyRecord[]>(SEED_PROPERTIES);
  const [buyers, setBuyers] = useState<BuyerRecord[]>(SEED_BUYERS);
  const [deals, setDeals] = useState(SEED_PIPELINE_DEALS);

  const [collectedRevenue] = useState(34500); // 3 closed deals
  const [pendingRevenue] = useState(23500); // 2 in title closing
  const [calcProperty, setCalcProperty] = useState<PropertyRecord | undefined>(undefined);

  const handleOpenCalculator = (prop: PropertyRecord) => {
    setCalcProperty(prop);
    setActiveView('calculator');
  };

  const handleSelectPropertyForMatching = (prop: PropertyRecord) => {
    setActiveView('matching');
  };

  const handleDraftOutreachFromMatch = (prop: PropertyRecord, buyer: BuyerRecord) => {
    setActiveView('outreach');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-white">
      {/* Top Navbar */}
      <Navbar
        activeView={activeView}
        onSelectView={setActiveView}
        collectedRevenue={collectedRevenue}
        pendingRevenue={pendingRevenue}
        activeDealsCount={deals.filter((d) => d.stage !== 'Closed Successfully' && d.stage !== 'Failed or Terminated').length}
      />

      {/* Main Workspace Layout: Sidebar + Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Persistent Responsive Sidebar */}
        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          pendingApprovalsCount={4}
        />

        {/* Primary Viewport Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-slate-950 scrollbar-thin scrollbar-thumb-slate-800">
          <div className="max-w-7xl mx-auto pb-12">
            {activeView === 'dashboard' && (
              <ExecutiveDashboard
                properties={properties}
                buyers={buyers}
                deals={deals}
                collectedRevenue={collectedRevenue}
                pendingRevenue={pendingRevenue}
                onNavigate={setActiveView}
                onOpenCalculatorWithProperty={handleOpenCalculator}
              />
            )}

            {activeView === 'discovery' && (
              <LandDiscoveryView
                properties={properties}
                onSelectPropertyForAnalysis={handleOpenCalculator}
                onSelectPropertyForMatching={handleSelectPropertyForMatching}
              />
            )}

            {activeView === 'properties' && (
              <PropertyIntelligenceView
                properties={properties}
                onSelectForAnalysis={handleOpenCalculator}
                onSelectForMatching={handleSelectPropertyForMatching}
              />
            )}

            {activeView === 'owners' && (
              <OwnerIntelligenceView
                properties={properties}
                onDraftOutreach={() => setActiveView('outreach')}
              />
            )}

            {activeView === 'builders' && (
              <BuilderIntelligenceView
                buyers={buyers}
              />
            )}

            {activeView === 'demand_radar' && (
              <BuyerDemandRadarView />
            )}

            {activeView === 'matching' && (
              <DealMatchingView
                properties={properties}
                buyers={buyers}
                onDraftOutreach={handleDraftOutreachFromMatch}
              />
            )}

            {activeView === 'calculator' && (
              <OpportunityCalculatorView
                initialProperty={calcProperty}
                onPushToPipeline={() => setActiveView('pipeline')}
              />
            )}

            {activeView === 'seller_crm' && (
              <SellerCrmView
                properties={properties}
                onDraftOutreach={() => setActiveView('outreach')}
              />
            )}

            {activeView === 'buyer_crm' && (
              <BuilderCrmView
                buyers={buyers}
              />
            )}

            {activeView === 'outreach' && (
              <OutreachCommandCenterView />
            )}

            {activeView === 'pipeline' && (
              <DealPipelineView
                deals={deals}
              />
            )}

            {activeView === 'contracts' && (
              <ContractsDocumentsView />
            )}

            {activeView === 'closing' && (
              <TitleClosingView />
            )}

            {activeView === 'revenue' && (
              <RevenueAnalyticsView
                collectedRevenue={collectedRevenue}
                pendingRevenue={pendingRevenue}
              />
            )}

            {activeView === 'markets' && (
              <MarketIntelligenceView />
            )}

            {activeView === 'ai_learning' && (
              <AiLearningCenterView />
            )}

            {activeView === 'automation' && (
              <AutomationCommandCenterView />
            )}

            {activeView === 'integrations' && (
              <IntegrationsHealthView />
            )}

            {activeView === 'compliance' && (
              <ComplianceSettingsView />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
