import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BuyerTextEntry } from "./BuyerTextEntry";

const preview = {
  tokenCount: 19, tokenLimit: 1024, tokenizer: "Qwen2.5-0.5B-Instruct",
  drafts: [{ area: "Spring Hill", town: "Spring Hill", state: "FL", flCounty: "37", zip: "",
    minAcres: "0.23", maxAcres: "", budget: "60000", strictBudget: true,
    section: "", excludedSections: "", notes: "Spring Hill under $60k", issues: [], blocked: false }],
};
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("reviews areas progressively and saves unconfirmed criteria", async () => {
  const fetcher = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.endsWith("/buyer-draft")) return Response.json({ draft: null, revision: 0, ok: true });
    if (url.endsWith("/preview")) return Response.json(preview);
    return Response.json({ added: 1, issues: [] });
  });
  vi.stubGlobal("fetch", fetcher);
  const saved = vi.fn();
  render(<BuyerTextEntry onUnauthorized={vi.fn()} onSaved={saved}/>);
  await screen.findByText("Your draft saves automatically");
  fireEvent.change(screen.getByPlaceholderText("Buyer or company"), { target: { value: "Example Buyer" } });
  fireEvent.change(screen.getByLabelText("Buyer criteria"), { target: { value: "Spring Hill under $60k" } });
  fireEvent.click(screen.getByRole("button", { name: /Organize criteria/ }));
  await screen.findByText("Review areas");
  expect(screen.getByText("Spring Hill").closest("details")?.open).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Save unconfirmed drafts" }));
  await screen.findByText(/Demand remains unconfirmed/);
  const call = fetcher.mock.calls.find(([url]) => url.endsWith("/pipeline"));
  const body = JSON.parse(String(call?.[1]?.body));
  expect(body.action).toBe("import");
  expect(body.csv).toContain('"false"');
  expect(saved).toHaveBeenCalledOnce();
});

it("restores a saved draft without restoring confirmation", async () => {
  const draft = { name: "Example Buyer", text: "Spring Hill under $60k", reference: "", date: "", preview };
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ draft, revision: Date.now() })));
  render(<BuyerTextEntry onUnauthorized={vi.fn()} onSaved={vi.fn()}/>);
  await screen.findByText("Draft restored");
  expect((screen.getByPlaceholderText("Buyer or company") as HTMLInputElement).value).toBe("Example Buyer");
  expect(screen.getByText("Review areas")).toBeTruthy();
  await waitFor(() => expect(screen.getByRole("button", { name: "Save unconfirmed drafts" })).toBeTruthy());
});


it("guides a flagged tier through review before direct confirmation", async () => {
  const flagged = { ...preview, drafts: [{ ...preview.drafts[0], budget: "", blocked: true,
    issues: ["Multiple prices or tiers. Separate the price conditions before confirming."] }] };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.endsWith("/buyer-draft")) return Response.json({ draft: null, revision: 0 });
    if (url.endsWith("/preview")) return Response.json(flagged);
    return Response.json({ sufficientResources: true, state: "on_demand" });
  }));
  render(<BuyerTextEntry onUnauthorized={vi.fn()} onSaved={vi.fn()}/>);
  await screen.findByText("Your draft saves automatically");
  fireEvent.change(screen.getByLabelText("Buyer criteria"), { target: { value: "Spring Hill criteria" } });
  fireEvent.click(screen.getByRole("button", { name: /Organize criteria/ }));
  await screen.findByText("Review areas");
  fireEvent.click(screen.getByText("Spring Hill"));
  const check = screen.getByLabelText(/I checked and corrected this row/) as HTMLInputElement;
  expect(check.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Price ceiling in USD"), { target: { value: "60000" } });
  expect(check.disabled).toBe(false);
  fireEvent.click(check);
  fireEvent.click(screen.getByText("Confirm directly with buyer (optional)"));
  fireEvent.change(screen.getByLabelText("Buyer communication reference"), { target: { value: "Buyer call" } });
  fireEvent.change(screen.getByLabelText("Confirmation date"), { target: { value: "2026-12-25" } });
  expect((screen.getByLabelText(/I directly confirmed every displayed criterion/) as HTMLInputElement).disabled).toBe(false);
});
