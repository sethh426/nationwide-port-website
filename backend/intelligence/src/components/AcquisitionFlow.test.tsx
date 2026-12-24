import React from "react";
import { test, vi, expect } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AcquisitionFlow } from "./AcquisitionFlow";
test("preview is read only, import scopes the board and explains results", async () => {
  const inputs: any[] = [];
  const stub = vi.fn(async (url: string, init: RequestInit) => {
    const v = JSON.parse(String(init.body));
    inputs.push(v);
    return new Response(
      JSON.stringify(
        v.action === "board"
          ? {
              columns: "name,state,source",
              buyers: [],
              sellerCount: 1,
              parcels: [],
              counts: { Matched: 1, Review: 0, Excluded: 0 },
              matches: v.all
                ? []
                : [
                    {
                      buyer: "b",
                      buyerName: "Test",
                      index: 0,
                      name: "Test seller",
                      seller: "s",
                      property: "Test",
                      reasons: ["State FL"],
                      needs: [],
                      reject: [],
                    },
                  ],
            }
          : { rows: 1, names: ["Test"], issues: [], added: 1, ids: ["b"] },
      ),
    );
  });
  vi.stubGlobal("fetch", stub);
  try {
    render(<AcquisitionFlow onUnauthorized={vi.fn()} close={vi.fn()} />);
    fireEvent.change(await screen.findByLabelText("Buyer CSV"), {
      target: {
        files: [
          { size: 25, text: async () => "name,state,source\nTest,FL,test" },
        ],
      },
    });
    const btn = await screen.findByText("Import and match");
    expect(inputs.map((x) => x.action)).toEqual(["board", "preview"]);
    fireEvent.click(btn);
    await screen.findByText("State FL");
    expect(inputs.at(-1)).toMatchObject({
      action: "board",
      all: false,
      ids: ["b"],
    });
  } finally {
    cleanup();
    vi.unstubAllGlobals();
  }
});
