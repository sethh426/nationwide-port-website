import {test,expect} from "vitest";
import {pool} from "../db/index.js";
import {queryIndiana} from "./indiana-query.js";
import {probeFlorida} from "./florida-query.js";
import {saveIndianaCandidate} from "./indiana-candidates.js";
import {saveFloridaCandidate} from "./florida-candidates.js";
import {researchCandidateOwner,createSellerProspect,listParcelCandidates} from "./parcel-candidates.js";
import {decryptRecord} from "./encryption.js";
test.skipIf(process.env.PORT_LIVE_PIPELINE_TEST!=="1")("live Indiana and Florida discovery persists exact evidence and Florida seller prospect",async()=>{
 if(!process.env.DATABASE_URL?.includes("@localhost:5432/port_test"))throw Error("Isolated CI database required");
 process.env.PORT_ENABLE_IN_DISCOVERY="true";process.env.PORT_ENABLE_FL_DISCOVERY="true";
 const a=await queryIndiana("18003",0,fetch,undefined,true,true);
 const b=await probeFlorida(fetch,0,41);
 expect(a.records.length).toBeGreaterThan(0);expect(b.count).toBeGreaterThan(0);
 const i=a.records[0].assessmentId,f=b.records[0].parcelId;
 expect((await saveIndianaCandidate("18003",i)).saved).toBe(true);
 expect((await saveFloridaCandidate(41,f)).saved).toBe(true);
 expect((await saveIndianaCandidate("18003",i)).duplicate).toBe(true);
 expect((await saveFloridaCandidate(41,f)).duplicate).toBe(true);
 const rows=await listParcelCandidates();
 const inRow=rows.find(r=>r.state==="IN"&&r.assessment_id===i);
 const flRow=rows.find(r=>r.state==="FL"&&r.assessment_id===f);
 expect(inRow?.propertyData.assessmentId).toBe(i);
 expect(inRow?.propertyData.jurisdictionCodeSystem).toBe("US_COUNTY_FIPS");
 expect(flRow?.propertyData.assessmentId).toBe(f);
 expect(flRow?.propertyData.jurisdictionCodeSystem).toBe("FL_DOR");
 expect(inRow?.evidence.record.assessorPropertyId.value).toBe(i);
 expect(flRow?.evidence.record.assessorPropertyId.value).toBe(f);
 expect(inRow?.evidence.record.assessorPropertyId.sourceUrl).toMatch(/^https:/);
 expect(flRow?.evidence.record.assessorPropertyId.sourceUrl).toMatch(/^https:/);
 const owner=await researchCandidateOwner(flRow.id);
 expect(owner?.owner.status).toBe("reported");
 expect(owner?.ownershipVerified).toBe(false);
 expect((await createSellerProspect(flRow.id))?.duplicate).toBe(false);
 expect((await createSellerProspect(flRow.id))?.duplicate).toBe(true);
 const lead=(await pool.query("SELECT role,payload FROM port_inquiries WHERE id=$1",[flRow.id])).rows[0];
 expect(lead.role).toBe("landowner");
 const payload=decryptRecord(lead.payload,"inquiry:"+flRow.id) as Record<string,unknown>;
 expect(payload.origin).toBe("parcel_research");expect(payload.email).toBe("");
 console.log("Live pipeline verified: two persisted parcels, two duplicate checks, one encrypted Florida seller prospect");
},60000);

import {saveBuyer} from "./buyer-intelligence.js";
import {discoverMarket,marketQueue} from "./market-acquisition.js";
test.skipIf(process.env.PORT_LIVE_PIPELINE_TEST!=="1")("live ZIP-targeted discovery and persisted Agent 3 handoff",async()=>{
 if(!process.env.DATABASE_URL?.includes("@localhost:5432/port_test"))throw Error("Isolated CI database required");
 process.env.PORT_ENABLE_IN_DISCOVERY="true";process.env.PORT_ENABLE_FL_DISCOVERY="true";
 for(const [state,zip,county] of [["IN","46805","18003"],["FL","32958","41"]]){
  // Synthetic buyer criteria exercise the workflow; parcels must be genuine source records.
  const buyer=await saveBuyer({name:"CI market fixture "+state,email:"",phone:"",source:"Isolated test fixture only",state,town:"",notes:"Not a genuine buyer",zipCodes:[zip],minAcres:null,maxAcres:null,budget:null,demandConfirmed:true,doNotContact:false});
  const request={buyerId:buyer.id,zip,county,offset:0};
  const first=await discoverMarket(request);
  expect(first.examined).toBeGreaterThan(0);expect(first.failed).toBe(0);expect(first.saved+first.duplicates).toBe(first.examined);
  const second=await discoverMarket(request);
  expect(second.saved).toBe(0);expect(second.duplicates).toBe(first.examined);
  const market=(await marketQueue()).markets.find(m=>m.buyerId===buyer.id);
  expect(market?.matches.length).toBeGreaterThan(0);
  for(const p of market?.matches??[]){expect(p.zip).toBe(zip);expect(p.property.state).toBe(state);expect(p.qualificationPath).toBe("/api/admin/parcel-candidates/"+p.candidateId+"/qualification");expect(p.askingPrice).toBeNull();}
  console.log("Live market integration",state,"examined",first.examined,"saved",first.saved,"duplicate replay",second.duplicates,"qualification references",market?.matches.length);
 }
},180000);
