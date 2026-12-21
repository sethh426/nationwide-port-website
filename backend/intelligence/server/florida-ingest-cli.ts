import {ingestFlorida} from "./florida-ingest.js";
import {pool} from "../db/index.js";
try{
 const county=Number(process.argv[2]),limit=Number(process.argv[3]??25);
 console.log(JSON.stringify(await ingestFlorida(county,limit)));
}catch{console.error("Florida ingestion failed; inspect source and database health");process.exitCode=1;}finally{await pool.end();}
