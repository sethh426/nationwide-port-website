export const checks = ["parcelIdentity","acreage","zoningCompatibility","minimumLot","setbacks","legalAccess","utilities","waterSewer","septic","flood","wetlands","terrain","environment","easements","taxes","ownership","sellerAuthority","title","buyerDemand","assignmentPermission","jurisdictionReview"] as const;
export type Check = typeof checks[number];
export const siteKeys = [
  "allowedUses", "lotAreaSqFt", "minimumLotSqFt", "lotWidthFt", "minimumWidthFt",
  "lotDepthFt", "setbacksFt", "setbackEnvelopeSqFt", "rectangularLot", "legalAccess", "physicalAccess",
  "water", "sewer", "septicApproval", "environmentalRestriction",
] as const;
export type SiteKey = typeof siteKeys[number];
