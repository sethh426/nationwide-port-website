# Sentra — Autonomous Land Acquisition & Wholesale Intelligence Platform

Sentra (ClubSP / Sentra) is an autonomous, revenue-driven real estate intelligence, deal-making, and land-wholesaling platform. It connects vetted vacant property owners with qualified regional homebuilders and developers, negotiates assignable purchase agreements, and coordinates profitable closings through licensed title companies.

## Core Capabilities
- **Land Discovery Engine**: Multi-source ingestion from county GIS portals, tax delinquency rolls, PropWire feeds, and municipal surplus lands.
- **Owner Intelligence Engine**: Identity resolution across Individuals, LLCs, Corporations, and Living Trusts; absentee owner detection; permissible contact validation; and DNC suppression guardrails.
- **Builder & Developer Intelligence**: Nationwide database of active homebuilders and developers with verified acquisition criteria and an interactive Builder Registration Portal.
- **Buyer Demand Radar**: Trailing demand signals tracking permits, planning commission agendas, and recorded deed acquisitions.
- **Intelligent Deal Matching Engine**: 7-factor weighted scoring (Location 20%, Zoning 20%, Price 20%, Parcel Size 15%, Utilities 10%, Feasibility 10%, Data Confidence 5%) with explainable rationale.
- **Profit Engine & MAO Calculator**: Real-time Maximum Allowable Offer (MAO) formulas, recommended initial entry offers, gross assignment revenue, net profit, and risk reserves.
- **AI Outreach Command Center**: Human-in-the-loop approval gate for personalized seller inquiries and builder pitch briefs.
- **15-Stage Deal Management**: Complete transaction pipeline from discovery through bilateral purchase agreements, due diligence inspection, assignment execution, and title escrow funding.
- **Title, Escrow & Closing**: Investor-friendly title directory, title commitment tracking, and ALTA settlement statement fee reconciliation.
- **Revenue Analytics**: Strictly separates actual collected assignment revenue ($34,500) from pending escrow balances ($23,500), tracking progress against the initial $5,000 revenue milestone (100% achieved).
- **Self-Learning Intelligence**: Trailing operational metrics synthesis and weekly executive business intelligence reporting.
- **Automation Command Center**: Real-time telemetry across all 20 scheduled operational workflows.
- **Integrations Health**: Data connector status monitoring with credential configuration and explicit "Awaiting Authorization" handling.
- **State Wholesaling Compliance**: 8-state legal matrix (FL, TX, NC, AZ, GA, OH, IN, IL) covering wholesaling statutes, mandatory equitable interest disclosures, and advertising rules.

## Key Technologies
- **Framework**: TanStack Start with React 19
- **Styling**: Tailwind CSS v4 with dark command center aesthetics
- **Database**: Netlify Database (managed PostgreSQL) with Drizzle ORM (`@beta`)
- **Backend**: Netlify Functions v2 & TanStack Start Server Functions
- **Icons**: Lucide React
- **Testing**: Vitest unit testing suite

## Running Locally

1. Install dependencies:
   ```bash
   pnpm install
   ```

2. Start local development server with Netlify CLI emulation:
   ```bash
   /opt/buildhome/node-deps/node_modules/.bin/netlify dev --port 8889
   ```

3. Generate database migrations when modifying `db/schema.ts`:
   ```bash
   npx drizzle-kit generate --name <descriptive_name>
   ```
