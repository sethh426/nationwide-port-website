import React from "react";
import {render,screen,fireEvent,cleanup} from "@testing-library/react";
import {afterEach,it,expect,vi} from "vitest";
import {NationalCoverage} from "./NationalCoverage";
const codes="AK AL AR AZ CA CO CT DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY".split(" ");
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("renders all 50 states and exposes selected evidence without inventing production status",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>({ok:true,json:async()=>({states:codes.map(state=>({state,stage:state==="MA"?"production_verified":state==="IN"?"live_tested":"unresearched",productionEnabled:state==="MA"}))})})));
  render(<NationalCoverage onUnauthorized={()=>{}}/>);
  const tile=await screen.findByRole("button",{name:"Indiana, In development"});
  expect(screen.getAllByRole("button",{name:/, (Operational|In development|Not researched)$/})).toHaveLength(50);
  fireEvent.click(tile);
  expect(tile.getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("heading",{name:"Indiana"})).toBeTruthy();
  expect(screen.getByText("live tested")).toBeTruthy();
});
it("reports unavailable data instead of showing a fictional map",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>({ok:false,status:503})));
  render(<NationalCoverage onUnauthorized={()=>{}}/>);
  await screen.findByText("Coverage unavailable. Retry to refresh.");
  expect(screen.queryByRole("button",{name:"Indiana, In development"})).toBeNull();
});
