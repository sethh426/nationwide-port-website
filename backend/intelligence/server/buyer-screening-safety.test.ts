// @vitest-environment node
import {describe,it,expect} from "vitest";
import {validateBuyer,screenBuyer} from "./buyer-intelligence.js";
const b=validateBuyer({name:"Fixture",email:"",phone:"",source:"fixture",state:"IN",town:"",notes:"",minAcres:1,maxAcres:5,budget:null,demandConfirmed:false,doNotContact:false});
const p=(value:unknown,status="reported")=>({id:"fixture",state:"IN",status:"research",evidence:{record:{acreage:{value,status}}}});
describe("operational screening safety",()=>{
 it("does not accept nonfinite acreage",()=>expect(screenBuyer(b,p(Infinity))).toMatchObject({acres:null,acreageChecked:false}));
 it("does not accept negative acreage",()=>expect(screenBuyer(b,p(-1))).toMatchObject({acres:null,acreageChecked:false}));
 it("does not accept unreported acreage",()=>expect(screenBuyer(b,p(2,"unknown"))).toMatchObject({acres:null,acreageChecked:false}));
 it("does not claim acreage checked without criteria",()=>expect(screenBuyer({...b,minAcres:null,maxAcres:null},p(2))).toMatchObject({acreageChecked:false,matchStatus:"research_only"}));
 it("handles malformed town safely",()=>expect(screenBuyer({...b,town:"Example"},{...p(2),evidence:{jurisdiction:{town:{value:42}}}})).toBeNull());
 it("exposes missing price and buildability evidence",()=>expect(screenBuyer(b,p(2))?.missingEvidence).toEqual(expect.arrayContaining(["asking price","buildability"])));
});
