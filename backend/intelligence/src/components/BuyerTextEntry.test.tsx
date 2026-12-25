import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BuyerTextEntry } from "./BuyerTextEntry";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("previews text and saves unconfirmed criteria through the existing import", async () => {
  const fetcher = vi.fn(async (url: string, _init?: RequestInit) => Response.json(url.endsWith("/status") ? { sufficientResources: true, state: "on_demand" } : url.endsWith("/preview") ? {
    tokenCount: 19, tokenLimit: 1024, tokenizer: "Qwen2.5-0.5B-Instruct",
    drafts: [{ area: "Spring Hill", town: "Spring Hill", state: "FL", flCounty: "37", zip: "",
      minAcres: "0.23", maxAcres: "", budget: "60000", strictBudget: true,
      section: "", excludedSections: "", notes: "Spring Hill under $60k", issues: [], blocked: false }],
  } : { added: 1, issues: [] }));
  vi.stubGlobal("fetch", fetcher);
  const saved = vi.fn();
  render(<BuyerTextEntry onUnauthorized={vi.fn()} onSaved={saved}/>);
  fireEvent.change(screen.getByPlaceholderText("Buyer or company"), { target: { value: "Example Buyer" } });
  fireEvent.change(screen.getByLabelText("Buyer criteria"), { target: { value: "Spring Hill under $60k" } });
  fireEvent.click(screen.getByRole("button", { name: "Extract criteria" }));
  await screen.findByText(/19 \/ 1024 tokens/);
  fireEvent.click(screen.getByRole("button", { name: "Save unconfirmed drafts" }));
  await screen.findByText(/Demand remains unconfirmed/);
  const body = JSON.parse(String(fetcher.mock.calls.find(([url]) => url.endsWith("/pipeline"))?.[1]?.body));
  expect(body.action).toBe("import");
  expect(body.csv).toContain('"false"');
  expect(saved).toHaveBeenCalledOnce();
});

it("blocks confirmation when the model flags a mismatch", async () => {
  const draft = { area: "Spring Hill", town: "Spring Hill", state: "FL", flCounty: "27", zip: "",
    minAcres: "0.23", maxAcres: "", budget: "60000", strictBudget: true, section: "",
    excludedSections: "", notes: "Spring Hill under $60k", issues: [], blocked: false };
  const fetcher = vi.fn(async (url: string) => {
    if (url.endsWith("/status")) return Response.json({ sufficientResources: true, state: "on_demand" });
    if (url.endsWith("/review")) return Response.json({ id: "abc", state: "loading" });
    return Response.json({ state: "complete", preview: { tokenCount: 19, tokenLimit: 1024,
      tokenizer: "Qwen2.5-0.5B-Instruct", drafts: [draft] },
      reviews: [{ area: "Spring Hill", status: "review", detail: "Qwen flagged a possible mismatch." }] });
  });
  vi.stubGlobal("fetch", fetcher);
  render(<BuyerTextEntry onUnauthorized={vi.fn()} onSaved={vi.fn()}/>);
  fireEvent.change(screen.getByLabelText("Buyer criteria"), { target: { value: draft.notes } });
  fireEvent.click(screen.getByRole("button", { name: "Extract + Qwen review" }));
  await screen.findByText(/Qwen flagged a possible mismatch/, {}, { timeout: 7000 });
  expect((screen.getByRole("checkbox", { name: /I directly confirmed/ }) as HTMLInputElement).disabled).toBe(true);
}, 10000);
