import React from "react";
import { expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { UnconfiguredBuyers } from "./UnconfiguredBuyers";
it("attaches confirmed criteria to the existing buyer ID", () => {
  const save = vi.fn();
  render(<UnconfiguredBuyers rows={[{ buyer: "id", name: "Existing buyer", revision: "r", available: true },
    { buyer: "blocked", name: "Restricted buyer", revision: "s", available: false }]} busy={false} save={save}/>);
  try {
    expect(screen.getByText("Inactive or contact restricted")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Record confirmed criteria" }));
    fireEvent.change(screen.getByLabelText("State code"), { target: { value: "FL" } });
    fireEvent.change(screen.getByLabelText("Price ceiling USD"), { target: { value: "25000" } });
    fireEvent.change(screen.getByLabelText("Town"), { target: { value: "Example" } });
    fireEvent.change(screen.getByLabelText("Buyer communication reference"), { target: { value: "Direct email" } });
    fireEvent.change(screen.getByLabelText("Confirmed on"), { target: { value: "2026-12-25" } });
    fireEvent.click(screen.getByLabelText(/directly confirmed/));
    fireEvent.click(screen.getByRole("button", { name: "Save confirmed criteria to this buyer" }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({
      buyer: "id", revision: "r", confirmed: true, rules: expect.objectContaining({ state: "FL", budget: "25000" }),
    }));
  } finally { cleanup(); }
});
