import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  numeric,
  boolean,
  jsonb,
} from "drizzle-orm/pg-core";

// 1. Properties
export const properties = pgTable("properties", {
  id: serial().primaryKey(),
  apn: text("apn").notNull(),
  address: text("address").notNull(),
  county: text("county").notNull(),
  state: text("state").notNull(),
  zip: text("zip"),
  propertyType: text("property_type").notNull().default("Vacant Residential Land"),
  acreage: numeric("acreage", { precision: 10, scale: 2 }).notNull(),
  dimensions: text("dimensions"),
  askingPrice: integer("asking_price").notNull(),
  estimatedMarketValue: integer("estimated_market_value").notNull(),
  zoningClassification: text("zoning_classification"),
  permittedUses: text("permitted_uses"),
  roadAccess: text("road_access").default("Paved Road"),
  utilityAvailability: text("utility_availability").default("Electric at street; Well/Septic required"),
  floodZone: text("flood_zone").default("Zone X (Minimal Flood Hazard)"),
  wetlandIndicators: text("wetland_indicators").default("None Detected"),
  topography: text("topography").default("Level / Gentle Slope"),
  propertyTaxes: integer("property_taxes").default(0),
  taxDelinquent: boolean("tax_delinquent").default(false),
  taxDelinquencyAmount: integer("tax_delinquency_amount").default(0),
  confidenceScore: integer("confidence_score").notNull().default(85),
  source: text("source").notNull().default("County Assessor & GIS Feeds"),
  verificationDate: timestamp("verification_date").defaultNow(),
  status: text("status").notNull().default("discovered"), // discovered, verified, matched, under_contract, closed, rejected
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 2. Owners
export const owners = pgTable("owners", {
  id: serial().primaryKey(),
  propertyId: integer("property_id"),
  name: text("name").notNull(),
  entityType: text("entity_type").notNull().default("Individual"), // Individual, LLC, Corporation, Trust, Joint Ownership
  mailingAddress: text("mailing_address"),
  mailingCity: text("mailing_city"),
  mailingState: text("mailing_state"),
  mailingZip: text("mailing_zip"),
  multipleParcelsCount: integer("multiple_parcels_count").default(1),
  isAbsenteeOwner: boolean("is_absentee_owner").default(true),
  confidenceScore: integer("confidence_score").default(85),
  verified: boolean("verified").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 3. Owner Contacts
export const ownerContacts = pgTable("owner_contacts", {
  id: serial().primaryKey(),
  ownerId: integer("owner_id").notNull(),
  contactType: text("contact_type").notNull(), // phone, email, mailing
  contactValue: text("contact_value").notNull(),
  source: text("source").notNull(),
  verificationMethod: text("verification_method").default("Automated Line Verification & Public Directory Match"),
  verificationDate: timestamp("verification_date").defaultNow(),
  confidenceLevel: text("confidence_level").default("High"), // High, Medium, Low
  permissibleContactStatus: text("permissible_contact_status").default("Permissible Commercial / B2B Outreach"),
  doNotContact: boolean("do_not_contact").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// 4. Buyers (Builders & Developers)
export const buyers = pgTable("buyers", {
  id: serial().primaryKey(),
  companyName: text("company_name").notNull(),
  website: text("website"),
  businessLocation: text("business_location").notNull(),
  serviceTerritory: text("service_territory").notNull(),
  category: text("category").notNull(), // residential_builder, custom_home, subdivision_developer, multifamily, commercial, industrial, agricultural, land_investor, modular_homes
  principalContact: text("principal_contact").notNull(),
  verifiedEmail: text("verified_email"),
  verifiedPhone: text("verified_phone"),
  licenseNumber: text("license_number"),
  minAcreage: numeric("min_acreage", { precision: 8, scale: 2 }).default("0.25"),
  maxAcreage: numeric("max_acreage", { precision: 8, scale: 2 }).default("10.00"),
  budgetMin: integer("budget_min").default(20000),
  budgetMax: integer("budget_max").default(150000),
  status: text("status").notNull().default("verified_active"), // verified_active, potential_active, unverified, inactive, do_not_contact
  confidenceScore: integer("confidence_score").default(90),
  verifiedPurchasesCount: integer("verified_purchases_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 5. Buyer Criteria
export const buyerCriteria = pgTable("buyer_criteria", {
  id: serial().primaryKey(),
  buyerId: integer("buyer_id").notNull(),
  preferredCounties: text("preferred_counties").notNull(),
  preferredStates: text("preferred_states").notNull(),
  preferredZoning: text("preferred_zoning").notNull(),
  utilityRequirements: text("utility_requirements").default("Electric at lot or nearby; Septic/Sewer capable"),
  roadAccessRequirements: text("road_access_requirements").default("Direct paved or maintained road access required"),
  maxAcquisitionPrice: integer("max_acquisition_price").notNull(),
  typicalParcelSize: text("typical_parcel_size").default("0.5 - 5 Acres"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 6. Buyer Demand Signals
export const buyerDemandSignals = pgTable("buyer_demand_signals", {
  id: serial().primaryKey(),
  buyerId: integer("buyer_id").notNull(),
  signalType: text("signal_type").notNull(), // permit_application, planning_commission, public_announcement, land_acquisition_page, recent_purchase
  source: text("source").notNull(),
  signalDate: timestamp("signal_date").defaultNow(),
  description: text("description").notNull(),
  county: text("county").notNull(),
  state: text("state").notNull(),
  confidenceLevel: text("confidence_level").default("Verified"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 7. Property-Buyer Matches
export const propertyBuyerMatches = pgTable("property_buyer_matches", {
  id: serial().primaryKey(),
  propertyId: integer("property_id").notNull(),
  buyerId: integer("buyer_id").notNull(),
  overallScore: integer("overall_score").notNull(), // 0-100
  locationScore: integer("location_score").notNull(),
  zoningScore: integer("zoning_score").notNull(),
  priceScore: integer("price_score").notNull(),
  parcelSizeScore: integer("parcel_size_score").notNull(),
  accessUtilityScore: integer("access_utility_score").notNull(),
  feasibilityScore: integer("feasibility_score").notNull(),
  confidenceScore: integer("confidence_score").notNull(),
  explanation: text("explanation").notNull(),
  status: text("status").notNull().default("suggested"), // suggested, reviewed, outreach_drafted, presented, interested, declined
  createdAt: timestamp("created_at").defaultNow(),
});

// 8. Opportunities (Profit Calculator & Deal Analysis)
export const opportunities = pgTable("opportunities", {
  id: serial().primaryKey(),
  propertyId: integer("property_id").notNull(),
  matchedBuyerId: integer("matched_buyer_id"),
  askingPrice: integer("asking_price").notNull(),
  estimatedMarketValue: integer("estimated_market_value").notNull(),
  builderMaxPrice: integer("builder_max_price").notNull(),
  estimatedAcquisitionPrice: integer("estimated_acquisition_price").notNull(),
  targetAssignmentFee: integer("target_assignment_fee").notNull(),
  estimatedClosingCosts: integer("estimated_closing_costs").notNull().default(1500),
  estimatedDueDiligence: integer("estimated_due_diligence").notNull().default(500),
  estimatedNetProfit: integer("estimated_net_profit").notNull(),
  maximumAllowableOffer: integer("maximum_allowable_offer").notNull(),
  dealOpportunityScore: integer("deal_opportunity_score").notNull().default(82),
  priorityTier: text("priority_tier").notNull().default("high"), // high, medium, low, disqualified
  rejectionReason: text("rejection_reason"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 9. Seller Leads CRM
export const sellerLeads = pgTable("seller_leads", {
  id: serial().primaryKey(),
  propertyId: integer("property_id").notNull(),
  ownerId: integer("owner_id").notNull(),
  stage: text("stage").notNull().default("discovered"), // discovered, researching, contact_identified, initial_outreach, interested, negotiating, under_contract, dead
  sellerCategory: text("seller_category").notNull().default("open_to_offers"), // actively_interested, open_to_offers, price_sensitive, wants_market_value, not_interested, unable_to_contact, wrong_owner, do_not_contact
  targetOfferPrice: integer("target_offer_price"),
  lastContactDate: timestamp("last_contact_date"),
  nextFollowUpDate: timestamp("next_follow_up_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 10. Buyer Leads CRM
export const buyerLeads = pgTable("buyer_leads", {
  id: serial().primaryKey(),
  buyerId: integer("buyer_id").notNull(),
  opportunityId: integer("opportunity_id"),
  stage: text("stage").notNull().default("new"), // new, introduced, reviewing, site_visit, loi_issued, assignment_pending, fee_secured, closed, declined
  interestLevel: text("interest_level").default("medium"), // high, medium, low
  maxWillingPrice: integer("max_willing_price"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 11. Communications
export const communications = pgTable("communications", {
  id: serial().primaryKey(),
  leadType: text("lead_type").notNull(), // seller, buyer
  leadId: integer("lead_id").notNull(),
  recipientName: text("recipient_name").notNull(),
  recipientAddress: text("recipient_address").notNull(),
  channel: text("channel").notNull().default("email"), // email, phone, sms, letter
  direction: text("direction").notNull().default("outbound"), // outbound, inbound
  subject: text("subject").notNull(),
  messageBody: text("message_body").notNull(),
  requiresApproval: boolean("requires_approval").default(true),
  status: text("status").notNull().default("draft"), // draft, approved, sent, delivered, replied
  sentAt: timestamp("sent_at"),
  responseReceived: boolean("response_received").default(false),
  responseSummary: text("response_summary"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 12. Offers
export const offers = pgTable("offers", {
  id: serial().primaryKey(),
  opportunityId: integer("opportunity_id").notNull(),
  propertyId: integer("property_id").notNull(),
  buyerId: integer("buyer_id"),
  offerType: text("offer_type").notNull(), // seller_purchase, buyer_assignment
  offerAmount: integer("offer_amount").notNull(),
  earnestMoney: integer("earnest_money").notNull().default(500),
  inspectionPeriodDays: integer("inspection_period_days").notNull().default(21),
  closingDays: integer("closing_days").notNull().default(30),
  contingencies: text("contingencies").default("Clear marketable title, verification of buildability & zoning compliance, perc/soil feasibility, road access verification"),
  status: text("status").notNull().default("draft"), // draft, pending_approval, submitted, countered, accepted, rejected, expired
  submittedAt: timestamp("submitted_at"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 13. Contracts
export const contracts = pgTable("contracts", {
  id: serial().primaryKey(),
  opportunityId: integer("opportunity_id").notNull(),
  contractType: text("contract_type").notNull(), // purchase_and_sale, assignment_agreement, double_close_escrow
  propertyId: integer("property_id").notNull(),
  buyerId: integer("buyer_id"),
  sellerName: text("seller_name").notNull(),
  purchasePrice: integer("purchase_price").notNull(),
  assignmentFee: integer("assignment_fee").default(0),
  earnestMoneyAmount: integer("earnest_money_amount").default(1000),
  effectiveDate: timestamp("effective_date"),
  inspectionDeadline: timestamp("inspection_deadline"),
  closingDeadline: timestamp("closing_deadline"),
  assignmentProvisionsAllowed: boolean("assignment_provisions_allowed").default(true),
  status: text("status").notNull().default("draft"), // draft, legal_review, sent_for_signature, executed, cancelled
  documentUrl: text("document_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 14. Title Companies
export const titleCompanies = pgTable("title_companies", {
  id: serial().primaryKey(),
  companyName: text("company_name").notNull(),
  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email").notNull(),
  contactPhone: text("contact_phone").notNull(),
  address: text("address").notNull(),
  state: text("state").notNull(),
  county: text("county").notNull(),
  isInvestorFriendly: boolean("is_investor_friendly").default(true),
  averageClosingDays: integer("average_closing_days").default(21),
  rating: numeric("rating", { precision: 3, scale: 1 }).default("4.9"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 15. Closing Records
export const closingRecords = pgTable("closing_records", {
  id: serial().primaryKey(),
  contractId: integer("contract_id").notNull(),
  opportunityId: integer("opportunity_id").notNull(),
  titleCompanyId: integer("title_company_id"),
  escrowNumber: text("escrow_number"),
  titleOfficerName: text("title_officer_name"),
  titleCommitmentStatus: text("title_commitment_status").default("ordered"), // ordered, received, issues_found, cleared
  lienReviewStatus: text("lien_review_status").default("pending"), // pending, clear, exception_found
  earnestMoneyReceived: boolean("earnest_money_received").default(false),
  closingDateScheduled: timestamp("closing_date_scheduled"),
  closingDateActual: timestamp("closing_date_actual"),
  grossAssignmentFee: integer("gross_assignment_fee").notNull(),
  closingExpenses: integer("closing_expenses").default(1200),
  netRealizedRevenue: integer("net_realized_revenue").notNull(),
  closingStatus: text("closing_status").notNull().default("pending_escrow"), // pending_escrow, title_exam, cleared_to_close, closed_funded, terminated
  closingStatementUrl: text("closing_statement_url"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 16. Revenue Records
export const revenueRecords = pgTable("revenue_records", {
  id: serial().primaryKey(),
  closingRecordId: integer("closing_record_id"),
  opportunityId: integer("opportunity_id").notNull(),
  propertyAddress: text("property_address").notNull(),
  buyerName: text("buyer_name").notNull(),
  sellerName: text("seller_name").notNull(),
  transactionType: text("transaction_type").notNull().default("assignment"), // assignment, double_close, referral
  grossFee: integer("gross_fee").notNull(),
  deductions: integer("deductions").default(0),
  netProfit: integer("net_profit").notNull(),
  distributionDate: timestamp("distribution_date").defaultNow(),
  status: text("status").notNull().default("collected"), // forecasted, pending_disbursement, collected
  createdAt: timestamp("created_at").defaultNow(),
});

// 17. Automation Jobs
export const automationJobs = pgTable("automation_jobs", {
  id: serial().primaryKey(),
  name: text("name").notNull(),
  frequency: text("frequency").notNull(), // daily, hourly, on_event
  category: text("category").notNull(), // discovery, verification, matching, outreach_drafting, deadline_alerts, revenue_reporting, ai_learning
  status: text("status").notNull().default("idle"), // idle, running, completed, error
  lastRunAt: timestamp("last_run_at"),
  nextRunAt: timestamp("next_run_at"),
  recordsProcessed: integer("records_processed").default(0),
  errorDetails: text("error_details"),
  isEnabled: boolean("is_enabled").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// 18. Automation Logs
export const automationLogs = pgTable("automation_logs", {
  id: serial().primaryKey(),
  jobId: integer("job_id"),
  jobName: text("job_name").notNull(),
  executionTimeMs: integer("execution_time_ms").notNull(),
  status: text("status").notNull(), // success, error, warning
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 19. Compliance Rules
export const complianceRules = pgTable("compliance_rules", {
  id: serial().primaryKey(),
  state: text("state").notNull().unique(),
  wholesalingPermitted: boolean("wholesaling_permitted").default(true),
  licensingRequired: boolean("licensing_required").default(false),
  assignmentDisclosureMandatory: boolean("assignment_disclosure_mandatory").default(true),
  requiredDisclosuresText: text("required_disclosures_text").notNull(),
  earnestMoneyRule: text("earnest_money_rule"),
  doubleClosingConsiderations: text("double_closing_considerations"),
  advertisingRestrictions: text("advertising_restrictions"),
  lastLegalReviewDate: timestamp("last_legal_review_date").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 20. Integration Connections
export const integrationConnections = pgTable("integration_connections", {
  id: serial().primaryKey(),
  providerKey: text("provider_key").notNull().unique(),
  providerName: text("provider_name").notNull(),
  category: text("category").notNull(), // property_data, contact_enrichment, maps, communication, title_closing
  status: text("status").notNull().default("operational"), // operational, awaiting_authorization, rate_limited, failed
  credentialsRequired: boolean("credentials_required").default(false),
  lastSyncAt: timestamp("last_sync_at").defaultNow(),
  dataFreshness: text("data_freshness").default("Real-time / Daily sync"),
  recordsSyncedCount: integer("records_synced_count").default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 21. Market Intelligence
export const marketIntelligence = pgTable("market_intelligence", {
  id: serial().primaryKey(),
  state: text("state").notNull(),
  county: text("county").notNull(),
  marketOpportunityScore: integer("market_opportunity_score").notNull(), // 0-100
  activeBuilderDemandLevel: text("active_builder_demand_level").notNull(), // Very High, High, Moderate, Low
  medianLandPrice: integer("median_land_price").notNull(),
  recentSalesVolume: integer("recent_sales_volume").notNull(),
  newConstructionPermits: integer("new_construction_permits").notNull(),
  permitTrend: text("permit_trend").notNull(), // +24% YoY, +18% YoY, etc.
  competitionLevel: text("competition_level").notNull(), // Low, Medium, High
  regulatoryRiskLevel: text("regulatory_risk_level").notNull(), // Favorable, Neutral, Strict
  rankNationwide: integer("rank_nationwide").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 22. AI Recommendations
export const aiRecommendations = pgTable("ai_recommendations", {
  id: serial().primaryKey(),
  category: text("category").notNull(), // deal_prioritization, negotiation_tactic, buyer_matching, operational_bottleneck
  title: text("title").notNull(),
  recommendationText: text("recommendation_text").notNull(),
  impactScore: integer("impact_score").notNull(), // 0-100
  confidenceScore: integer("confidence_score").notNull(), // 0-100
  status: text("status").notNull().default("pending"), // pending, accepted, dismissed
  createdAt: timestamp("created_at").defaultNow(),
});

// 23. Audit Logs
export const auditLogs = pgTable("audit_logs", {
  id: serial().primaryKey(),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  userId: text("user_id").default("system_operator"),
  details: text("details").notNull(),
  timestamp: timestamp("timestamp").defaultNow(),
});
