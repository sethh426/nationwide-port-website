CREATE TABLE "ai_recommendations" (
	"id" serial PRIMARY KEY,
	"category" text NOT NULL,
	"title" text NOT NULL,
	"recommendation_text" text NOT NULL,
	"impact_score" integer NOT NULL,
	"confidence_score" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" serial PRIMARY KEY,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" integer,
	"user_id" text DEFAULT 'system_operator',
	"details" text NOT NULL,
	"timestamp" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "automation_jobs" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"frequency" text NOT NULL,
	"category" text NOT NULL,
	"status" text DEFAULT 'idle' NOT NULL,
	"last_run_at" timestamp,
	"next_run_at" timestamp,
	"records_processed" integer DEFAULT 0,
	"error_details" text,
	"is_enabled" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "automation_logs" (
	"id" serial PRIMARY KEY,
	"job_id" integer,
	"job_name" text NOT NULL,
	"execution_time_ms" integer NOT NULL,
	"status" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "buyer_criteria" (
	"id" serial PRIMARY KEY,
	"buyer_id" integer NOT NULL,
	"preferred_counties" text NOT NULL,
	"preferred_states" text NOT NULL,
	"preferred_zoning" text NOT NULL,
	"utility_requirements" text DEFAULT 'Electric at lot or nearby; Septic/Sewer capable',
	"road_access_requirements" text DEFAULT 'Direct paved or maintained road access required',
	"max_acquisition_price" integer NOT NULL,
	"typical_parcel_size" text DEFAULT '0.5 - 5 Acres',
	"notes" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "buyer_demand_signals" (
	"id" serial PRIMARY KEY,
	"buyer_id" integer NOT NULL,
	"signal_type" text NOT NULL,
	"source" text NOT NULL,
	"signal_date" timestamp DEFAULT now(),
	"description" text NOT NULL,
	"county" text NOT NULL,
	"state" text NOT NULL,
	"confidence_level" text DEFAULT 'Verified',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "buyer_leads" (
	"id" serial PRIMARY KEY,
	"buyer_id" integer NOT NULL,
	"opportunity_id" integer,
	"stage" text DEFAULT 'new' NOT NULL,
	"interest_level" text DEFAULT 'medium',
	"max_willing_price" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "buyers" (
	"id" serial PRIMARY KEY,
	"company_name" text NOT NULL,
	"website" text,
	"business_location" text NOT NULL,
	"service_territory" text NOT NULL,
	"category" text NOT NULL,
	"principal_contact" text NOT NULL,
	"verified_email" text,
	"verified_phone" text,
	"license_number" text,
	"min_acreage" numeric(8,2) DEFAULT '0.25',
	"max_acreage" numeric(8,2) DEFAULT '10.00',
	"budget_min" integer DEFAULT 20000,
	"budget_max" integer DEFAULT 150000,
	"status" text DEFAULT 'verified_active' NOT NULL,
	"confidence_score" integer DEFAULT 90,
	"verified_purchases_count" integer DEFAULT 0,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "closing_records" (
	"id" serial PRIMARY KEY,
	"contract_id" integer NOT NULL,
	"opportunity_id" integer NOT NULL,
	"title_company_id" integer,
	"escrow_number" text,
	"title_officer_name" text,
	"title_commitment_status" text DEFAULT 'ordered',
	"lien_review_status" text DEFAULT 'pending',
	"earnest_money_received" boolean DEFAULT false,
	"closing_date_scheduled" timestamp,
	"closing_date_actual" timestamp,
	"gross_assignment_fee" integer NOT NULL,
	"closing_expenses" integer DEFAULT 1200,
	"net_realized_revenue" integer NOT NULL,
	"closing_status" text DEFAULT 'pending_escrow' NOT NULL,
	"closing_statement_url" text,
	"notes" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "communications" (
	"id" serial PRIMARY KEY,
	"lead_type" text NOT NULL,
	"lead_id" integer NOT NULL,
	"recipient_name" text NOT NULL,
	"recipient_address" text NOT NULL,
	"channel" text DEFAULT 'email' NOT NULL,
	"direction" text DEFAULT 'outbound' NOT NULL,
	"subject" text NOT NULL,
	"message_body" text NOT NULL,
	"requires_approval" boolean DEFAULT true,
	"status" text DEFAULT 'draft' NOT NULL,
	"sent_at" timestamp,
	"response_received" boolean DEFAULT false,
	"response_summary" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "compliance_rules" (
	"id" serial PRIMARY KEY,
	"state" text NOT NULL UNIQUE,
	"wholesaling_permitted" boolean DEFAULT true,
	"licensing_required" boolean DEFAULT false,
	"assignment_disclosure_mandatory" boolean DEFAULT true,
	"required_disclosures_text" text NOT NULL,
	"earnest_money_rule" text,
	"double_closing_considerations" text,
	"advertising_restrictions" text,
	"last_legal_review_date" timestamp DEFAULT now(),
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "contracts" (
	"id" serial PRIMARY KEY,
	"opportunity_id" integer NOT NULL,
	"contract_type" text NOT NULL,
	"property_id" integer NOT NULL,
	"buyer_id" integer,
	"seller_name" text NOT NULL,
	"purchase_price" integer NOT NULL,
	"assignment_fee" integer DEFAULT 0,
	"earnest_money_amount" integer DEFAULT 1000,
	"effective_date" timestamp,
	"inspection_deadline" timestamp,
	"closing_deadline" timestamp,
	"assignment_provisions_allowed" boolean DEFAULT true,
	"status" text DEFAULT 'draft' NOT NULL,
	"document_url" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "integration_connections" (
	"id" serial PRIMARY KEY,
	"provider_key" text NOT NULL UNIQUE,
	"provider_name" text NOT NULL,
	"category" text NOT NULL,
	"status" text DEFAULT 'operational' NOT NULL,
	"credentials_required" boolean DEFAULT false,
	"last_sync_at" timestamp DEFAULT now(),
	"data_freshness" text DEFAULT 'Real-time / Daily sync',
	"records_synced_count" integer DEFAULT 0,
	"notes" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "market_intelligence" (
	"id" serial PRIMARY KEY,
	"state" text NOT NULL,
	"county" text NOT NULL,
	"market_opportunity_score" integer NOT NULL,
	"active_builder_demand_level" text NOT NULL,
	"median_land_price" integer NOT NULL,
	"recent_sales_volume" integer NOT NULL,
	"new_construction_permits" integer NOT NULL,
	"permit_trend" text NOT NULL,
	"competition_level" text NOT NULL,
	"regulatory_risk_level" text NOT NULL,
	"rank_nationwide" integer NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "offers" (
	"id" serial PRIMARY KEY,
	"opportunity_id" integer NOT NULL,
	"property_id" integer NOT NULL,
	"buyer_id" integer,
	"offer_type" text NOT NULL,
	"offer_amount" integer NOT NULL,
	"earnest_money" integer DEFAULT 500 NOT NULL,
	"inspection_period_days" integer DEFAULT 21 NOT NULL,
	"closing_days" integer DEFAULT 30 NOT NULL,
	"contingencies" text DEFAULT 'Clear marketable title, verification of buildability & zoning compliance, perc/soil feasibility, road access verification',
	"status" text DEFAULT 'draft' NOT NULL,
	"submitted_at" timestamp,
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "opportunities" (
	"id" serial PRIMARY KEY,
	"property_id" integer NOT NULL,
	"matched_buyer_id" integer,
	"asking_price" integer NOT NULL,
	"estimated_market_value" integer NOT NULL,
	"builder_max_price" integer NOT NULL,
	"estimated_acquisition_price" integer NOT NULL,
	"target_assignment_fee" integer NOT NULL,
	"estimated_closing_costs" integer DEFAULT 1500 NOT NULL,
	"estimated_due_diligence" integer DEFAULT 500 NOT NULL,
	"estimated_net_profit" integer NOT NULL,
	"maximum_allowable_offer" integer NOT NULL,
	"deal_opportunity_score" integer DEFAULT 82 NOT NULL,
	"priority_tier" text DEFAULT 'high' NOT NULL,
	"rejection_reason" text,
	"notes" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "owner_contacts" (
	"id" serial PRIMARY KEY,
	"owner_id" integer NOT NULL,
	"contact_type" text NOT NULL,
	"contact_value" text NOT NULL,
	"source" text NOT NULL,
	"verification_method" text DEFAULT 'Automated Line Verification & Public Directory Match',
	"verification_date" timestamp DEFAULT now(),
	"confidence_level" text DEFAULT 'High',
	"permissible_contact_status" text DEFAULT 'Permissible Commercial / B2B Outreach',
	"do_not_contact" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "owners" (
	"id" serial PRIMARY KEY,
	"property_id" integer,
	"name" text NOT NULL,
	"entity_type" text DEFAULT 'Individual' NOT NULL,
	"mailing_address" text,
	"mailing_city" text,
	"mailing_state" text,
	"mailing_zip" text,
	"multiple_parcels_count" integer DEFAULT 1,
	"is_absentee_owner" boolean DEFAULT true,
	"confidence_score" integer DEFAULT 85,
	"verified" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "properties" (
	"id" serial PRIMARY KEY,
	"apn" text NOT NULL,
	"address" text NOT NULL,
	"county" text NOT NULL,
	"state" text NOT NULL,
	"zip" text,
	"property_type" text DEFAULT 'Vacant Residential Land' NOT NULL,
	"acreage" numeric(10,2) NOT NULL,
	"dimensions" text,
	"asking_price" integer NOT NULL,
	"estimated_market_value" integer NOT NULL,
	"zoning_classification" text,
	"permitted_uses" text,
	"road_access" text DEFAULT 'Paved Road',
	"utility_availability" text DEFAULT 'Electric at street; Well/Septic required',
	"flood_zone" text DEFAULT 'Zone X (Minimal Flood Hazard)',
	"wetland_indicators" text DEFAULT 'None Detected',
	"topography" text DEFAULT 'Level / Gentle Slope',
	"property_taxes" integer DEFAULT 0,
	"tax_delinquent" boolean DEFAULT false,
	"tax_delinquency_amount" integer DEFAULT 0,
	"confidence_score" integer DEFAULT 85 NOT NULL,
	"source" text DEFAULT 'County Assessor & GIS Feeds' NOT NULL,
	"verification_date" timestamp DEFAULT now(),
	"status" text DEFAULT 'discovered' NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "property_buyer_matches" (
	"id" serial PRIMARY KEY,
	"property_id" integer NOT NULL,
	"buyer_id" integer NOT NULL,
	"overall_score" integer NOT NULL,
	"location_score" integer NOT NULL,
	"zoning_score" integer NOT NULL,
	"price_score" integer NOT NULL,
	"parcel_size_score" integer NOT NULL,
	"access_utility_score" integer NOT NULL,
	"feasibility_score" integer NOT NULL,
	"confidence_score" integer NOT NULL,
	"explanation" text NOT NULL,
	"status" text DEFAULT 'suggested' NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "revenue_records" (
	"id" serial PRIMARY KEY,
	"closing_record_id" integer,
	"opportunity_id" integer NOT NULL,
	"property_address" text NOT NULL,
	"buyer_name" text NOT NULL,
	"seller_name" text NOT NULL,
	"transaction_type" text DEFAULT 'assignment' NOT NULL,
	"gross_fee" integer NOT NULL,
	"deductions" integer DEFAULT 0,
	"net_profit" integer NOT NULL,
	"distribution_date" timestamp DEFAULT now(),
	"status" text DEFAULT 'collected' NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "seller_leads" (
	"id" serial PRIMARY KEY,
	"property_id" integer NOT NULL,
	"owner_id" integer NOT NULL,
	"stage" text DEFAULT 'discovered' NOT NULL,
	"seller_category" text DEFAULT 'open_to_offers' NOT NULL,
	"target_offer_price" integer,
	"last_contact_date" timestamp,
	"next_follow_up_date" timestamp,
	"notes" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "title_companies" (
	"id" serial PRIMARY KEY,
	"company_name" text NOT NULL,
	"contact_name" text NOT NULL,
	"contact_email" text NOT NULL,
	"contact_phone" text NOT NULL,
	"address" text NOT NULL,
	"state" text NOT NULL,
	"county" text NOT NULL,
	"is_investor_friendly" boolean DEFAULT true,
	"average_closing_days" integer DEFAULT 21,
	"rating" numeric(3,1) DEFAULT '4.9',
	"notes" text,
	"created_at" timestamp DEFAULT now()
);
