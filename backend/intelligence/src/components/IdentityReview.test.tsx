import React from "react";
import { afterEach, expect, test, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { resolveIdentity } from "../../server/owner-identity";
import { IdentityReview } from "./IdentityReview";

afterEach(cleanup);
const on = "2026-01-20";
const blocked = { dnc: new Set<string>(), addresses: new Set<string>() };

test("compares a free record without starting a search or saving a verified contact", () => {
  const execute = vi.fn();
  render(
    <IdentityReview
      resolution={resolveIdentity([], [], blocked, on)}
      revision="reviewed"
      canResearch
      execute={execute}
    />,
  );
  fireEvent.click(screen.getByText(/Compare an existing record/));
  for (const [label, value] of [
    ["Original domain", "first.invalid"],
    ["Profile name", "Sample Person"],
    [
      "Current street, unit, city, state and ZIP",
      "101 Example St, Test, FL 33101",
    ],
    ["Profile phone", "2025550101"],
    ["Evidence date", on],
    ["Record reference", "Example item"],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  expect(execute).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText(/I verified permitted use/));
  fireEvent.click(screen.getByText("Compare and save evidence"));
  expect(execute).toHaveBeenCalledTimes(1);
  expect(execute).toHaveBeenCalledWith(
    "identityRecord",
    expect.objectContaining({
      revision: "reviewed",
      authorized: true,
      name: "Sample Person",
      origin: "first.invalid",
      phone: "2025550101",
      on,
    }),
  );
});

test("only the chosen channel and direct outcome are submitted and suppressed values are absent", () => {
  const execute = vi.fn();
  const resolution = resolveIdentity(
    [
      {
        on,
        source: "first.invalid",
        origin: "first.invalid",
        finding: {
          grade: "Exact",
          reason: "Matched",
          phones: ["2025550101", "2025550102"],
          emails: ["private@example.invalid"],
        },
      },
    ],
    [],
    { ...blocked, dnc: new Set(["2025550102"]) },
    on,
  );
  render(
    <IdentityReview
      resolution={resolution}
      revision="reviewed"
      canResearch={false}
      execute={execute}
    />,
  );
  expect(screen.queryByText("2025550102")).toBeNull();
  expect(screen.queryByText(/Compare an existing record/)).toBeNull();
  const phone = screen.getByText(/••• 0101/);
  fireEvent.click(phone);
  const scope = within(phone.closest("details")!);
  fireEvent.change(scope.getByLabelText("Direct evidence"), {
    target: { value: "wrong" },
  });
  fireEvent.change(scope.getByLabelText("Evidence date"), {
    target: { value: on },
  });
  fireEvent.change(scope.getByLabelText("Record reference"), {
    target: { value: "Direct record" },
  });
  fireEvent.click(scope.getByLabelText(/I checked direct evidence/));
  fireEvent.click(scope.getByText("Record outcome"));
  expect(execute).toHaveBeenCalledWith("identityReview", {
    revision: "reviewed",
    field: "phone",
    value: "2025550101",
    outcome: "wrong",
    reference: "Direct record",
    authorized: true,
    on,
  });
});
