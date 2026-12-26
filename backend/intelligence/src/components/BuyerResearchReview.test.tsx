// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BuyerResearchReview } from "./BuyerResearchReview";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("requires source review and imports historical evidence as unconfirmed with restrictions", async () => {
  const fetcher = vi.fn(async () => Response.json({ added: 1, issues: ["Christopher Alan Homes · opted out"] }));
  vi.stubGlobal("fetch", fetcher);
  const saved = vi.fn();
  render(<BuyerResearchReview onUnauthorized={vi.fn()} onSaved={saved}/>);
  expect(screen.getByRole("button", { name: "Preview research record" })).toHaveProperty("disabled", true);
  fireEvent.change(screen.getByLabelText("Date checked"), { target: { value: "2020-01-01" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Preview research record" }));
  await screen.findByText("Ready to save as unconfirmed research.");
  expect(saved).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Save unconfirmed record" }));
  await vi.waitFor(() => expect(saved).toHaveBeenCalledOnce());
  const body = JSON.parse((fetcher.mock.calls[1] as unknown as [string, RequestInit])[1].body as string);
  expect(body.action).toBe("import");
  expect(body.csv).toContain('"false","true"');
});
