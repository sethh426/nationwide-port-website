// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
describe.skipIf(process.env.PORT_INTEGRATION_TEST !== "1")("PostgreSQL inquiry integration",()=>{
 it("stores encrypted payload and reads it back",async()=>{
  vi.stubEnv("PORT_DATA_KEY","ab".repeat(32));
  const {pool}=await import("../db/index");
  const {storeInquiry,listInquiries}=await import("./inquiries");
  let id:string|undefined;
  try {
   const input={role:"landowner",name:"Synthetic test",email:"test@example.invalid",property:"Test parcel",details:"Integration fixture"};
   id=(await storeInquiry(input)).id;
   const raw=await pool.query("SELECT payload FROM port_inquiries WHERE id=$1",[id]);
   expect(raw.rows[0].payload).not.toContain(input.email);
   expect((await listInquiries()).find(r=>r.id===id)).toMatchObject(input);
  } finally {if(id)await pool.query("DELETE FROM port_inquiries WHERE id=$1",[id]);await pool.end();vi.unstubAllEnvs();}
 });
});
