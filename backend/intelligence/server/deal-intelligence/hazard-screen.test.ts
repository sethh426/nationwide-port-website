import {describe,it,expect,vi} from "vitest";
import {hazardQuery,screenHazard,screenSpecialFloodHazard,type HazardSource,type Geometry} from "./hazard-screen.js";
const point:Geometry={kind:"centroid",point:[-86,40]};
const enabled=new Set<HazardSource>(["flood"]);
describe("hazard screening",()=>{
 it("rejects invalid coordinates",()=>expect(()=>hazardQuery("flood",{kind:"centroid",point:[181,40]})).toThrow());
 it("rejects unclosed polygons",()=>expect(()=>hazardQuery("flood",{kind:"parcel",rings:[[[0,0],[1,0],[1,1],[0,1]]]})).toThrow());
 it("uses parcel geometry instead of centroid",()=>expect(hazardQuery("flood",{kind:"parcel",rings:[[[0,0],[0,1],[1,1],[0,0]]]}).params.get("geometryType")).toBe("esriGeometryPolygon"));
 it("does not fetch disabled sources",async()=>{const f=vi.fn<typeof fetch>();expect((await screenHazard("flood",point,new Set(),f)).status).toBe("disabled");expect(f).not.toHaveBeenCalled();});
 it("does not treat zero features as clearance",async()=>{const f=vi.fn<typeof fetch>().mockResolvedValue(new Response('{"count":0}'));const result=await screenHazard("flood",point,enabled,f);expect(result.status).toBe("no_features_returned");expect(result.buildabilityVerified).toBe(false);});
 it("preserves centroid scope for matches",async()=>{const f=vi.fn<typeof fetch>().mockResolvedValue(new Response('{"count":2}'));expect(await screenHazard("flood",point,enabled,f)).toMatchObject({scope:"centroid",count:2,status:"mapped_features_intersect"});});
 it("fails closed on service errors",async()=>{const f=vi.fn<typeof fetch>().mockResolvedValue(new Response('{"error":{"code":400}}'));expect((await screenHazard("flood",point,enabled,f)).status).toBe("unavailable");});
});

describe("special flood hazard classification",()=>{
 it("uses the verified fixed SFHA filter",async()=>{const f=vi.fn<typeof fetch>().mockResolvedValue(new Response('{"count":1}'));expect(await screenSpecialFloodHazard(point,enabled,f)).toMatchObject({count:1,classification:"special_flood_hazard_area",coverageVerified:false,buildabilityVerified:false});expect((f.mock.calls[0][1]?.body as URLSearchParams).get("where")).toBe("SFHA_TF = 'T'");});
 it("does not imply clearance from zero",async()=>{const f=vi.fn<typeof fetch>().mockResolvedValue(new Response('{"count":0}'));expect(await screenSpecialFloodHazard(point,enabled,f)).toMatchObject({status:"no_features_returned",coverageVerified:false,buildabilityVerified:false});});
 it("respects disabled sources",async()=>{const f=vi.fn<typeof fetch>();expect((await screenSpecialFloodHazard(point,new Set(),f)).status).toBe("disabled");expect(f).not.toHaveBeenCalled();});
 it("preserves unknown on failed queries",async()=>{const f=vi.fn<typeof fetch>().mockRejectedValue(Error("network"));expect(await screenSpecialFloodHazard(point,enabled,f)).toMatchObject({status:"unavailable",count:null});});
});
