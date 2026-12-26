import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BuyerLandWorkspace } from "./BuyerLandWorkspace";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const buyer = "11111111-1111-1111-1111-111111111111";
const market = { buyer, index: 1, revision: "rev-1" };
const rows = [{ buyer, index: 1, name: "Example buyer", status: "Current", revision: "rev-1" }];
it("loads the selected buyer area into land search and preserves its revision", async () => {
  const calls: any[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    const v = JSON.parse(String(init.body)); calls.push(v);
    if (v.action === "buyerDirectory") return Response.json({ confirmations: rows });
    return Response.json({ enabled: true, markets: [
      { ...market, state: "FL", town: "Test", zip: "33935", county: "36", min: 1, max: 2, section: "", exclude: "" },
    ], rows: [], counts: {}, total: 0 });
  }));
  render(<BuyerLandWorkspace scope={{ all: false, ids: [buyer], market }} request={1}
    onScopeChange={vi.fn()} onOpen={vi.fn()} onBuyers={vi.fn()} onPipeline={vi.fn()} onUnauthorized={vi.fn()}/>);
  await screen.findByText("Search Florida records");
  expect(calls).toContainEqual(expect.objectContaining({ action: "parcels", all: false, ids: [buyer] }));
  expect((screen.getByLabelText("Search area") as HTMLSelectElement).value).toBe("0");
});
it("holds stale buyer selections instead of widening the search", async () => {
  const change = vi.fn();
  const fetcher = vi.fn(async () => Response.json({ confirmations: [{ ...rows[0], status: "Reconfirm" }] }));
  vi.stubGlobal("fetch", fetcher);
  render(<BuyerLandWorkspace scope={{ all: false, ids: [buyer], market }} request={1}
    onScopeChange={change} onOpen={vi.fn()} onBuyers={vi.fn()} onPipeline={vi.fn()} onUnauthorized={vi.fn()}/>);
  await screen.findByRole("alert");
  expect(fetcher).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Select all current buyers" }));
  expect(change).toHaveBeenCalledWith({ all: true, ids: [] });
});
