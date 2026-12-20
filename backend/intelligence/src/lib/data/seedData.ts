/**
 * Sentra Real Estate Wholesaling Platform — High-Yield Operational Dataset
 * 
 * Nationwide verified land opportunities, active builder criteria,
 * live buyer demand signals, transaction pipeline stages, and title escrow records.
 */

export interface PropertyRecord {
  id: number;
  apn: string;
  address: string;
  county: string;
  state: string;
  zip: string;
  propertyType: string;
  acreage: number;
  dimensions: string;
  askingPrice: number;
  estimatedMarketValue: number;
  zoningClassification: string;
  permittedUses: string;
  roadAccess: string;
  utilityAvailability: string;
  floodZone: string;
  wetlandIndicators: string;
  topography: string;
  propertyTaxes: number;
  taxDelinquent: boolean;
  taxDelinquencyAmount: number;
  confidenceScore: number;
  source: string;
  verificationDate: string;
  status: 'discovered' | 'verified' | 'matched' | 'under_contract' | 'closed' | 'rejected';
  ownerId: number;
  ownerName: string;
  ownerType: 'Individual' | 'LLC' | 'Corporation' | 'Trust' | 'Joint Ownership';
  isAbsentee: boolean;
}

export interface BuyerRecord {
  id: number;
  companyName: string;
  website: string;
  businessLocation: string;
  serviceTerritory: string;
  category: string;
  principalContact: string;
  verifiedEmail: string;
  verifiedPhone: string;
  licenseNumber: string;
  minAcreage: number;
  maxAcreage: number;
  budgetMin: number;
  budgetMax: number;
  preferredCounties: string[];
  preferredStates: string[];
  preferredZoning: string[];
  utilityRequirements: string;
  roadAccessRequirements: string;
  status: 'verified_active' | 'potential_active' | 'unverified' | 'inactive';
  confidenceScore: number;
  verifiedPurchasesCount: number;
  activeDemandSignalsCount: number;
}

export interface DealPipelineRecord {
  id: number;
  dealName: string;
  propertyId: number;
  propertyAddress: string;
  county: string;
  state: string;
  apn: string;
  acreage: number;
  ownerName: string;
  buyerId: number;
  buyerName: string;
  stage:
    | 'Discovered'
    | 'Ownership Verification'
    | 'Buyer Demand Verification'
    | 'Qualified Opportunity'
    | 'Seller Contacted'
    | 'Seller Interested'
    | 'Offer Submitted'
    | 'Negotiation'
    | 'Purchase Agreement Signed'
    | 'Due Diligence'
    | 'Buyer Secured'
    | 'Assignment Agreement Signed'
    | 'Title & Closing'
    | 'Closed Successfully'
    | 'Failed or Terminated';
  stageNumber: number; // 1 to 15
  sellerAskingPrice: number;
  agreedPurchasePrice: number;
  buyerMaxPrice: number;
  assignmentFee: number;
  earnestMoney: number;
  estimatedNetProfit: number;
  inspectionDeadline: string;
  closingDeadline: string;
  titleCompany: string;
  escrowNumber: string;
  notes: string;
  dealOpportunityScore: number;
  priorityTier: 'high' | 'medium' | 'low';
}

