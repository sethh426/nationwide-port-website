import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../db/index.js", () => ({
  pool: { query: vi.fn() }
}));

import { pool } from "../db/index.js";
import { beginEnrollment } from "./enrollment.js";

describe("Administrator enrollment security", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("PORT_ENROLLMENT_TOKEN", "a".repeat(64));
  });

  it("rejects incorrect tokens", async () => {
    await expect(beginEnrollment("invalid"))
      .rejects.toThrow("Enrollment unavailable");
    expect(pool.query).not.toHaveBeenCalled();
  });

  it("rejects disabled enrollment", async () => {
    vi.stubEnv("PORT_ENROLLMENT_TOKEN", "");
    await expect(beginEnrollment("a".repeat(64)))
      .rejects.toThrow("Enrollment unavailable");
  });

  it("rejects enrollment with an active administrator", async () => {
    vi.mocked(pool.query).mockResolvedValueOnce(
      { rowCount: 1 } as any
    );
    await expect(beginEnrollment("a".repeat(64)))
      .rejects.toThrow("Enrollment unavailable");
  });
});
