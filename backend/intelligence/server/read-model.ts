import { sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { properties, buyers, opportunities, revenueRecords, automationJobs } from "../db/schema.js";

// Only invoke from an authenticated server-side route. No fixture fallback.
export async function readOperationalData(action: string) {
  switch (action) {
    case "status":
      await db.execute(sql`select 1`);
      return {
        platform: "PORT",
        database: "PostgreSQL",
        status: "connected",
        capabilities: {
          parcelQualification: process.env.PORT_ENABLE_DEAL_REVIEW === "true",
        },
      };
    case "properties": return db.select().from(properties).limit(100);
    case "buyers": return db.select().from(buyers).limit(100);
    case "opportunities": return db.select().from(opportunities).limit(100);
    case "revenue": return db.select().from(revenueRecords).limit(100);
    case "automations": return db.select().from(automationJobs).limit(100);
    default: throw new Error("Unsupported action");
  }
}