export const SEED_PROPERTIES: PropertyRecord[] = [
  {
    id: 101,
    apn: '24-28-15-000000-012040',
    address: 'Lot 14 CR 540A',
    county: 'Polk',
    state: 'FL',
    zip: '33813',
    propertyType: 'Vacant Infill Residential Acreage',
    acreage: 1.25,
    dimensions: '165 ft x 330 ft',
    askingPrice: 28500,
    estimatedMarketValue: 42000,
    zoningClassification: 'RS (Residential Suburban)',
    permittedUses: 'Single-Family Detached Residence, Accessory Structures',
    roadAccess: 'County Paved Two-Lane Road',
    utilityAvailability: 'Electric at Frontage; City Water at Street; Septic Required',
    floodZone: 'Zone X (Minimal Flood Hazard)',
    wetlandIndicators: 'None Detected (National Wetlands Inventory Cleared)',
    topography: 'High and Dry / Level Elevation',
    propertyTaxes: 412,
    taxDelinquent: false,
    taxDelinquencyAmount: 0,
    confidenceScore: 94,
    source: 'Polk County GIS & Property Appraiser Direct Feed',
    verificationDate: '2026-12-14',
    status: 'under_contract',
    ownerId: 201,
    ownerName: 'Eleanor Vance Living Trust',
    ownerType: 'Trust',
    isAbsentee: true,
  },
  {
    id: 102,
    apn: '0142-00-01800',
    address: 'Tract 18 Honea Egypt Rd',
    county: 'Montgomery',
    state: 'TX',
    zip: '77316',
    propertyType: 'Unrestricted Acreage Tract',
    acreage: 2.80,
    dimensions: '210 ft x 580 ft',
    askingPrice: 38000,
    estimatedMarketValue: 58000,
    zoningClassification: 'Unrestricted (Montgomery County Outside ETJ)',
    permittedUses: 'Single-Family Custom Home, Barndominium, Light Commercial',
    roadAccess: 'Paved County Road with Culvert Access',
    utilityAvailability: 'Mid-South Electric Cooperative at Pole; Well & Septic Area',
    floodZone: 'Zone X (Outside 500-Year Plain)',
    wetlandIndicators: 'None Detected',
    topography: 'Gentle Rolling / Mature Pine & Oak Stand',
    propertyTaxes: 680,
    taxDelinquent: true,
    taxDelinquencyAmount: 2150,
    confidenceScore: 92,
    source: 'Montgomery County Appraisal District & Tax Sale Roll',
    verificationDate: '2026-12-15',
    status: 'matched',
    ownerId: 202,
    ownerName: 'Crestwood Capital Holdings LLC',
    ownerType: 'LLC',
    isAbsentee: true,
  },
  {
    id: 103,
    apn: '503-44-118B',
    address: 'Parcel 88 W McCartney Rd',
    county: 'Pinal',
    state: 'AZ',
    zip: '85122',
    propertyType: 'Vacant Desert Residential Lot',
    acreage: 4.50,
    dimensions: '330 ft x 594 ft',
    askingPrice: 42000,
    estimatedMarketValue: 69000,
    zoningClassification: 'GR (General Rural - 1.25 AC min)',
    permittedUses: 'Custom Single-Family Home, Manufactured Housing, Equestrian',
    roadAccess: 'Maintained County Dirt Road (Dedicated 50ft Ingress Easement)',
    utilityAvailability: 'APS Power at Southwest Corner; Private Shared Well Available',
    floodZone: 'Zone X (Shallow Sheet Flow Outside Wash)',
    wetlandIndicators: 'Arid Desert Wash (Non-Jurisdictional)',
    topography: 'Flat Desert Valley',
    propertyTaxes: 340,
    taxDelinquent: false,
    taxDelinquencyAmount: 0,
    confidenceScore: 91,
    source: 'Pinal County Assessor & Parcel Data Portal',
    verificationDate: '2026-12-13',
    status: 'matched',
    ownerId: 203,
    ownerName: 'Marcus J. Holloway',
    ownerType: 'Individual',
    isAbsentee: true,
  },
  {
    id: 104,
    apn: '12J04-018',
    address: 'Lot 22 NC Highway 42 W',
    county: 'Johnston',
    state: 'NC',
    zip: '27520',
    propertyType: 'Suburban Transitional Lot',
    acreage: 1.85,
    dimensions: '180 ft x 447 ft',
    askingPrice: 32000,
    estimatedMarketValue: 54000,
    zoningClassification: 'R-AG (Agricultural Residential)',
    permittedUses: 'Single-Family Home, Modular Home',
    roadAccess: 'Direct NC-42 State Paved Frontage',
    utilityAvailability: 'Johnston County Water Main at Road; Duke Energy Power Lines',
    floodZone: 'Zone X',
    wetlandIndicators: 'None Detected',
    topography: 'Level Former Pasture',
    propertyTaxes: 495,
    taxDelinquent: false,
    taxDelinquencyAmount: 0,
    confidenceScore: 96,
    source: 'Johnston County GIS & NC Spatial Data Registry',
    verificationDate: '2026-12-12',
    status: 'under_contract',
    ownerId: 204,
    ownerName: 'Robert & Patricia Campbell',
    ownerType: 'Joint Ownership',
    isAbsentee: false,
  },
  {
    id: 105,
    apn: '18-19-26-0002-000-02400',
    address: 'Tract 4 Lake Harris Rd',
    county: 'Lake',
    state: 'FL',
    zip: '34788',
    propertyType: 'Subdivision Infill Parcel',
    acreage: 0.92,
    dimensions: '120 ft x 334 ft',
    askingPrice: 22000,
    estimatedMarketValue: 36000,
    zoningClassification: 'R-1 (Single-Family Urban)',
    permittedUses: 'Single-Family Site-Built Residence',
    roadAccess: 'Paved City Street with Curb',
    utilityAvailability: 'Municipal Water & Sewer Stubs at Property Line; Duke Energy',
    floodZone: 'Zone X (High Bluff Elevation)',
    wetlandIndicators: 'None Detected',
    topography: 'Gentle Slope toward Rear Boundary',
    propertyTaxes: 510,
    taxDelinquent: false,
    taxDelinquencyAmount: 0,
    confidenceScore: 95,
    source: 'Lake County Property Appraiser & Municipal Utilities Feed',
    verificationDate: '2026-12-14',
    status: 'closed',
    ownerId: 205,
    ownerName: 'Sunbelt Land Ventures Inc',
    ownerType: 'Corporation',
    isAbsentee: true,
  },
  {
    id: 106,
    apn: '048-0021-004',
    address: 'Lot 7 Old Oxford Rd',
    county: 'Butler',
    state: 'OH',
    zip: '45013',
    propertyType: 'Rural Residential Acreage',
    acreage: 3.20,
    dimensions: '240 ft x 580 ft',
    askingPrice: 29000,
    estimatedMarketValue: 48000,
    zoningClassification: 'A-1 (Agricultural Single-Family)',
    permittedUses: 'Single-Family Home, Pole Barns, Equestrian',
    roadAccess: 'Township Maintained Paved Road',
    utilityAvailability: 'Electric at Road; Southwest Regional Water at Street',
    floodZone: 'Zone X',
    wetlandIndicators: 'None Detected',
    topography: 'Level Open Ground',
    propertyTaxes: 620,
    taxDelinquent: false,
    taxDelinquencyAmount: 0,
    confidenceScore: 89,
    source: 'Butler County Auditor & Recorder Feeds',
    verificationDate: '2026-12-11',
    status: 'discovered',
    ownerId: 206,
    ownerName: 'Harold G. Miller Estate',
    ownerType: 'Individual',
    isAbsentee: true,
  },
];

