import { hernandoParcel, hernandoContext } from "./hernando-evidence.js";
import {
  adaptProperty,
  type DiscoveryPropertyV1,
} from "./property-data-adapter.js";
import { floridaParcel, floridaSales } from "./florida-market.js";
import { unifiedReview } from "./unified-review.js";
import { cadastralArea } from "./parcel-area.js";
import { indianaGeometry } from "./indiana-geometry.js";
import type { ParcelGeometry } from "./hazard-qualification.js";
import type { HazardSource } from "./hazard-screen.js";
import type { Scenario } from "./economics.js";
import type { BuyerCriteriaEvidence } from "./acquisition-review.js";
import type { Subject, LandSale } from "./valuation.js";
import { applySiteRecord, type SiteRecord } from "./site-evidence.js";
export interface SavedPairEvidence {
  scenario: Scenario;
  criteria: BuyerCriteriaEvidence | null;
  offerResolved: boolean;
  market?: { subject: Subject; sales: readonly LandSale[] };
}
export async function reviewSavedParcel(
  property: DiscoveryPropertyV1,
  enabled: ReadonlySet<HazardSource>,
  fetcher: typeof fetch = fetch,
  pair?: SavedPairEvidence,
  siteReview?: { record: SiteRecord; buyerId: string; revision: string } | null,
) {
  const asOf = new Date().toISOString();
  let geometry: ParcelGeometry | null = null,
    sourceUrl: string | null = null;
  let geometryStatus = "unsupported";
  if (property.state === "IN") {
    geometryStatus = "unavailable";
    const result = await indianaGeometry(property.jurisdictionId, property.assessmentId, property.candidateId, fetcher);
    if (result) {
      geometry = result.geometry;
      sourceUrl = result.sourceUrl;
      geometryStatus = "reported";
      property = { ...property, acreage: { status: "reported", value: result.area.acres,
        sourceUrl: result.sourceUrl, retrievedAt: result.retrievedAt } };
    }
  }
  let vintage = geometry ? "2025" : null;
  let market: Awaited<ReturnType<typeof floridaSales>> | null = null;
  let marketFailure: string | null = null;
  let parcelScreen: {
    sourceUrl: string; retrievedAt: string; vintage: number;
    acres: number; address: string; town: string; zip: string;
    landUseCode: string; structureCount: number; landOnly: boolean; addressMatchesSaved: boolean | null;
  } | null = null;
  let countyContext: Promise<Awaited<ReturnType<typeof hernandoContext>> | null> | null = null;
  if (property.state === "FL") {
    geometryStatus = "unavailable";
    try {
      let countyParcel: Awaited<ReturnType<typeof hernandoParcel>> = null;
      if (property.jurisdictionCodeSystem === "FL_DOR" && property.jurisdictionId === "37") {
        try { countyParcel = await hernandoParcel(property.assessmentId, property.candidateId, fetcher); }
        catch { /* Fall back to the statewide source without assuming a county match. */ }
      }
      if (countyParcel) {
        geometry = countyParcel.geometry;
        sourceUrl = countyParcel.sourceUrl;
        geometryStatus = "reported";
        vintage = countyParcel.countyUpdatedAt?.slice(0, 10) ?? null;
        property = { ...property, acreage: { status: "reported", value: countyParcel.squareFeet / 43560,
          sourceUrl, retrievedAt: countyParcel.retrievedAt } };
        countyContext = hernandoContext(countyParcel, fetcher).catch(() => null);
        marketFailure = "County sale candidates require independent deed and comparability review";
      } else {
        const parcel = await floridaParcel(property, fetcher);
        const a = parcel.a;
        const text = (v: unknown) => typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
        const zip = String(a.PHY_ZIPCD ?? "");
        const canonicalAddress = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
        const liveAddress = text(a.PHY_ADDR1);
        const savedAddress = property.address.status === "reported" ? property.address.value : "";
        parcelScreen = {
          sourceUrl: parcel.sourceUrl, retrievedAt: parcel.retrievedAt, vintage: parcel.vintage,
          acres: parcel.ft / 43560, address: text(a.PHY_ADDR1), town: text(a.PHY_CITY),
          zip: /^\d{5}$/.test(zip) ? zip : "", landUseCode: parcel.landUseCode,
          structureCount: parcel.structureCount, landOnly: parcel.landOnly,
          addressMatchesSaved: liveAddress && savedAddress ? canonicalAddress(liveAddress) === canonicalAddress(savedAddress) : null,
        };
        geometry = { parcelId: property.candidateId, geometry: parcel.geometry };
        sourceUrl = parcel.sourceUrl;
        geometryStatus = "reported";
        vintage = String(parcel.vintage);
        property = { ...property, acreage: { status: "reported", value: parcel.ft / 43560,
          sourceUrl, retrievedAt: parcel.retrievedAt } };
        try { if (!pair?.market) market = await floridaSales(property, parcel, fetcher); }
        catch { marketFailure = "Neighborhood records unavailable, incomplete or outside supported lot criteria"; }
      }
    } catch (error) {
      const known = ["Invalid identity", "Ambiguous parcel", "Incomplete parcel identity or classification",
        "Roll and mapped area disagree", "Outside Florida", "Invalid assessment year"];
      marketFailure = error instanceof Error && known.includes(error.message)
        ? error.message : "Florida source unavailable or incomplete; retry the official parcel check";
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
  const resolvedSite = applySiteRecord(qualification,
    pair && siteReview?.buyerId === pair.scenario.buyerId ? siteReview.record : null, {
    parcelId: property.candidateId, buyerId: siteReview?.buyerId ?? "", revision: siteReview?.revision ?? "",
  }, retrievedAt);
  const site = resolvedSite.site ?? {
    parcelId: property.candidateId, asOf: retrievedAt, proposedUse: "residential",
  };
  const mappedArea = area && sourceUrl ? {
    value: area.squareFeet, sourceUrl, retrievedAt, parcelId: property.candidateId,
  } : undefined;
  const areaConflict = !!(site.lotAreaSqFt && mappedArea &&
    Math.abs(site.lotAreaSqFt.value - mappedArea.value) > mappedArea.value * 0.1);
  if (!site.lotAreaSqFt && mappedArea) site.lotAreaSqFt = mappedArea;
  const report = await unifiedReview(
    property,
    retrievedAt,
    {
      qualification: resolvedSite.qualification,
      geometry,
      site: areaConflict ? null : site,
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
    parcelScreen,
    sourceIssue: !parcelScreen && geometryStatus === "unavailable" ? marketFailure : null,
    countyContext: countyContext ? await countyContext : null,
    ...(areaConflict || (parcelScreen && (!parcelScreen.landOnly || parcelScreen.addressMatchesSaved === false)) ? { status: "research_required" as const, maximumAcquisitionOfferCents: null,
      assignmentMarginCents: null } : {}),
    parcelValueCents: null,
    assessmentId: property.assessmentId,
    state: property.state,
    geometryStatus,
    geometrySourceUrl: sourceUrl,
    geometryVintage: vintage,
    marketAudit: market?.audit ?? null,
    reasons: [
      ...report.reasons,
      ...(areaConflict ? ["Documented lot area conflicts with mapped area"] : []),
      ...(parcelScreen?.addressMatchesSaved === false ? ["Saved address differs from the official roll"] : []),
      ...(parcelScreen && !parcelScreen.landOnly ? ["Vacant-land classification needs verification"] : []),
      ...(marketFailure ? [marketFailure] : []),
      ...(report.valuation?.issues ?? []),
    ],
    cadastralArea: area,
    retrievedAt,
    requestedAt: asOf,
  };
}
