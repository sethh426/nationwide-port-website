import React from "react";
import { test, vi, expect } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AcquisitionFlow } from "./AcquisitionFlow";

test("directory separates buyer review from import tools and matching", async () => {
  const inputs: any[] = [];
  const stub = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/buyer-draft")) return Response.json({draft:null,revision:0});
    if (url.endsWith("/buyer-model/status")) return Response.json({});
    const v = JSON.parse(String(init?.body)); inputs.push(v);
    if (v.action === "parcels") return Response.json({enabled:false,markets:[],rows:[],counts:{},total:0});
    return Response.json(v.action === "board" ? {
      columns:"name,state,source", buyers:[{id:"b",name:"Test buyer"}],
      confirmations:[{buyer:"b",index:0,name:"Test buyer",status:"Current",revision:"r",
        confirmedOn:"2026-12-25",rules:{town:"Spring Hill",state:"FL",budget:60000}}],
      sellerCount:1, counts:{Priority:0,Matched:0,Review:0,Excluded:0},matches:[]
    } : {rows:1,names:["Test"],issues:[],added:1,ids:["b"]});
  });
  vi.stubGlobal("fetch", stub);
  try {
    render(<AcquisitionFlow onUnauthorized={vi.fn()} close={vi.fn()}/>);
    await screen.findByRole("heading",{name:"Test buyer"});
    expect(screen.queryByText("Import buyer criteria", {selector:"summary", exact:true})?.closest("[style*=none]")).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"View criteria"}));
    expect(screen.getByText(/Last confirmation/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:/Find matching parcels/}));
    await screen.findByRole("combobox",{name:"Buyer list"});
    expect(inputs).toContainEqual(expect.objectContaining({action:"board",all:false,ids:["b"]}));
    fireEvent.click(screen.getByRole("button",{name:"Tools"}));
    expect(screen.getByLabelText("Buyer CSV")).toBeTruthy();
  } finally { cleanup(); vi.unstubAllGlobals(); }
});

test("opens a requested opportunity and clears the resume position when returning", async () => {
  const pair = { seller: "11111111-1111-1111-1111-111111111111",
    buyer: "22222222-2222-2222-2222-222222222222", index: 0 };
  const onSelectionChange = vi.fn();
  const stub = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/buyer-draft")) return Response.json({draft:null,revision:0});
    if (url.endsWith("/buyer-model/status")) return Response.json({});
    const v = JSON.parse(String(init?.body));
    if (v.action === "detail") return Response.json({
      name: "Example seller", property: "Example parcel", facts: {}, jobs: [],
      criteria: { state: "FL" }, result: { reasons: [], needs: [], reject: [],
        gate: { pass: false, stage: 3, reason: "Check listings" } },
      guide: { completed: 2, total: 13, state: "in_progress", steps: [],
        next: { id: "listing", section: "facts", title: "Check off-market status", instruction: "Review two sources." } },
    });
    return Response.json({ columns:"name,state,source", buyers:[{id:pair.buyer,name:"Test buyer"}],
      confirmations:[], sellerCount:1, counts:{Priority:1,Matched:0,Review:1,Excluded:0}, matches:[] });
  });
  vi.stubGlobal("fetch", stub);
  try {
    render(<AcquisitionFlow onUnauthorized={vi.fn()} close={vi.fn()}
      openRequest={{key:1,pair}} onSelectionChange={onSelectionChange}/>);
    await screen.findByRole("heading",{name:"Example seller"});
    expect(onSelectionChange).toHaveBeenCalledWith(pair);
    fireEvent.click(screen.getByRole("button",{name:/Check off-market status/}));
    expect(screen.getByText("Off-market evidence",{selector:"summary"}).parentElement?.hasAttribute("open")).toBe(true);
    fireEvent.click(screen.getByRole("button",{name:"Back to results"}));
    expect(onSelectionChange).toHaveBeenLastCalledWith(null);
  } finally { cleanup(); vi.unstubAllGlobals(); }
});
