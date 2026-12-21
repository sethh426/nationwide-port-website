export interface SourceValidation {
  officialPublisher: boolean;
  commercialUseReviewed: boolean;
  liveQueryPassed: boolean;
  parcelIdentityVerified: boolean;
  jurisdictionVerified: boolean;
  paginationVerified: boolean;
  evidencePreserved: boolean;
  productionSmokePassed: boolean;
}
export function evaluateSourceValidation(validation: SourceValidation) {
  const required = ["officialPublisher","commercialUseReviewed","liveQueryPassed","parcelIdentityVerified","jurisdictionVerified","paginationVerified","evidencePreserved","productionSmokePassed"] as const;
  const missing = required.filter(key => validation[key] !== true);
  return {productionVerified:missing.length===0,missing};
}
