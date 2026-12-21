import {describe,it,expect} from "vitest";
import {joinSingleParcelSales} from "./sales-join.js";
const schema={disclosureKeys:["county","id"],parcelKeys:["county","sale"],parcelIdentity:"apn"};
const d={county:"1",id:"2"},p={county:"1",sale:"2",apn:"3"};
describe("sales join",()=>{
 it("joins exact composite keys",()=>expect(joinSingleParcelSales([d],[p],schema).matched).toHaveLength(1));
 it("does not cross counties",()=>expect(joinSingleParcelSales([d],[{...p,county:"2"}],schema).missing).toBe(1));
 it("rejects multi parcel groups",()=>expect(joinSingleParcelSales([d],[p,{...p,apn:"4"}],schema).ambiguous).toBe(1));
 it("rejects duplicate disclosures",()=>expect(joinSingleParcelSales([d,d],[p],schema).matched).toHaveLength(0));
 it("rejects missing identity",()=>expect(joinSingleParcelSales([d],[{...p,apn:""}],schema).ambiguous).toBe(1));
 it("counts invalid keys",()=>expect(joinSingleParcelSales([{...d,id:""}],[p],schema).invalidDisclosures).toBe(1));
});
