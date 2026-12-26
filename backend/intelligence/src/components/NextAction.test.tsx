import React from "react";
import {afterEach, expect, it, vi} from "vitest";
import {cleanup, fireEvent, render, screen} from "@testing-library/react";
import {OverviewAction} from "./NextAction";

afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("recommends land discovery only when current demand exists and no priority match is reported",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>Response.json({
    buyers:[{id:"b"}], confirmations:[{status:"Current"}], sellerCount:0, counts:{Priority:0}
  })));
  const onDiscovery=vi.fn();
  render(<OverviewAction onBuyers={vi.fn()} onDiscovery={onDiscovery} onUnauthorized={vi.fn()}/>);
  await screen.findByText("Find candidate land");
  fireEvent.click(screen.getByRole("button",{name:/Open land search/}));
  expect(onDiscovery).toHaveBeenCalledOnce();
});
it("does not recommend discovery when the status check fails",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>{throw Error();}));
  render(<OverviewAction onBuyers={vi.fn()} onDiscovery={vi.fn()} onUnauthorized={vi.fn()}/>);
  await screen.findByText("Check workspace status");
});
