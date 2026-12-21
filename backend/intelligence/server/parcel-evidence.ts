export type Evidence<T> = { status: "unknown" } | {
  status: "reported";
  value: T;
  sourceUrl: string;
  retrievedAt: string;
};

export interface ParcelEvidence {
  state: string;
  county: string;
  apn: string;
  acreage: Evidence<number>;
  zoning: Evidence<string>;
  legalAccess: Evidence<boolean>;
  utilities: Evidence<string>;
  floodHazard: Evidence<boolean>;
  wetlands: Evidence<boolean>;
}

export function reported<T>(value: T, sourceUrl: string, retrievedAt: string): Evidence<T> {
  const url = new URL(sourceUrl);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Invalid evidence URL");
  if (!Number.isFinite(Date.parse(retrievedAt))) throw new Error("Invalid retrieval date");
  return { status: "reported", value, sourceUrl: url.href, retrievedAt };
}

export function screenParcel(parcel: ParcelEvidence) {
  const unknown: string[] = [];
  const flags: string[] = [];
  for (const key of ["acreage", "zoning", "legalAccess", "utilities", "floodHazard", "wetlands"] as const) {
    if (parcel[key].status === "unknown") unknown.push(key);
  }
  if (parcel.legalAccess.status === "reported" && !parcel.legalAccess.value) flags.push("Reported lack of legal access");
  if (parcel.floodHazard.status === "reported" && parcel.floodHazard.value) flags.push("Reported flood hazard");
  if (parcel.wetlands.status === "reported" && parcel.wetlands.value) flags.push("Reported wetlands");
  if (parcel.acreage.status === "reported" && (!Number.isFinite(parcel.acreage.value) || parcel.acreage.value <= 0)) flags.push("Invalid reported acreage");
  return { status: flags.length ? "review_required" : unknown.length ? "incomplete" : "reported_fields_present", unknown, flags, buildabilityVerified: false as const };
}
