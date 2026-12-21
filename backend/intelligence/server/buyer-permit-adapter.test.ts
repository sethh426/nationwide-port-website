import {describe,it,expect} from "vitest";
import {chicagoPermitQuery,parseChicagoPermits} from "./buyer-permit-adapter.js";
const row={id:"fixture",permit_type:"PERMIT - NEW CONSTRUCTION",contact_1_type:"GENERAL CONTRACTOR",contact_1_name:"Synthetic Builder LLC",contact_2_type:"OWNER",contact_2_name:"Synthetic Owner LLC",contact_3_type:"GENERAL CONTRACTOR",contact_3_name:"Synthetic Person"};
const date="2026-01-01T00:00:00Z";
describe("Chicago permit adapter",()=>{
 it("limits query and excludes contact addresses",()=>{const url=new URL(chicagoPermitQuery());expect(url.searchParams.get("$limit")).toBe("100");expect(url.searchParams.get("$select")).not.toContain("zipcode");expect(()=>chicagoPermitQuery(101)).toThrow();});
 it("extracts only business general contractors",()=>{const result=parseChicagoPermits([row],true,date);expect(result.map(x=>x.company)).toEqual(["Synthetic Builder LLC"]);expect(result[0].demandConfirmed).toBe(false);});
 it("rejects unapproved sources",()=>expect(()=>parseChicagoPermits([row],false,date)).toThrow());
 it("excludes other permit types",()=>expect(parseChicagoPermits([{...row,permit_type:"REPAIR"}],true,date)).toEqual([]));
});
