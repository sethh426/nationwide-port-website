import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AdminAccess } from "./AdminAccess";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("opens the seller filter and saved parcel review directly from the overview", async () => {
  const candidate = {
    id: "00000000-0000-0000-0000-000000000001",
    state: "FL",
    assessment_id: "TEST-42",
    status: "saved",
    evidence: { jurisdiction: {}, record: { siteAddress: { value: "Test parcel" } } },
  };
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (path: string) => {
    if (path === "/api/admin/status") return Response.json({});
    if (path === "/api/admin/inquiries") return Response.json([]);
    if (path === "/api/admin/properties") return Response.json([candidate]);
    if (path.endsWith("/qualification")) {
      return Response.json({ error: "Qualification awaiting activation" }, { status: 503 });
    }
    return Response.json({}, { status: 404 });
  }));

  render(<AdminAccess />);
  fireEvent.click(await screen.findByRole("button", { name: "Review seller leads" }));
  const leadType = screen.getByRole<HTMLSelectElement>("combobox", { name: "Lead type" });
  expect(leadType.value).toBe("landowner");
  fireEvent.change(leadType, { target: { value: "builder" } });
  expect(leadType.value).toBe("builder");

  fireEvent.click(screen.getByRole("button", { name: "Overview" }));
  fireEvent.click(screen.getByRole("button", { name: "Run parcel review" }));
  const parcelSearch = screen.getByRole("searchbox", { name: "Search saved parcels" });
  await screen.findByRole("heading", { name: "Test parcel" });
  fireEvent.change(parcelSearch, { target: { value: "unknown" } });
  expect(screen.queryByRole("heading", { name: "Test parcel" })).toBeNull();
  fireEvent.change(parcelSearch, { target: { value: "test-42" } });
  fireEvent.click(screen.getByRole("button", { name: "Run qualification" }));
  await screen.findByText("Parcel qualification is awaiting activation.");
});

it("shows the reported capability and returns to passkey sign-in on expiration", async () => {
  let expired = false;
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (path: string) => {
    if (path === "/api/admin/status") {
      return expired
        ? Response.json({}, { status: 401 })
        : Response.json({ capabilities: { parcelQualification: true } });
    }
    return Response.json({}, { status: 404 });
  }));

  render(<AdminAccess />);
  fireEvent.click(await screen.findByRole("button", { name: "Workflows" }));
  await screen.findByText("Enabled");
  expect(screen.getByRole("heading", { name: "Apify" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /run apify/i })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Overview" }));
  expired = true;
  fireEvent.click(screen.getByRole("button", { name: "Workflows" }));
  await screen.findByRole("button", { name: "Sign in with passkey" });
  expect(screen.queryByRole("heading", { name: "Integrations" })).toBeNull();
});
