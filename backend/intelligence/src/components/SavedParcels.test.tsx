// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SavedParcels } from "./SavedParcels";

vi.mock("./ParcelQualificationReview", () => ({ ParcelQualificationReview: () => null }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("filters the loaded parcels by address, location and parcel ID", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([
    { id: "1", state: "FL", assessment_id: "FL-001", status: "research",
      evidence: { jurisdiction: { town: { value: "LaBelle" }, county: { value: "Hendry" } },
        record: { siteAddress: { value: "3rd Road" } } } },
    { id: "2", state: "IN", assessment_id: "IN-002", status: "research",
      evidence: { jurisdiction: { town: { value: "Fort Wayne" } },
        record: { siteAddress: { value: "Main Street" } } } },
  ])));
  render(<SavedParcels onUnauthorized={vi.fn()}/>);
  await screen.findByText("3rd Road");
  const search = screen.getByRole("searchbox", { name: "Search saved parcels" });
  for (const query of ["  hendry ", "fl-001", "3RD ROAD"]) {
    fireEvent.change(search, { target: { value: query } });
    expect(screen.getByText("3rd Road")).toBeTruthy();
    expect(screen.queryByText("Main Street")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("1 of 2");
  }
  fireEvent.change(search, { target: { value: "missing" } });
  expect(screen.getByRole("status").textContent).toContain("0 of 2");
  fireEvent.change(search, { target: { value: "" } });
  expect(screen.getByText("Main Street")).toBeTruthy();
});
