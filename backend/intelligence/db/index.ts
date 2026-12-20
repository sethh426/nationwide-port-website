import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
export const pool = new pg.Pool({ connectionString, max: 10 });
export const db = drizzle({ client: pool, schema });
export * from "./schema.js";
