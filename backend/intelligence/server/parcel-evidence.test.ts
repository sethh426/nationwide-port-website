import { describe, it, expect } from "vitest";
import { reported, screenParcel, type ParcelEvidence } from "./parcel-evidence.js";
const unknown = { status: "unknown" } as const;
const parcel: ParcelEvidence = {state:"IN",county:"Marion",apn:"test-only",acreage:unknown,zoning:unknown,legalAccess:unknown,utilities:unknown,floodHazard:unknown,wetlands:unknown};
describe("parcel evidence", () => {
  it("never treats missing fields as verified buildability", () => {
    expect(screenParcel(parcel)).toMatchObject({status:"incomplete",buildabilityVerified:false});
    expect(screenParcel(parcel).unknown).toHaveLength(6);
  });
  it("flags reported hazards", () => {
    const floodHazard = reported(true,"https://example.com/fixture","2026-01-01T00:00:00Z");
    expect(screenParcel({...parcel,floodHazard}).status).toBe("review_required");
  });
  it("rejects insecure evidence URLs", () => {
    expect(() => reported(true,"http://example.com","2026-01-01")).toThrow();
  });
});
