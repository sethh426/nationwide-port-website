import {describe,it,expect} from "vitest";
import {validateRelationship,aggregateMarkets,screenZip,outreachEligibility,type Profile,type Relationship} from "./zip-demand.js";
const now=Date.parse("2026-12-22T20:00:00Z");
const p:Profile={key:"one",zip:"03456",state:"NH",origin:"intermediary_reported",observedAt:"2026-12-22T19:00:00Z",sourceRef:"private:reviewed",maxPrice:60000,typicalOffer:null,minAcres:.23,maxAcres:null,monthlyLots:null,assignmentAccepted:true,closingDays:null,conditions:"Verify boundaries and flood zone",market:"Test market",variant:"standard"};
const r:Relationship={company:"Synthetic test",domain:"example.com",contacted:true,suppressed:false,profiles:[p]};
const parcel={id:"p",state:"NH",zip:"03456",acres:.5,askingPrice:50000};
describe("ZIP demand",()=>{
 it("preserves leading zero and unknowns",()=>expect(validateRelationship(r,now).profiles[0]).toMatchObject({zip:"03456",typicalOffer:null,monthlyLots:null}));
 it("rejects future dates, duplicate keys and invalid ranges",()=>{expect(()=>validateRelationship({...r,profiles:[p,p]},now)).toThrow();expect(()=>validateRelationship({...r,profiles:[{...p,observedAt:"2027-01-01"}]},now)).toThrow();expect(()=>validateRelationship({...r,profiles:[{...p,minAcres:4,maxAcres:2}]},now)).toThrow()});
 it("separates direct, intermediary and inferred, deduplicates company",()=>{const g=aggregateMarkets([{...r,profiles:[p,{...p,key:"two"}]},{...r,domain:"direct.example",profiles:[{...p,origin:"buyer_direct"}]},{...r,domain:"public.example",profiles:[{...p,origin:"published"}]}],now)[0];expect(g).toMatchObject({confirmed:1,reported:1,inferred:1,profiles:4,ceilingHigh:60000})});
 it("excludes suppressed and stale evidence",()=>expect(aggregateMarkets([{...r,suppressed:true},{...r,profiles:[{...p,observedAt:"2026-10-01"}]}],now)).toEqual([]));
 it("never marks geographic screens as qualified",()=>expect(screenZip(r,p,parcel,now)).toMatchObject({status:"research_only",evidence:"reported"}));
 it("rejects wrong ZIP, state, strict ceiling, small lots and no assignments",()=>{for(const x of [{...parcel,zip:null},{...parcel,state:"FL"},{...parcel,askingPrice:60000},{...parcel,acres:.1}])expect(screenZip(r,p,x,now)).toBeNull();expect(screenZip(r,{...p,assignmentAccepted:false},parcel,now)).toBeNull()});
 it("unknown price remains an explicit blocker",()=>expect(screenZip(r,p,{...parcel,askingPrice:null},now)?.missing).toContain("asking price"));
 it("does not merge unrelated shared email providers",()=>{const a={...r,domain:"gmail.com",contactEmail:"one@gmail.com"},b={...r,domain:"gmail.com",contactEmail:"two@gmail.com"};expect(aggregateMarkets([validateRelationship(a,now),validateRelationship(b,now)],now)[0].reported).toBe(2);expect(()=>validateRelationship({...r,domain:"gmail.com"},now)).toThrow()});
 it("blocks opt-outs and requires review of previous contacts",()=>{expect(outreachEligibility({...r,suppressed:true})).toBe("blocked");expect(outreachEligibility(r)).toBe("followup_review");expect(outreachEligibility({...r,contacted:false})).toBe("authorization_required")});
});
