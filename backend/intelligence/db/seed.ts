import { db } from "./index.js";
import {
  properties,
  buyers,
  complianceRules,
  automationJobs,
} from "./schema.js";
import { STATE_COMPLIANCE_DATABASE } from "../src/lib/automation/complianceMatrix.js";
import { SENTRA_AUTOMATIONS } from "../src/lib/automation/automationEngine.js";

export async function seedDatabase() {
  try {
    console.log("Seeding Sentra initial compliance matrix and automation registry...");

    for (const stCode of Object.keys(STATE_COMPLIANCE_DATABASE)) {
      const rule = STATE_COMPLIANCE_DATABASE[stCode];
      await db.insert(complianceRules).values({
        state: rule.stateCode,
        wholesalingPermitted: rule.wholesalingPermitted,
        licensingRequired: rule.licensingRequired,
        assignmentDisclosureMandatory: rule.mandatoryAssignmentDisclosure,
        requiredDisclosuresText: rule.requiredDisclosures,
        earnestMoneyRule: rule.earnestMoneyGuidelines,
        doubleClosingConsiderations: rule.doubleClosingRecommended ? "Double closing recommended" : "Direct assignment permitted",
        advertisingRestrictions: rule.advertisingRule,
      }).onConflictDoNothing();
    }

    for (const job of SENTRA_AUTOMATIONS) {
      await db.insert(automationJobs).values({
        name: job.name,
        frequency: job.frequency,
        category: job.category,
        status: job.status === "completed" ? "idle" : job.status,
        recordsProcessed: job.recordsProcessedToday,
        isEnabled: true,
      }).onConflictDoNothing();
    }

    console.log("Sentra initial database seeding completed successfully.");
  } catch (err) {
    console.error("Database seed notice (will seed on first connection):", err);
  }
}
