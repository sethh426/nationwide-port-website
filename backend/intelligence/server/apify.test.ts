import { assessRows } from "./owner-identity";
import { test, expect, vi, afterEach } from "vitest";
import { inputFor, probe, start, collect, purge } from "./apify";
const owner = {
  firstName: "Test",
  lastName: "Example",
  city: "Miami",
  state: "FL",
};
const anchor = {
  owner,
  key: "test",
  fullName: "test example",
  address: "10 main st miami fl 33101",
};
const profile = {
  name: "Test Example",
  currentAddress: "10 Main St, Miami, FL 33101",
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
test("no unapproved calls or masked phone matches", async () => {
  vi.stubEnv("PORT_APIFY_APPROVED", "");
  vi.stubEnv("APIFY_TOKEN", "");
  expect(await probe()).toBe("Token missing");
  await expect(start("AnyWho", owner)).rejects.toThrow();
  expect(
    assessRows(anchor, [
      {
        ...profile,
        phones: ["***5550101", "2025550101", { number: "+1 202-555-0101" }],
        relatives: ["2025550102"],
      },
    ]).phones,
  ).toEqual(["2025550101"]);
  expect(inputFor("TruePeopleSearch", owner)).toMatchObject({
    fillMissingContacts: false,
    includeEmails: false,
  });
});
test("bounded launch, poll, retrieve and clean up only run storage", async () => {
  vi.stubEnv("APIFY_TOKEN", "fixture");
  vi.stubEnv("PORT_APIFY_APPROVED", "AnyWho");
  const id = "test123456789";
  const stub = vi.fn(
    async (url: string, init: RequestInit) =>
      new Response(
        JSON.stringify(
          url.includes("/items?")
            ? [{ ...profile, phone: "2025550101" }]
            : {
                data: {
                  id,
                  status: "SUCCEEDED",
                  defaultDatasetId: "dataset123456",
                },
              },
        ),
      ),
  );
  vi.stubGlobal("fetch", stub);
  expect(await probe()).toBe("Authenticated");
  expect(await start("AnyWho", owner)).toBe(id);
  expect(stub.mock.calls[1][0]).toContain("maxTotalChargeUsd=0.05");
  expect((await collect(id, anchor))?.finding?.phones).toEqual(["2025550101"]);
  await purge(id);
  expect(stub.mock.calls.filter((x) => x[1].method === "DELETE")).toHaveLength(
    2,
  );
  expect(stub.mock.calls.every((x) => !x[0].includes("fixture"))).toBe(true);
});
