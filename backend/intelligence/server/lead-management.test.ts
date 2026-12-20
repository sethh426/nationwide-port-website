import { describe, it, expect, vi } from "vitest";
vi.mock("../db/index.js", () => ({ pool: {} }));
import { validateLead } from "./lead-management.js";
import { encryptRecord, decryptRecord } from "./encryption.js";

const lead = {
 id:"12345678-1234-1234-1234-123456789012",
 status:"qualified",
 notes:"Synthetic test notes",
 followUpDate:"2027-01-15"
};

describe("PORT lead management",()=>{
 it("accepts valid updates",()=>{
  expect(validateLead(lead)).toEqual(lead);
 });

 it("rejects invalid IDs",()=>{
  expect(()=>validateLead({...lead,id:"invalid"})).toThrow();
 });

 it("rejects invalid statuses",()=>{
  expect(()=>validateLead({...lead,status:"fake"})).toThrow();
 });

 it("protects CRM conversion",()=>{
  expect(()=>validateLead({...lead,status:"converted"})).toThrow();
 });

 it("rejects impossible dates",()=>{
  expect(()=>validateLead({...lead,followUpDate:"2027-02-30"})).toThrow();
 });

 it("allows clearing follow-up dates",()=>{
  expect(validateLead({...lead,followUpDate:null}).followUpDate).toBeNull();
 });

 it("rejects oversized notes",()=>{
  expect(()=>validateLead({...lead,notes:"x".repeat(10001)})).toThrow();
 });

 it("encrypts confidential notes",()=>{
  const previous = process.env.PORT_DATA_KEY;
  process.env.PORT_DATA_KEY = "ab".repeat(32);
  try {
   const encrypted = encryptRecord(
    {notes:lead.notes},"management:"+lead.id
   );
   expect(encrypted).not.toContain(lead.notes);
   expect(decryptRecord(
    encrypted,"management:"+lead.id
   )).toEqual({notes:lead.notes});
   expect(()=>decryptRecord(
    encrypted,"wrong-context"
   )).toThrow();
  } finally {
   if(previous===undefined) delete process.env.PORT_DATA_KEY;
   else process.env.PORT_DATA_KEY=previous;
  }
 });
});
