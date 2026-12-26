// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { countyListingHold, hernandoContext, hernandoId, hernandoParcel } from "./hernando-evidence.js";
const apn = "R99 999 99 9999 9999 9999";
const ring = [[-82.5756,28.4496],[-82.575916,28.4496],[-82.575916,28.4499],[-82.5756,28.4499],[-82.5756,28.4496]];
const response = (features: unknown[]) => new Response(JSON.stringify({
  features, spatialReference: { wkid: 4326 },
}), { status: 200 });
function fixture(active = false, broken = false) {
  return vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const u = String(url), body = init?.body as URLSearchParams;
    if (broken) throw Error("Unavailable");
    if (u.includes("NewPropSearch")) return response([{ attributes: {
      PARCEL_NUMBER: apn, PARCEL_KEY: 123456, LAND_SQFT: 11125, STRUCTURE_COUNT: 0,
      LAST_CAMA_UPDATE: Date.now(),
    }, geometry: { rings: [ring] } }]);
    if (u.includes("Stellar_MLS")) {
      const spatial = body.has("geometry");
      return response(active && !spatial ? [{ attributes: { ParcelNumber: apn, Status: "Active" } }] : []);
    }
    if (u.includes("LDC_HC")) return response([{ attributes: { KEY_NUMBER: 123456, ZONING: "PDP(SF)" } }]);
    return response([]);
  });
}
describe("Hernando public evidence", () => {
  it("normalizes only complete county parcel identifiers", () => {
    expect(hernandoId("R99-999-99-9999-9999-9999")).toBe(apn);
    expect(hernandoId("R32 323 17 5070")).toBeNull();
    expect(hernandoId("R32' OR 1=1")).toBeNull();
  });
  it("binds geometry and zoning to the exact parcel and catches an active listing by ID", async () => {
    const fetcher = fixture(true) as typeof fetch;
    const parcel = await hernandoParcel(apn, "candidate", fetcher);
    expect(parcel?.key).toBe("123456");
    const context = await hernandoContext(parcel!, fetcher);
    expect(context.listing.status).toBe("active_match");
    expect(context.zoning).toMatchObject({ status: "reported", district: "PDP(SF)" });
    expect(countyListingHold([{ action: "flow_diligence_report", summary: { countyContext: context } }], apn)).toBe(true);
  });
  it("never turns a failed source into clearance or clears an earlier listing hold", async () => {
    const fetcher = fixture() as typeof fetch;
    const parcel = (await hernandoParcel(apn, "candidate", fetcher))!;
    const context = await hernandoContext(parcel, fixture(false, true) as typeof fetch);
    expect(context.listing.status).toBe("unavailable");
    const prior = { action: "flow_diligence_report", summary: { countyContext: {
      parcelId: apn, listing: { status: "active_match" },
    } } };
    expect(countyListingHold([{ action: "flow_diligence_report", summary: { countyContext: context } }, prior], apn)).toBe(true);
    const clear = await hernandoContext(parcel, fetcher);
    expect(clear.listing.status).toBe("no_match_in_feed");
    expect(countyListingHold([{ action: "flow_diligence_report", summary: { countyContext: clear } }, prior], apn)).toBe(false);
  });
  it("rejects mismatched or improved parcels", async () => {
    const bad = vi.fn(async () => response([{ attributes: {
      PARCEL_NUMBER: apn, PARCEL_KEY: 123456, LAND_SQFT: 11125, STRUCTURE_COUNT: 1,
    }, geometry: { rings: [ring] } }])) as typeof fetch;
    expect(await hernandoParcel(apn, "candidate", bad)).toBeNull();
  });
});
