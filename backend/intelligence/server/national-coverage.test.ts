import { describe, it, expect } from "vitest";
import { US_STATES, NATIONAL_COVERAGE } from "./national-coverage.js";
describe("national coverage", () => {
  it("includes exactly fifty distinct states", () => {
    expect(US_STATES).toHaveLength(50);
    expect(new Set(US_STATES).size).toBe(50);
    expect(NATIONAL_COVERAGE.map(x => x.state)).toEqual([...US_STATES]);
  });
  it("does not enable unverified sources", () => {
    for (const entry of NATIONAL_COVERAGE) {
      if (entry.stage !== "production_verified") expect(entry.productionEnabled).toBe(false);
    }
  });
});
