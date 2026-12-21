// Coverage targets, not claims of live data availability.
export const US_STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"] as const;
export type USState = typeof US_STATES[number];
export type CoverageStage = "unresearched" | "candidate_identified" | "metadata_reviewed" | "live_tested" | "production_verified";
export const NATIONAL_COVERAGE = US_STATES.map(state => ({
  state,
  stage: (["IN","FL"].includes(state) ? "metadata_reviewed" : state==="MA" ? "live_tested" : state==="TX" ? "candidate_identified" : "unresearched") as CoverageStage,
  productionEnabled: false,
}));
