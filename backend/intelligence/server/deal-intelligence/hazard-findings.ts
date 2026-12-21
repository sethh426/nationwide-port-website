import type {Finding} from "./qualification.js";
import type {screenHazard,screenSpecialFloodHazard} from "./hazard-screen.js";
type Observation=Awaited<ReturnType<typeof screenHazard>>;
type Special=Awaited<ReturnType<typeof screenSpecialFloodHazard>>;
export function hazardFinding(observation:Observation, special?:Special):Finding {
 if(observation.status==="disabled"||observation.status==="unavailable"||observation.count===null)return {status:"unknown"};
 if(observation.count===0)return {status:"professional_review"};
 const note=observation.source==="wetlands"?"Mapped wetland features intersect supplied geometry":
 special?.source==="flood"&&special.scope===observation.scope&&special.status==="mapped_features_intersect"&&special.count>0?"Mapped flood features intersect; separate SFHA query also reported intersection":"Mapped flood features intersect; classification and coverage require review";
 return {status:"preliminary",outcome:"concern",sourceUrl:observation.sourceUrl,retrievedAt:observation.retrievedAt,note:note+" ("+observation.scope+"); no buildability determination"};
}
// Caller must resolve both observations for the same canonical parcel and geometry.
// Never overwrite independent professional findings with screening observations.