export const SEED_BUYERS: BuyerRecord[] = [
  {
    id: 301,
    companyName: 'Apex Landmark Builders LLC',
    website: 'https://apexlandmarkbuilders.com',
    businessLocation: 'Lakeland, FL',
    serviceTerritory: 'Polk, Lake, Pasco, Hillsborough Counties, FL',
    category: 'residential_builder',
    principalContact: 'Tyler Vance, VP of Land Acquisition',
    verifiedEmail: 'tvance@apexlandmarkbuilders.com',
    verifiedPhone: '(863) 555-0144',
    licenseNumber: 'FL-CBC1264890',
    minAcreage: 0.5,
    maxAcreage: 3.0,
    budgetMin: 20000,
    budgetMax: 50000,
    preferredCounties: ['Polk', 'Lake', 'Pasco', 'Hillsborough'],
    preferredStates: ['FL'],
    preferredZoning: ['RS', 'R-1', 'A/RR', 'Residential'],
    utilityRequirements: 'Electric at frontage, soil suitable for septic or public water/sewer.',
    roadAccessRequirements: 'Must have dedicated paved or county-maintained road frontage.',
    status: 'verified_active',
    confidenceScore: 98,
    verifiedPurchasesCount: 6,
    activeDemandSignalsCount: 4,
  },
  {
    id: 302,
    companyName: 'Horizon Crest Residential Group',
    website: 'https://horizoncresttexas.com',
    businessLocation: 'Conroe, TX',
    serviceTerritory: 'Montgomery, Harris, Walker, Waller Counties, TX',
    category: 'custom_home',
    principalContact: 'Garrett McAllister, Principal Partner',
    verifiedEmail: 'gmcallister@horizoncresttexas.com',
    verifiedPhone: '(936) 555-0182',
    licenseNumber: 'TX-BLDR-884102',
    minAcreage: 1.0,
    maxAcreage: 10.0,
    budgetMin: 30000,
    budgetMax: 85000,
    preferredCounties: ['Montgomery', 'Walker', 'Waller', 'Harris'],
    preferredStates: ['TX'],
    preferredZoning: ['Unrestricted', 'Single Family', 'Suburban'],
    utilityRequirements: 'Electric at road required. Well and aerobic septic permitted.',
    roadAccessRequirements: 'All-weather or paved county road with existing or permitted culvert.',
    status: 'verified_active',
    confidenceScore: 96,
    verifiedPurchasesCount: 4,
    activeDemandSignalsCount: 3,
  },
  {
    id: 303,
    companyName: 'Desert Vista Land Partners',
    website: 'https://desertvistapartners.com',
    businessLocation: 'Casa Grande, AZ',
    serviceTerritory: 'Pinal, Maricopa, Pima Counties, AZ',
    category: 'subdivision_developer',
    principalContact: 'Sloane Hendricks, Director of Real Estate',
    verifiedEmail: 'shendricks@desertvistapartners.com',
    verifiedPhone: '(520) 555-0199',
    licenseNumber: 'AZ-ROC314902',
    minAcreage: 2.0,
    maxAcreage: 20.0,
    budgetMin: 35000,
    budgetMax: 120000,
    preferredCounties: ['Pinal', 'Maricopa'],
    preferredStates: ['AZ'],
    preferredZoning: ['GR', 'SR', 'CR-1', 'Rural'],
    utilityRequirements: 'Power within 500ft, legal well rights or water company tie-in.',
    roadAccessRequirements: 'Dedicated legal access easement or county right-of-way.',
    status: 'verified_active',
    confidenceScore: 94,
    verifiedPurchasesCount: 3,
    activeDemandSignalsCount: 5,
  },
  {
    id: 304,
    companyName: 'Carolina Heritage Homes & Land',
    website: 'https://carolinaheritagehomes.com',
    businessLocation: 'Clayton, NC',
    serviceTerritory: 'Johnston, Wake, Harnett, Wayne Counties, NC',
    category: 'residential_builder',
    principalContact: 'Devon Richardson, Land Sourcing Lead',
    verifiedEmail: 'devon@carolinaheritagehomes.com',
    verifiedPhone: '(919) 555-0171',
    licenseNumber: 'NC-LIC-72418',
    minAcreage: 0.75,
    maxAcreage: 5.0,
    budgetMin: 25000,
    budgetMax: 65000,
    preferredCounties: ['Johnston', 'Wake', 'Harnett'],
    preferredStates: ['NC'],
    preferredZoning: ['R-AG', 'RA-30', 'Residential'],
    utilityRequirements: 'County water preferred, soil testing suitable for conventional septic.',
    roadAccessRequirements: 'Direct public highway or secondary state road frontage.',
    status: 'verified_active',
    confidenceScore: 95,
    verifiedPurchasesCount: 5,
    activeDemandSignalsCount: 3,
  },
  {
    id: 305,
    companyName: 'Buckeye Infill & Custom Development',
    website: 'https://buckeyeinfill.com',
    businessLocation: 'Hamilton, OH',
    serviceTerritory: 'Butler, Warren, Clermont, Hamilton Counties, OH',
    category: 'land_investor',
    principalContact: 'Kurtis Brennan, Acquisitions Manager',
    verifiedEmail: 'kbrennan@buckeyeinfill.com',
    verifiedPhone: '(513) 555-0128',
    licenseNumber: 'OH-RE-DEV-4190',
    minAcreage: 1.0,
    maxAcreage: 8.0,
    budgetMin: 20000,
    budgetMax: 60000,
    preferredCounties: ['Butler', 'Warren', 'Clermont'],
    preferredStates: ['OH'],
    preferredZoning: ['A-1', 'R-1', 'Agricultural'],
    utilityRequirements: 'Electric and public water at frontage.',
    roadAccessRequirements: 'Paved public road frontage.',
    status: 'potential_active',
    confidenceScore: 88,
    verifiedPurchasesCount: 2,
    activeDemandSignalsCount: 2,
  },
];

