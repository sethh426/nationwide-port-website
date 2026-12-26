// @vitest-environment node
import { expect, it, vi } from "vitest";
import { queryIndiana } from "./indiana-query.js";
it("validates ZIP-scoped Indiana source responses and page size", async () => {
  const fetcher = vi.fn(async () => Response.json({ features: [{ attributes: {
    objectid: 1, state_parcel_id: "fixture", county_fips: "18003",
    dlgf_prop_class_code: "500", dlgf_prop_address_zip: "46805-1234",
  } }] })) as unknown as typeof fetch;
  const result = await queryIndiana("18003", 0, fetcher, undefined, true, true, "46805", 1);
  expect(result.records[0].zip).toBe("46805-1234");
  expect(result.nextOffset).toBe(1);
  await expect(queryIndiana("18003", 0, fetcher, undefined, true, true, "46806", 1)).rejects.toThrow("ZIP mismatch");
  await expect(queryIndiana("18003", 0, fetcher, undefined, true, true, "46805", 26)).rejects.toThrow();
});
