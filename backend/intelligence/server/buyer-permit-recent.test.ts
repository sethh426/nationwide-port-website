import {describe,it,expect} from "vitest";
import {chicagoPermitQuery,parseChicagoPermits} from "./buyer-permit-adapter.js";
describe("Chicago catalog alignment",()=>{
 it("requests recent new construction first",()=>{const q=new URL(chicagoPermitQuery());expect(q.searchParams.get("$order")).toBe("issue_date DESC,id ASC");expect(q.searchParams.get("$where")).toBe("permit_type = 'PERMIT - NEW CONSTRUCTION'");});
 it("accepts documented contractor role",()=>expect(parseChicagoPermits([{id:"fixture",permit_type:"PERMIT - NEW CONSTRUCTION",contact_1_type:"CONTRACTOR-GENERAL CONTRACTOR",contact_1_name:"Fixture LLC"}],true,"2025-01-01T00:00:00Z")).toHaveLength(1));
});
