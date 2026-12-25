// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
vi.mock("../db/index.js", () => ({ pool: {} }));
import { indianaOwnerReview } from "./indiana-owner-review.js";
import { indianaGeometry } from "./deal-intelligence/indiana-geometry.js";
import { parcelFacts } from "./prospects.js";
import { today } from "./evidence-policy.js";

const proof = { record: "Example Owner", crossRecord: "Example Owner",
  source: "https://assessor.example/parcel/1", crossSource: "https://recorder.example/deed/1",
  on: today(), confirmed: true };
describe("Indiana ownership handoff", () => {
  it("requires independently reviewed, current records for the same owner", () => {
    expect(indianaOwnerReview(proof)).toMatchObject({ ownerRecord: "Example Owner", ownerOn: today() });
    for (const change of [{confirmed:false},{crossRecord:"Other Owner"},{crossSource:"https://assessor.example/other"},
      {source:"http://assessor.example/parcel/1"},{on:"2000-01-01"}])
      expect(indianaOwnerReview({...proof,...change})).toBeNull();
  });
  it("rejects mismatched geometry and accepts exact boundaries", async () => {
    const feature = { attributes: { state_parcel_id: "490633116020000901", county_fips: "18097" },
      geometry: { rings: [[[-86,39],[-86,39.001],[-85.999,39.001],[-85.999,39],[-86,39]]] } };
    const response = (features: unknown[]) => new Response(JSON.stringify({features}));
    const valid = await indianaGeometry("18097","490633116020000901","saved",async()=>response([feature]));
    expect(valid?.area.acres).toBeGreaterThan(0);
    expect(await indianaGeometry("18097","490633116020000901","saved",async()=>response([feature,feature]))).toBeNull();
    expect(await indianaGeometry("18099","490633116020000901","saved",async()=>response([feature]))).toBeNull();
  });
  it("uses separately recorded mapped acreage without rewriting source evidence", () => {
    const p = { id:"saved",state:"IN",jurisdiction_id:"18097",assessment_id:"490633116020000901",
      evidence:{record:{acreage:{status:"unknown"}}},
      areaEvidence:{status:"reported",value:2,sourceUrl:"https://gis.example/parcel",retrievedAt:new Date().toISOString()} };
    expect(parcelFacts(p).acres).toBe(2);
    expect(p.evidence.record.acreage.status).toBe("unknown");
  });
});
