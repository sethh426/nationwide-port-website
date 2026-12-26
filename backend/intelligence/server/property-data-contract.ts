// Jurisdiction and exact assessor identity are part of the key. Keep leading zeros.
export type PropertyEvidence<T> =
  | { status: "unknown" }
  | { status: "reported"; value: T; sourceUrl: string; retrievedAt: string };
export interface PropertyDataV1 {
  version: 1;
  candidateId: string;
  state: string;
  jurisdictionId: string;
  jurisdictionCodeSystem: "MA_TOWN" | "US_COUNTY_FIPS" | "FL_DOR";
  assessmentId: string;
  address: PropertyEvidence<string>;
  municipality: PropertyEvidence<string>;
  acreage: PropertyEvidence<number>;
  useCode: PropertyEvidence<string>;
  zip: PropertyEvidence<string>;
  section: PropertyEvidence<string>;
  assessorId: PropertyEvidence<string>;
  assessedLandValue: PropertyEvidence<number>;
  reportedTotalJustValue: PropertyEvidence<number>;
  ownershipVerified: false;
  buildabilityVerified: false;
  availabilityVerified: false;
}
const unknown = { status: "unknown" } as const;
export function normalizedField<T extends string | number>(
  v: unknown,
  kind: "string" | "number",
): PropertyEvidence<T> {
  if (!v || typeof v !== "object") return unknown;
  const x = v as Record<string, unknown>;
  if (
    x.status !== "reported" ||
    typeof x.value !== kind ||
    (kind === "number" && !Number.isFinite(x.value)) ||
    (kind === "string" && !String(x.value).trim()) ||
    typeof x.sourceUrl !== "string" ||
    typeof x.retrievedAt !== "string" ||
    !Number.isFinite(Date.parse(x.retrievedAt)) ||
    Date.parse(x.retrievedAt) > Date.now()
  )
    return unknown;
  try {
    const url = new URL(x.sourceUrl);
    if (url.protocol !== "https:" || url.username || url.password)
      return unknown;
  } catch {
    return unknown;
  }
  return {
    status: "reported",
    value: (typeof x.value === "string" ? x.value.trim() : x.value) as T,
    sourceUrl: x.sourceUrl,
    retrievedAt: x.retrievedAt,
  };
}
export function toPropertyData(row: {
  id: string;
  state: string;
  jurisdiction_id: string;
  assessment_id: string;
  evidence: {
    record?: Record<string, unknown>;
    jurisdiction?: Record<string, unknown>;
  };
}): PropertyDataV1 {
  const system =
    row.state === "MA"
      ? "MA_TOWN"
      : row.state === "IN"
        ? "US_COUNTY_FIPS"
        : row.state === "FL"
          ? "FL_DOR"
          : null;
  if (!system) throw Error("Unsupported property jurisdiction");
  const r = row.evidence.record ?? {},
    str = (v: unknown) => normalizedField<string>(v, "string");
  const town = str(row.evidence.jurisdiction?.town),
    zip = str(r.zip),
    acres = normalizedField<number>(r.acreage, "number");
  return {
    version: 1,
    candidateId: row.id,
    state: row.state,
    jurisdictionId: row.jurisdiction_id,
    jurisdictionCodeSystem: system,
    assessmentId: row.assessment_id,
    address: str(r.siteAddress),
    municipality: town.status === "reported" ? town : str(r.municipality),
    acreage: acres.status === "reported" && acres.value > 0 ? acres : unknown,
    useCode: str(r.useCode),
    zip: zip.status === "reported" && /^\d{5}(?:-\d{4})?$/.test(zip.value)
      ? { ...zip, value: zip.value.slice(0, 5) } : unknown,
    section: str(r.section),
    assessorId: str(r.assessorPropertyId),
    assessedLandValue: normalizedField<number>(r.assessedLandValue, "number"),
    reportedTotalJustValue: normalizedField<number>(
      r.reportedTotalJustValue,
      "number",
    ),
    ownershipVerified: false,
    buildabilityVerified: false,
    availabilityVerified: false,
  };
}
