// @vitest-environment node
import {describe,it,expect} from "vitest";
import {validateBuyer,screenBuyer} from "./buyer-intelligence.js";
const buyer=validateBuyer({name:"Test buyer",email:"",phone:"",source:"Test evidence",state:"MA",town:"Abington",notes:"",minAcres:1,maxAcres:5,budget:50000,demandConfirmed:false,doNotContact:false});
const parcel={id:"test",state:"MA",status:"research",evidence:{jurisdiction:{town:{value:"Abington"}},record:{acreage:{value:2}}}};
describe("buyer screening",()=>{
 it("matches compatible geography and acreage without verifying budget",()=>expect(screenBuyer(buyer,parcel)).toMatchObject({acreageChecked:true,budgetChecked:false,buildabilityVerified:false,demandConfirmed:false}));
 it("rejects other states",()=>expect(screenBuyer(buyer,{...parcel,state:"FL"})).toBeNull());
 it("rejects opted out buyers",()=>expect(screenBuyer({...buyer,doNotContact:true},parcel)).toBeNull());
 it("rejects incompatible acreage",()=>expect(screenBuyer({...buyer,minAcres:3},parcel)).toBeNull());
 it("retains unknown acreage as unverified",()=>expect(screenBuyer(buyer,{...parcel,evidence:{jurisdiction:parcel.evidence.jurisdiction,record:{}}})).toMatchObject({acres:null,acreageChecked:false}));
 it("rejects invalid ranges",()=>expect(()=>validateBuyer({...buyer,minAcres:10})).toThrow());
});
