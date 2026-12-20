// @vitest-environment node
import { describe, it, expect, afterAll } from "vitest";

let pool: typeof import("../db/index.js").pool;
afterAll(async()=>{ if(pool) await pool.end(); });

describe.skipIf(process.env.PORT_INTEGRATION_TEST !== "1")("Lead management database",()=>{
 it("persists encrypted lead updates and history",async()=>{
  ({pool}=await import("../db/index.js"));
  const {storeInquiry,listInquiries}=await import("./inquiries.js");
  const {updateLead,listLeadActivity}=await import("./lead-management.js");
  const lead = await storeInquiry({
   role:"landowner",
   name:"Synthetic Test",
   email:"test@example.com",
   property:"Synthetic parcel",
   details:"Integration test"
  });

  const update = {
   id:lead.id,
   status:"qualified",
   notes:"Confidential synthetic negotiation",
   followUpDate:"2027-01-15"
  };

  await updateLead(update);

  const records = await listInquiries();
  const saved = records.find(r=>r.id===lead.id);

  expect(saved?.status).toBe("qualified");
  expect(saved?.followUpDate).toBe("2027-01-15");
  expect(saved?.management).toEqual({notes:update.notes});

  const raw = await pool.query(
   "SELECT management_payload FROM port_inquiries WHERE id=$1",
   [lead.id]
  );

  expect(raw.rows[0].management_payload)
   .not.toContain(update.notes);

  const history = await listLeadActivity(lead.id);
  expect(history.length).toBe(1);
  expect(history[0].action).toBe("lead_updated");

  await updateLead({...update,followUpDate:null});

  expect((await listLeadActivity(lead.id)).length).toBe(2);
 });
});