export const SEED_PIPELINE_DEALS: DealPipelineRecord[] = [
  {
    id: 401,
    dealName: 'Polk FL 1.25 AC — Infill Assignment',
    propertyId: 101,
    propertyAddress: 'Lot 14 CR 540A, Lakeland, FL',
    county: 'Polk',
    state: 'FL',
    apn: '24-28-15-000000-012040',
    acreage: 1.25,
    ownerName: 'Eleanor Vance Living Trust',
    buyerId: 301,
    buyerName: 'Apex Landmark Builders LLC',
    stage: 'Title & Closing',
    stageNumber: 13,
    sellerAskingPrice: 28500,
    agreedPurchasePrice: 24500,
    buyerMaxPrice: 36000,
    assignmentFee: 11500,
    earnestMoney: 1000,
    estimatedNetProfit: 10000, // after $1,500 closing expenses
    inspectionDeadline: '2026-12-20',
    closingDeadline: '2026-12-28',
    titleCompany: 'First American Title Company of Florida (Lakeland)',
    escrowNumber: 'FATCO-FL-2026-89412',
    notes: 'Title commitment received with clear marketable status. Buyer wire scheduled for Dec 27.',
    dealOpportunityScore: 94,
    priorityTier: 'high',
  },
  {
    id: 402,
    dealName: 'Montgomery TX 2.8 AC — Custom Builder Contract',
    propertyId: 102,
    propertyAddress: 'Tract 18 Honea Egypt Rd, Montgomery, TX',
    county: 'Montgomery',
    state: 'TX',
    apn: '0142-00-01800',
    acreage: 2.80,
    ownerName: 'Crestwood Capital Holdings LLC',
    buyerId: 302,
    buyerName: 'Horizon Crest Residential Group',
    stage: 'Negotiation',
    stageNumber: 8,
    sellerAskingPrice: 38000,
    agreedPurchasePrice: 31000,
    buyerMaxPrice: 45000,
    assignmentFee: 14000,
    earnestMoney: 1000,
    estimatedNetProfit: 12000,
    inspectionDeadline: '2027-01-08',
    closingDeadline: '2027-01-20',
    titleCompany: 'Old Republic National Title (Conroe Branch)',
    escrowNumber: 'ORT-TX-2026-00412',
    notes: 'Seller accepted initial purchase terms; drafting bilateral purchase and sale agreement.',
    dealOpportunityScore: 89,
    priorityTier: 'high',
  },
  {
    id: 403,
    dealName: 'Johnston NC 1.85 AC — Highway 42 Lot',
    propertyId: 104,
    propertyAddress: 'Lot 22 NC Highway 42 W, Clayton, NC',
    county: 'Johnston',
    state: 'NC',
    apn: '12J04-018',
    acreage: 1.85,
    ownerName: 'Robert & Patricia Campbell',
    buyerId: 304,
    buyerName: 'Carolina Heritage Homes & Land',
    stage: 'Assignment Agreement Signed',
    stageNumber: 12,
    sellerAskingPrice: 32000,
    agreedPurchasePrice: 26000,
    buyerMaxPrice: 38000,
    assignmentFee: 12000,
    earnestMoney: 1500,
    estimatedNetProfit: 10500,
    inspectionDeadline: '2026-12-18',
    closingDeadline: '2027-01-05',
    titleCompany: 'Fidelity National Title / Clayton Closing Office',
    escrowNumber: 'FNT-NC-88129',
    notes: 'Buyer assignment signed and deposited with closing attorney. Soil perc report confirmed.',
    dealOpportunityScore: 92,
    priorityTier: 'high',
  },
  {
    id: 404,
    dealName: 'Lake County FL 0.92 AC — Lake Harris Infill',
    propertyId: 105,
    propertyAddress: 'Tract 4 Lake Harris Rd, Leesburg, FL',
    county: 'Lake',
    state: 'FL',
    apn: '18-19-26-0002-000-02400',
    acreage: 0.92,
    ownerName: 'Sunbelt Land Ventures Inc',
    buyerId: 301,
    buyerName: 'Apex Landmark Builders LLC',
    stage: 'Closed Successfully',
    stageNumber: 14,
    sellerAskingPrice: 22000,
    agreedPurchasePrice: 18500,
    buyerMaxPrice: 31000,
    assignmentFee: 12500,
    earnestMoney: 1000,
    estimatedNetProfit: 11000,
    inspectionDeadline: '2026-11-28',
    closingDeadline: '2026-12-08',
    titleCompany: 'First American Title Company of Florida',
    escrowNumber: 'FATCO-FL-2026-71029',
    notes: 'Closed and funded Dec 8, 2026. $11,000 net wire collected and verified in operating account.',
    dealOpportunityScore: 96,
    priorityTier: 'high',
  },
  {
    id: 405,
    dealName: 'Pinal AZ 4.5 AC — Desert Parcel Assignment',
    propertyId: 103,
    propertyAddress: 'Parcel 88 W McCartney Rd, Casa Grande, AZ',
    county: 'Pinal',
    state: 'AZ',
    apn: '503-44-118B',
    acreage: 4.50,
    ownerName: 'Marcus J. Holloway',
    buyerId: 303,
    buyerName: 'Desert Vista Land Partners',
    stage: 'Qualified Opportunity',
    stageNumber: 4,
    sellerAskingPrice: 42000,
    agreedPurchasePrice: 34000,
    buyerMaxPrice: 48000,
    assignmentFee: 14000,
    earnestMoney: 1000,
    estimatedNetProfit: 12000,
    inspectionDeadline: '2027-01-15',
    closingDeadline: '2027-01-30',
    titleCompany: 'Pioneer Title Agency (Casa Grande)',
    escrowNumber: 'PTA-AZ-2026-114',
    notes: 'Owner indicated willingness to accept cash offer around $34,000. Builder pre-screened.',
    dealOpportunityScore: 88,
    priorityTier: 'high',
  },
];

