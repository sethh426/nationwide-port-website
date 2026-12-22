import {describe,it,expect} from "vitest";
import {hazardFinding} from "./hazard-findings.js";
import {screenHazard,screenSpecialFloodHazard,type HazardSource,type Geometry} from "./hazard-screen.js";
const geometry:Geometry={kind:"centroid",point:[-86,40]};
const enabled=new Set<HazardSource>(["flood","wetlands"]);
const response=(count:number):typeof fetch=>async()=>new Response(JSON.stringify({count}));
describe("hazard qualification findings",()=>{
 it("maps wetland intersections to preliminary concerns",async()=>expect(hazardFinding(await screenHazard("wetlands",geometry,enabled,response(2)))).toMatchObject({status:"preliminary",outcome:"concern"}));
 it("requires review for zero features",async()=>expect(hazardFinding(await screenHazard("flood",geometry,enabled,response(0)))).toEqual({status:"professional_review"}));
 it("preserves unknown for disabled sources",async()=>expect(hazardFinding(await screenHazard("flood",geometry,new Set(),response(1)))).toEqual({status:"unknown"}));
 it("preserves unknown for failed sources",async()=>expect(hazardFinding(await screenHazard("flood",geometry,enabled,async()=>{throw Error("network")}))).toEqual({status:"unknown"}));
 it("identifies positive special flood hazard evidence without clearance",async()=>{
 const flood=await screenHazard("flood",geometry,enabled,response(2));
 const special=await screenSpecialFloodHazard(geometry,enabled,response(1));
 expect(hazardFinding(flood,special)).toMatchObject({status:"preliminary",outcome:"concern",note:expect.stringContaining("SFHA")});
 });
});
