// @vitest-environment jsdom
import React from "react";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { it, vi, expect, afterEach } from "vitest";
import { ListReview } from "./ListReview";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("only requests the same-origin review after a click and clears results", async () => {
  const request = vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          items: [
            {
              name: "Test owner",
              property: "Lot",
              ending: "0101",
              stage: "Check identity",
            },
          ],
          eligible: 1,
          duplicates: 0,
          held: 0,
        }),
      ),
  );
  vi.stubGlobal("fetch", request);
  render(<ListReview onUnauthorized={vi.fn()} />);
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Run list review"));
  await screen.findByText("Test owner");
  expect(request).toHaveBeenCalledWith(
    "/api/admin/list-review",
    expect.objectContaining({ method: "POST", cache: "no-store", body: "{}" }),
  );
  fireEvent.click(screen.getByText("Clear screen"));
  expect(screen.queryByText("Test owner")).toBeNull();
});
