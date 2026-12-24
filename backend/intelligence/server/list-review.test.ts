import { it, expect, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { encryptRecord } from "./encryption.js";
import { reviewList } from "./list-review.js";
it("reviews encrypted sellers, blocks across statuses and never releases a full number", () => {
  vi.stubEnv("PORT_DATA_KEY", randomBytes(32).toString("hex"));
  try {
    const row = (
      id: string,
      phone: string,
      extra = {},
      lead_status = "qualified",
    ) => ({
      id,
      lead_status,
      payload: encryptRecord(
        { name: "Test", property: "Lot", email: "private" },
        "inquiry:" + id,
      ),
      management_payload: encryptRecord(
        { contact: { phone, verified: true, source: "test", ...extra } },
        "management:" + id,
      ),
    });
    const a = row("a", "+12025550101"),
      b = row("b", "2025550101");
    const result = reviewList([a, b]);
    expect(result.duplicates).toBe(1);
    expect(result.items[0].ending).toBe("0101");
    expect(JSON.stringify(result)).not.toMatch(/202555|private/);
    expect(
      reviewList([
        a,
        row("c", "2025550101", { doNotContact: true }, "archived"),
      ]).items,
    ).toHaveLength(0);
    expect(reviewList([row("d", "")]).items[0].stage).toBe(
      "Needs phone research",
    );
    expect(
      reviewList([row("z", "2025550101", { verified: false })]).items[0].stage,
    ).toBe("Check identity");
    expect(
      reviewList([
        {
          ...a,
          management_payload: encryptRecord(
            { lastOutreach: {} },
            "management:a",
          ),
        },
      ]).held,
    ).toBe(1);
    expect(
      reviewList(Array.from({ length: 51 }, (_, i) => row(String(i), "")))
        .items,
    ).toHaveLength(50);
    expect(() => reviewList([{ ...a, payload: b.payload }])).toThrow();
    expect(() =>
      reviewList([{ ...a, management_payload: b.management_payload }]),
    ).toThrow();
    vi.stubEnv("PORT_DATA_KEY", "");
    expect(() => reviewList([a])).toThrow();
  } finally {
    vi.unstubAllEnvs();
  }
});
