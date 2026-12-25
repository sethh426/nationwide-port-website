import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ReleaseCheck } from "./ReleaseCheck";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function setup(audit: Response) {
  const fetcher = vi.fn(async (url: string) => {
    if (url === "/api/admin/release") return Response.json({
      commit: "a".repeat(40), access: { writable: true, parcels: true, inquiries: true, activity: true },
      discovery: true, paidFlag: false, deliveryFlag: false, checkedAt: new Date().toISOString(),
    });
    if (url === "/api/admin/connections") return audit;
    throw Error("Unexpected request");
  });
  vi.stubGlobal("fetch", fetcher);
  const next = vi.fn();
  const unauthorized = vi.fn();
  render(<ReleaseCheck onUnauthorized={unauthorized} onNext={next}/>);
  return { fetcher, next, unauthorized };
}

it("checks connections only on request and offers the next step", async () => {
  const { fetcher, next } = setup(Response.json({
    database: { status: "connected" }, apify: { auth: "Authenticated", billingReviewed: false },
    buyers: { activeBuyerRecords: 4, currentWithBudgetAndArea: 2, matches: 1 },
    docusign: { deliveryEnabled: false, templates: {} },
  }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  expect(screen.queryByText(/Next · Review buyers/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Verify live connections" }));
  await screen.findByText("Authenticated");
  expect(screen.getByText("connected")).toBeTruthy();
  expect(fetcher).toHaveBeenCalledWith("/api/admin/connections", expect.objectContaining({ method: "POST" }));
  fireEvent.click(screen.getByRole("button", { name: /Next · Review buyers/ }));
  expect(next).toHaveBeenCalledOnce();
});

it("shows a retry without advancing when the check fails", async () => {
  setup(new Response(null, { status: 503 }));
  fireEvent.click(screen.getByRole("button", { name: "Verify live connections" }));
  await screen.findByRole("alert");
  expect(screen.queryByText(/Next · Review buyers/)).toBeNull();
  expect(screen.getByRole("button", { name: "Verify live connections" })).toBeTruthy();
});

it("reports an expired session", async () => {
  const { unauthorized } = setup(new Response(null, { status: 401 }));
  fireEvent.click(screen.getByRole("button", { name: "Verify live connections" }));
  await waitFor(() => expect(unauthorized).toHaveBeenCalledOnce());
});
