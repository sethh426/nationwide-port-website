import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BuyerTextEntry } from "./BuyerTextEntry";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("previews text and saves unconfirmed criteria through the existing import", async () => {
  const fetcher = vi.fn(async (url: string, _init?: RequestInit) => Response.json(url.endsWith("/preview") ? {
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
  const body = JSON.parse(String(fetcher.mock.calls[1][1]?.body));
  expect(body.action).toBe("import");
  expect(body.csv).toContain('"false"');
  expect(saved).toHaveBeenCalledOnce();
});
