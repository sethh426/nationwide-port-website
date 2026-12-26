import { describe, it, expect } from "vitest";
import { candidateFit, type ParcelScreen } from "./candidate-fit.js";
import { parseBuyers } from "../matching.js";
import { today } from "../evidence-policy.js";
const box = parseBuyers("name,source,state,town,minAcres,maxAcres,budget,demandConfirmed,confirmedOn,flCounty\nBuyer,source,FL,Example,1,20,100000,true," + today() + ",36")[0];
const screen: ParcelScreen = {
  sourceUrl: "https://example.gov/record", retrievedAt: new Date().toISOString(), vintage: 2026,
  acres: 13.34, address: "Example Road", town: "Example", zip: "33935",
  landUseCode: "000", structureCount: 0, landOnly: true, addressMatchesSaved: true,
};
const buyer = { id: "buyer", name: "Buyer", index: 0, box };
const parcel = { state: "FL", county: "36", assessmentId: "example", screen };
const reviewed = { ...buyer, reviewedMatch: true, reviewedFacts: { state: "FL", county: "36", apn: "example", acres: 13.34 } };
describe("buyer qualification", () => {
  it("never promotes a physical screen to a complete match without current reviewed evidence", () => {
    expect(candidateFit(buyer, parcel).status).toBe("unverified");
    expect(candidateFit(reviewed, parcel).status).toBe("confirmed");
  });
  it("rejects a reported structure or out-of-range acreage", () => {
    expect(candidateFit(reviewed, { ...parcel, screen: { ...screen, structureCount: 1, landOnly: false } }).status).toBe("incompatible");
    expect(candidateFit(reviewed, { ...parcel, screen: { ...screen, acres: 21 } }).status).toBe("incompatible");
  });
  it("holds when identity, address, section, or source evidence is missing or changed", () => {
    expect(candidateFit(reviewed, { ...parcel, screen: null }).status).toBe("unverified");
    expect(candidateFit(reviewed, { ...parcel, screen: { ...screen, addressMatchesSaved: false } }).status).toBe("unverified");
    expect(candidateFit({ ...reviewed, reviewedFacts: { ...reviewed.reviewedFacts, apn: "other" } }, parcel).status).toBe("unverified");
    expect(candidateFit({ ...reviewed, box: { ...box, section: "2" } }, parcel).status).toBe("unverified");
  });
});
