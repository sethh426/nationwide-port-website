/**
 * Sentra Land Discovery Engine & Multi-Source Adapters
 * 
 * Ingests and normalizes raw parcel opportunities from public records,
 * county assessor portals, GIS shapefiles, tax delinquency rolls, and property feeds.
 */

export interface RawParcelRecord {
  apn: string;
  address: string;
  county: string;
  state: string;
  zip?: string;
  acreage: number;
  dimensions?: string;
  askingPrice?: number;
  estimatedMarketValue: number;
  zoningClassification?: string;
  permittedUses?: string;
  roadAccess?: string;
  utilityAvailability?: string;
  floodZone?: string;
  wetlandIndicators?: string;
  propertyTaxes?: number;
  taxDelinquent?: boolean;
  taxDelinquencyAmount?: number;
  source: string;
  rawSourceUrl?: string;
}

export interface IngestionResult {
  isDuplicate: boolean;
  normalizedParcel: RawParcelRecord;
  confidenceScore: number;
  buildabilityPrecheck: {
    status: 'passed' | 'caution' | 'failed';
    notes: string[];
  };
}

export class DiscoverySourceAdapter {
  readonly adapterName: string;

  constructor(adapterName: string) {
    this.adapterName = adapterName;
  }

  processRecord(raw: RawParcelRecord, existingApns: Set<string>): IngestionResult {
    const key = `${raw.state}-${raw.county}-${raw.apn}`.toLowerCase().replace(/[^a-z0-9]/g, '');
    const isDuplicate = existingApns.has(key);

    // Initial buildability precheck
    const notes: string[] = [];
    let status: 'passed' | 'caution' | 'failed' = 'passed';

    if (raw.acreage < 0.2) {
      notes.push('Parcel acreage < 0.2 ac may not support modern residential setback requirements.');
      status = 'caution';
    }

    if (raw.roadAccess && raw.roadAccess.toLowerCase().includes('landlocked')) {
      notes.push('Flagged as landlocked or non-dedicated access.');
      status = 'failed';
    }

    if (raw.floodZone && (raw.floodZone.includes('Zone A') || raw.floodZone.includes('Zone V') || raw.floodZone.includes('Floodway'))) {
      notes.push('Critical floodway or high-hazard zone designated.');
      status = 'caution';
    }

    if (raw.taxDelinquent && (raw.taxDelinquencyAmount || 0) > 10000) {
      notes.push(`High tax delinquency: $${(raw.taxDelinquencyAmount || 0).toLocaleString()} lien pending.`);
    }

    // Calculate source-specific confidence score
    let confidence = 85;
    if (this.adapterName.includes('Assessor') || this.adapterName.includes('GIS')) {
      confidence = 95;
    } else if (this.adapterName.includes('PropWire') || this.adapterName.includes('Tax Sale')) {
      confidence = 90;
    } else if (this.adapterName.includes('Public Feed')) {
      confidence = 75;
    }

    return {
      isDuplicate,
      normalizedParcel: {
        ...raw,
        source: this.adapterName,
      },
      confidenceScore: confidence,
      buildabilityPrecheck: {
        status,
        notes: notes.length > 0 ? notes : ['No immediate buildability or title hazards detected on primary screening.'],
      },
    };
  }
}

export const DISCOVERY_ADAPTERS = [
  new DiscoverySourceAdapter('County Assessor & GIS Parcels'),
  new DiscoverySourceAdapter('County Tax Delinquency & Surplus Land Rolls'),
  new DiscoverySourceAdapter('PropWire Verified Parcel Feeds'),
  new DiscoverySourceAdapter('Public Listing & Vacant Land Feeds'),
  new DiscoverySourceAdapter('Municipal Planning & Zoning Surplus Portals'),
];
