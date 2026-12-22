// Prioritized research targets, not verified coverage or enabled sources.
export const EXPANSION_TARGETS = ["MA","IN","FL","TX","NC","VA","OH","GA","WI","MN"] as const;
export const EXPANSION_REQUIREMENTS = [
 "officialPublisher","commercialUseReviewed","liveQueryPassed","parcelIdentityVerified",
 "jurisdictionVerified","paginationVerified","evidencePreserved","productionSmokePassed"
] as const;
export function expansionReady(states:ReadonlyArray<{state:string;productionEnabled:boolean;stage:string}>){
 const verified=[...new Set(states.filter(s=>s.productionEnabled&&s.stage==="production_verified").map(s=>s.state))];
 return {target:10,verified,remaining:Math.max(0,10-verified.length),complete:verified.length>=10};
}
