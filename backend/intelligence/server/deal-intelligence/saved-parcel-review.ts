import {
  adaptProperty,
  type DiscoveryPropertyV1,
} from "./property-data-adapter.js";
import { floridaParcel, floridaSales } from "./florida-market.js";
import { unifiedReview } from "./unified-review.js";
import { cadastralArea } from "./parcel-area.js";
import type { ParcelGeometry } from "./hazard-qualification.js";
import type { HazardSource } from "./hazard-screen.js";
import type { Scenario } from "./economics.js";
import type { BuyerCriteriaEvidence } from "./acquisition-review.js";
import type { Subject, LandSale } from "./valuation.js";
export interface SavedPairEvidence {
  scenario: Scenario;
  criteria: BuyerCriteriaEvidence | null;
  offerResolved: boolean;
  market?: { subject: Subject; sales: readonly LandSale[] };
}
const endpoint =
  "https://gisdata.in.gov/server/rest/services/Hosted/Parcel_Boundaries_of_Indiana_2025/FeatureServer/0/query";
export async function reviewSavedParcel(
  property: DiscoveryPropertyV1,
  enabled: ReadonlySet<HazardSource>,
  fetcher: typeof fetch = fetch,
  pair?: SavedPairEvidence,
) {
  const asOf = new Date().toISOString();
  let geometry: ParcelGeometry | null = null,
    sourceUrl: string | null = null;
  let geometryStatus = "unsupported";
  if (
    property.state === "IN" &&
    /^18\d{3}$/.test(property.jurisdictionId) &&
    /^[0-9]{18}$/.test(property.assessmentId)
  ) {
    geometryStatus = "unavailable";
    try {
      const url = new URL(endpoint);
      url.search = new URLSearchParams({
        f: "json",
        where:
          "county_fips = '" +
          property.jurisdictionId +
          "' AND state_parcel_id = '" +
          property.assessmentId +
          "'",
        outFields: "state_parcel_id,county_fips",
        returnGeometry: "true",
        outSR: "4326",
        resultRecordCount: "2",
      }).toString();
      const response = await fetcher(url, {
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok || !response.body)
        throw Error("Cadastral source unavailable");
      const reader = response.body.getReader();
      let size = 0;
      const chunks: Uint8Array[] = [];
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 1000000) throw Error("Geometry size limit");
          chunks.push(value);
        }
      } finally {
        await reader.cancel();
      }
      const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      const row = data.features?.[0];
      if (
        data.error ||
        data.exceededTransferLimit ||
        data.features?.length !== 1 ||
        row.attributes?.state_parcel_id !== property.assessmentId ||
        String(row.attributes?.county_fips) !== property.jurisdictionId ||
        !Array.isArray(row.geometry?.rings)
      )
        throw Error("Ambiguous or mismatched geometry");
      const candidate: ParcelGeometry = {
        parcelId: property.candidateId,
        geometry: { kind: "parcel", rings: row.geometry.rings },
      };
      if (!cadastralArea(candidate.geometry)) throw Error("Invalid area");
      geometry = candidate;
      sourceUrl = url.href;
      geometryStatus = "reported";
    } catch {
      /* Failed source is not negative hazard evidence. */
    }
  }
  let vintage = geometry ? "2025" : null;
  let market: Awaited<ReturnType<typeof floridaSales>> | null = null;
  let marketFailure: string | null = null;
  if (property.state === "FL") {
    geometryStatus = "unavailable";
    try {
      const parcel = await floridaParcel(property, fetcher);
      geometry = { parcelId: property.candidateId, geometry: parcel.geometry };
      sourceUrl = parcel.sourceUrl;
      geometryStatus = "reported";
      vintage = String(parcel.vintage);
      property = {
        ...property,
        acreage: {
          status: "reported",
          value: parcel.ft / 43560,
          sourceUrl,
          retrievedAt: parcel.retrievedAt,
        },
      };
      try {
        if (!pair?.market) market = await floridaSales(property, parcel, fetcher);
      } catch {
        marketFailure =
          "Neighborhood records unavailable, incomplete or outside supported lot criteria";
      }
    } catch {
      marketFailure = "Florida parcel or land area could not be verified";
    }
  }
  const retrievedAt = new Date().toISOString();
  const area = geometry ? cadastralArea(geometry.geometry) : null;
  const qualification = adaptProperty(property, retrievedAt);
  if (
    property.state === "FL" &&
    geometry &&
    property.acreage.status === "reported"
  ) {
    const { sourceUrl, retrievedAt: time } = property.acreage;
    qualification.parcel.apn = property.assessmentId;
    qualification.parcel.county = "FL_DOR:" + property.jurisdictionId;
    qualification.findings.parcelIdentity = {
      status: "reported",
      outcome: "pass",
      sourceUrl,
      retrievedAt: time,
      note: "Exact county and assessment ID on Florida roll. Verify legal description against deed.",
    };
    qualification.findings.acreage = {
      status: "reported",
      outcome: "pass",
      sourceUrl,
      retrievedAt: time,
      note: "Roll area agrees with polygon within 10%. Survey unverified.",
    };
  }
  const savedMarket = pair?.market &&
    property.acreage.status === "reported" &&
    Math.abs(pair.market.subject.acres - property.acreage.value) <= 0.00001
      ? pair.market : undefined;
  if (pair?.market && !savedMarket)
    marketFailure = "Saved comparable subject and current parcel area disagree";
  const report = await unifiedReview(
    property,
    retrievedAt,
    {
      qualification,
      geometry,
      site: {
        parcelId: property.candidateId,
        asOf: retrievedAt,
        proposedUse: "residential",
        lotAreaSqFt:
          area && sourceUrl
            ? {
                value: area.squareFeet,
                sourceUrl,
                retrievedAt,
                parcelId: property.candidateId,
              }
            : undefined,
      },
      subject: savedMarket ? { ...savedMarket.subject, asOf: retrievedAt } : market ? { ...market.subject, asOf: retrievedAt } : null,
      sales: savedMarket?.sales ?? market?.sales ?? [],
      scenario: pair?.scenario ?? null,
      criteria: pair?.criteria ?? null,
      offerResolved: pair?.offerResolved ?? false,
    },
    { enabled, downsideBps: 1000, extraCostCents: 0 },
    fetcher,
  );
  return {
    ...report,
    parcelValueCents: null,
    assessmentId: property.assessmentId,
    state: property.state,
    geometryStatus,
    geometrySourceUrl: sourceUrl,
    geometryVintage: vintage,
    marketAudit: market?.audit ?? null,
    reasons: [
      ...report.reasons,
      ...(marketFailure ? [marketFailure] : []),
      ...(report.valuation?.issues ?? []),
    ],
    cadastralArea: area,
    retrievedAt,
    requestedAt: asOf,
  };
}