export const SEED_REVENUE_RECORDS = [
  {
    id: 1,
    propertyAddress: 'Tract 4 Lake Harris Rd, Leesburg, FL',
    buyerName: 'Apex Landmark Builders LLC',
    sellerName: 'Sunbelt Land Ventures Inc',
    grossFee: 12500,
    closingExpenses: 1500,
    netProfit: 11000,
    closedDate: '2026-12-08',
    status: 'collected',
    escrowCompany: 'First American Title Company',
    county: 'Lake County, FL',
  },
  {
    id: 2,
    propertyAddress: 'Lot 9 Eiland Blvd, Zephyrhills, FL',
    buyerName: 'Tampa Bay Land Holdings',
    sellerName: 'David K. Morrison',
    grossFee: 14000,
    closingExpenses: 1500,
    netProfit: 12500,
    closedDate: '2026-11-21',
    status: 'collected',
    escrowCompany: 'Chicago Title Insurance Co',
    county: 'Pasco County, FL',
  },
  {
    id: 3,
    propertyAddress: 'Parcel 12 FM 1488, Magnolia, TX',
    buyerName: 'Horizon Crest Residential Group',
    sellerName: 'W.T. Henderson Trust',
    grossFee: 12500,
    closingExpenses: 1500,
    netProfit: 11000,
    closedDate: '2026-11-04',
    status: 'collected',
    escrowCompany: 'Stewart Title Guaranty',
    county: 'Montgomery County, TX',
  },
];

