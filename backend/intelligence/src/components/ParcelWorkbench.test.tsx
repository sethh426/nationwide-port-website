import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { ParcelWorkbench } from "./ParcelWorkbench";
import { clearBuyerScope, saveSearchProgress } from "../lib/buyer-scope";
afterEach(cleanup);
const market = {
  revision: "criteria",
  buyer: "b",
  index: 0,
  zip: "33935",
  county: "36",
  name: "Example",
  min: 0.23,
  max: 0.32,
};
const check = {
  ...market,
  status: "Check listing",
  reasons: ["ZIP 33935"],
  reject: [],
  needs: [],
  revision: "reviewed",
};
const row = {
  id: "p",
  apn: "example-parcel",
  state: "FL",
  checks: [check],
  fits: 1,
};
const data = {
  enabled: true,
  rows: [row],
  counts: { "Check listing": 1, Incomplete: 0, Excluded: 0 },
  markets: [market],
  total: 1,
};
const props = {
  scope: { all: false, ids: ["b"] },
  onCreated: vi.fn(),
  onUnauthorized: vi.fn(),
};
it("scans sequentially, aggregates skipped reasons, and separates owner research", async () => {
  const calls: string[] = [];
  const call = vi.fn(async (action: string, args: any) => {
    calls.push(action);
    if (action === "bounds") return { start: 1, end: 8 };
    if (action === "discover")
      return {
        scanned: 3,
        added: 1,
        existing: 0,
        skipped: [{ reason: "wrong size", count: 2 }],
        next: args.cursor.start === 1 ? { start: 4, end: 8 } : null,
      };
    return data;
  });
  render(<ParcelWorkbench {...props} call={call} />);
  const search = await screen.findByText("Search Florida records");
  expect((search as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox", { name: /Allow sending/ }));
  fireEvent.click(search);
  await screen.findByText("Search complete");
  expect(calls).toEqual([
    "parcels",
    "bounds",
    "discover",
    "discover",
    "parcels",
  ]);
  expect(screen.getByText("wrong size").parentElement?.textContent).toContain(
    "4",
  );
  fireEvent.click(screen.getByText("Record listing check"));
  fireEvent.click(screen.getByText("Research owner and open seller record"));
  expect(calls).not.toContain("research");
  fireEvent.change(screen.getByLabelText("Listing source and date checked"), {
    target: { value: "Test check" },
  });
  fireEvent.change(screen.getByLabelText("Checked on"), {
    target: { value: "2026-01-01" },
  });
  fireEvent.change(screen.getByLabelText(/Current listing review/), {
    target: { value: "clear" },
  });
  fireEvent.change(screen.getByLabelText(/Second independent listing/), {
    target: { value: "Other record" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: /I checked/ }));
  fireEvent.click(screen.getByText("Research owner and open seller record"));
  await waitFor(() => expect(props.onCreated).toHaveBeenCalledWith(row, check));
  expect(call.mock.calls.at(-1)?.[1]).toMatchObject({
    id: "p",
    source: "Test check",
    offMarket: true,
    revision: "reviewed",
    index: 0,
    buyer: "b",
  });
});
it("does not launch searches for missing buyer ZIP or offer research on held parcels", async () => {
  const call = vi.fn(async () => ({
    ...data,
    markets: [],
    rows: [{ ...row, fits: 0, status: "Incomplete" }],
  }));
  render(<ParcelWorkbench {...props} call={call} />);
  await screen.findByText("example-parcel");
  expect(screen.queryByText("Record listing check")).toBeNull();
  expect(screen.queryByText("Search Florida records")).toBeNull();
  expect(call).toHaveBeenCalledTimes(1);
});

it("requires an Indiana county and explicit consent before searching", async () => {
  const call = vi.fn(async (action: string, args: any) => {
    if (action === "bounds") return { start: 0, end: 100000 };
    if (action === "discover") return { scanned: 0, added: 0, existing: 0, skipped: [], next: null };
    return { ...data, markets: [{ ...market, state: "IN", zip: "46805", county: undefined }] };
  });
  render(<ParcelWorkbench {...props} call={call}/>);
  const search = await screen.findByText("Search Indiana records");
  const consent = screen.getByRole("checkbox", { name: /Allow sending/ }) as HTMLInputElement;
  expect(consent.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Indiana county FIPS"), { target: { value: "18003" } });
  expect(consent.disabled).toBe(false);
  fireEvent.click(consent);
  fireEvent.click(search);
  await screen.findByText("Search complete");
  expect(call).toHaveBeenCalledWith("bounds", expect.objectContaining({ county: "18003", searchConsent: true }), expect.any(AbortSignal));
  expect(call).toHaveBeenCalledWith("discover", expect.objectContaining({ county: "18003" }), expect.any(AbortSignal));
});

it("holds changed area revisions until the operator selects the current area", async () => {
  const call = vi.fn(async () => ({ ...data, markets: [{ ...market, revision: "new" }] }));
  render(<ParcelWorkbench {...props} scope={{ all: false, ids: ["b"],
    market: { buyer: "b", index: 0, revision: "old" } }} call={call}/>);
  await screen.findByText(/previously selected area changed/);
  expect(screen.queryByText("Search Florida records")).toBeNull();
  fireEvent.change(screen.getByLabelText("Search area"), { target: { value: "0" } });
  expect(await screen.findByText("Search Florida records")).toBeTruthy();
});

it("restores a saved cursor without automatically starting a search", async () => {
  saveSearchProgress(market, { start: 10, end: 20 });
  const call = vi.fn(async () => data);
  try {
    render(<ParcelWorkbench {...props} call={call}/>);
    await screen.findByText(/Saved search position restored/);
    expect(call).toHaveBeenCalledTimes(1);
    expect((screen.getByText("Continue search") as HTMLButtonElement).disabled).toBe(true);
  } finally { clearBuyerScope(); }
});

it("requires parcel-specific evidence for additional buyer restrictions", async () => {
  const call = vi.fn(async () => ({ ...data, rows: [{ ...row,
    checks: [{ ...check, notes: true, conditions: "Paved roads only" }] }] }));
  render(<ParcelWorkbench {...props} call={call}/>);
  await screen.findByText("Paved roads only");
  expect(screen.getByLabelText("Parcel-specific evidence or review reference")).toBeTruthy();
  expect((screen.getByLabelText(/I verified this parcel satisfies/) as HTMLInputElement).required).toBe(true);
});
