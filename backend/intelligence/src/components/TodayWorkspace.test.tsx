// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TodayWorkspace } from "./TodayWorkspace";

const props = { onBuyers: vi.fn(), onDiscovery: vi.fn(), onPipeline: vi.fn(),
  onOpen: vi.fn(), onUnauthorized: vi.fn() };
const row = { seller: "11111111-1111-1111-1111-111111111111",
  buyer: "22222222-2222-2222-2222-222222222222", index: 0, name: "Example",
  property: "Example parcel", buyerName: "Example buyer", status: "Review",
  guide: { next: { title: "Check off-market status", instruction: "Review two sources." }, state: "in_progress" } };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
it("opens the precise reviewed pair from the primary action", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({
    buyers: [{}], confirmations: [{ status: "Current" }],
    counts: { Priority: 1, Matched: 0, Review: 1 }, matches: [row],
  })));
  render(<TodayWorkspace {...props}/>);
  await screen.findByText("Check off-market status");
  fireEvent.click(screen.getByRole("button", { name: /Open review/ }));
  expect(props.onOpen).toHaveBeenCalledWith({ seller: row.seller, buyer: row.buyer, index: 0 });
});
it("does not suggest discovery when status is unavailable", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw Error(); }));
  render(<TodayWorkspace {...props}/>);
  await screen.findByText("Today’s status is unavailable");
  expect(screen.queryByRole("button", { name: /Open land search/ })).toBeNull();
});
it("asks for confirmed demand before searching", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({
    buyers: [{}], confirmations: [], counts: { Priority: 0, Matched: 0, Review: 0 }, matches: [],
  })));
  render(<TodayWorkspace {...props}/>);
  await screen.findByText("Confirm buyer criteria");
  fireEvent.click(screen.getByRole("button", { name: /Open buyers/ }));
  expect(props.onBuyers).toHaveBeenCalledOnce();
});