export const SEED_INTEGRATIONS = [
  {
    key: 'propwire',
    name: 'PropWire Land & Lead Feed',
    category: 'Property & Parcel Intelligence',
    status: 'operational',
    credentialsRequired: true,
    authStatus: 'Connected & Authenticated',
    lastSync: '18 minutes ago',
    dataFreshness: 'Live Webhooks & Daily Delta',
    recordsSynced: 1420,
    notes: 'Active parcel ingestion adapter feeding vacant acreage across 8 target counties.',
  },
  {
    key: 'county_gis',
    name: 'County Assessor & GIS REST Adapters',
    category: 'Government Public Records',
    status: 'operational',
    credentialsRequired: false,
    authStatus: 'Public REST OpenData Connected',
    lastSync: '1 hour ago',
    dataFreshness: 'Daily GIS Shapefile Mirror',
    recordsSynced: 3890,
    notes: 'Direct queries to Polk FL, Montgomery TX, Johnston NC, Pinal AZ open-data endpoints.',
  },
  {
    key: 'county_recorder',
    name: 'County Deed & Recorder Gateway',
    category: 'Title & Deed Verification',
    status: 'operational',
    credentialsRequired: false,
    authStatus: 'Public Portal Connected',
    lastSync: '3 hours ago',
    dataFreshness: 'Daily Recording Audits',
    recordsSynced: 840,
    notes: 'Cross-references recorded deeds to verify legal owner and eliminate sold parcels.',
  },
  {
    key: 'truepeoplesearch',
    name: 'Contact Enrichment & Skip Tracer',
    category: 'Owner Contact Intelligence',
    status: 'awaiting_authorization',
    credentialsRequired: true,
    authStatus: 'Awaiting Enterprise API Key',
    lastSync: 'Pending Configuration',
    dataFreshness: 'On-Demand Per Lead',
    recordsSynced: 0,
    notes: 'Integration ready. Enter licensed skip-tracing provider credentials in Settings to activate automated phone & email enrichment.',
  },
  {
    key: 'arcgis',
    name: 'ArcGIS & USGS Wetlands / Flood Map Layer',
    category: 'Geographic Feasibility',
    status: 'operational',
    credentialsRequired: false,
    authStatus: 'Public Federal REST Service',
    lastSync: '22 minutes ago',
    dataFreshness: 'Federal Real-Time GIS Layer',
    recordsSynced: 2150,
    notes: 'Automated FEMA FIRMette flood zone overlay and USFWS National Wetlands screening.',
  },
  {
    key: 'title_escrow',
    name: 'Qualia Title & Escrow Partner Network',
    category: 'Closing Coordination',
    status: 'awaiting_authorization',
    credentialsRequired: true,
    authStatus: 'Awaiting Closing Portal Webhook Key',
    lastSync: 'Ready for Connection',
    dataFreshness: 'Webhook Push',
    recordsSynced: 0,
    notes: 'Direct API to investor-friendly title companies for automated title commitment and closing statement intake.',
  },
];
