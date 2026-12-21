import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import pg from "pg";
test("candidate schema preserves unknowns and prevents duplicate identities",async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const client=await pool.connect();
 try{
 await client.query("BEGIN");
 await client.query("CREATE TEMP TABLE port_parcel_candidates (LIKE port_parcel_candidates INCLUDING ALL)").catch(async()=>{await client.query("ROLLBACK");await client.query("BEGIN");await client.query("CREATE SCHEMA port_candidate_test");await client.query("SET LOCAL search_path TO port_candidate_test");await client.query(readFileSync(new URL("./parcel-candidates.sql",import.meta.url),"utf8"));});
 const sql="INSERT INTO port_parcel_candidates(id,state,jurisdiction_id,assessment_id,evidence) VALUES($1,'MA','1','test-assessment',$2::jsonb) ON CONFLICT(state,jurisdiction_id,assessment_id) DO NOTHING RETURNING status,evidence";
 const evidence=JSON.stringify({marketValue:{status:"unknown"},buildabilityVerified:false});
 const first=await client.query(sql,["00000000-0000-4000-8000-000000000001",evidence]);
 assert.equal(first.rowCount,1);assert.equal(first.rows[0].status,"research");assert.equal(first.rows[0].evidence.marketValue.status,"unknown");
 const second=await client.query(sql,["00000000-0000-4000-8000-000000000002",evidence]);assert.equal(second.rowCount,0);
 }finally{await client.query("ROLLBACK");client.release();await pool.end();}
});
