import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ParcelQualificationReview } from "./ParcelQualificationReview";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const id = "12345678-1234-1234-1234-123456789abc";
const buyer = "12345678-1234-1234-1234-123456789def";
it("shows the hold, checks selected buyer and opens the focused pipeline", async () => {
  const onContinue = vi.fn();
  const base = {
    parcelId: id, transactionAuthorized: false, status: "research_required",
    retrievedAt: new Date().toISOString(), geometryStatus: "reported", geometrySourceUrl: null,
    parcelScreen: { sourceUrl: "https://example.gov/parcel", retrievedAt: new Date().toISOString(),
      vintage: 2026, acres: 13.34, address: "Example Road", town: "Example", zip: "33935",
      landUseCode: "000", structureCount: 1, landOnly: false, addressMatchesSaved: true },
    cadastralArea: { acres: 13.35 }, site: null, valuation: null,
    maximumAcquisitionOfferCents: null, assignmentMarginCents: null, reasons: [],
    hazards: { qualification: { missing: [], blockers: [], concerns: [] } }, buyerFit: null,
  };
  const requests: any[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)); requests.push(body);
    if (url.includes("/pipeline")) return Response.json({ buyers: [{ id: buyer, index: 0, name: "Buyer", area: "FL" }] });
    return Response.json({ ...base, buyerFit: body.buyer ? {
      buyer, index: 0, name: "Buyer", status: "incompatible", reasons: [], needs: [],
      reject: ["Reported building"],
    } : null });
  }));
  render(<ParcelQualificationReview id={id} assessmentId="example" onUnauthorized={() => {}} onContinue={onContinue}/>);
  fireEvent.click(screen.getByText("Run qualification"));
  await screen.findByText("Hold for review");
  const select = await screen.findByLabelText("Check against buyer criteria");
  await waitFor(() => expect((select as HTMLSelectElement).disabled).toBe(false));
  fireEvent.change(select, { target: { value: buyer + ":0" } });
  fireEvent.click(screen.getByText("Check buyer fit"));
  await screen.findByText("Reported building");
  expect(requests).toContainEqual({ buyer, index: 0 });
  expect(screen.getByText("No · mismatch")).toBeTruthy();
  fireEvent.click(screen.getByText("Open in Acquisitions"));
  expect(onContinue).toHaveBeenCalledWith("example");
});
