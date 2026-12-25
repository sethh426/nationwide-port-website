import React from "react";
import { test, vi, expect } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { BuyerReview } from "./BuyerReview";
test("pauses and reconfirms the precise displayed buyer row", () => {
  const save = vi.fn();
  const item = {
    name: "Example",
    buyer: "buyer",
    index: 1,
    status: "Reconfirm",
    revision: "old",
    confirmedOn: undefined,
    rules: { state: "FL", budget: 35000, strictBudget: true },
  };
  render(<BuyerReview rows={[item]} save={save} />);
  try {
    fireEvent.click(screen.getByText("Pause these criteria"));
    expect(save).toHaveBeenCalledWith({
      buyer: "buyer",
      index: 1,
      revision: "old",
      pause: true,
    });
    fireEvent.change(screen.getByLabelText("Confirmed on"), {
      target: { value: "2026-06-01" },
    });
    fireEvent.change(screen.getByLabelText("Buyer communication reference"), {
      target: { value: "Buyer response" },
    });
    fireEvent.change(screen.getByLabelText("Ceiling in USD"), {
      target: { value: "22000" },
    });
    fireEvent.click(screen.getByLabelText(/confirmed this entire/));
    fireEvent.click(screen.getByText("Save confirmed criteria"));
    expect(save.mock.calls.at(-1)?.[0]).toMatchObject({
      buyer: "buyer",
      index: 1,
      confirmed: true,
      confirmedOn: "2026-06-01",
      rules: { budget: "22000", strictBudget: "true" },
    });
  } finally {
    cleanup();
  }
});
