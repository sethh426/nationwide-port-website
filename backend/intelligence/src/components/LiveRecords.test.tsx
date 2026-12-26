import React, {useState} from "react";
import {afterEach, expect, it, vi} from "vitest";
import {cleanup, fireEvent, render, screen} from "@testing-library/react";
import {LiveRecords} from "./LiveRecords";

vi.mock("./SavedParcels", () => ({SavedParcels: () => <input aria-label="Parcel notes" defaultValue=""/>}));
vi.mock("./BuyerIntelligence", () => ({BuyerIntelligence: () => {
  const [value, setValue] = useState("");
  return <input aria-label="Buyer notes" value={value} onChange={e => setValue(e.target.value)}/>;
}}));
vi.mock("./DealWorkspace", () => ({DealWorkspace: () => <div>Deals</div>}));
vi.mock("./RevenueDashboard", () => ({RevenueDashboard: () => <div>Revenue panel</div>}));
vi.mock("./OutreachLog", () => ({OutreachLog: () => null}));
vi.mock("./SellerContact", () => ({SellerContact: () => null}));
vi.mock("./LeadManager", () => ({LeadManager: () => null}));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("keeps visited pipeline workspaces mounted when switching tabs", () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([])));
  render(<LiveRecords onUnauthorized={vi.fn()}/>);
  fireEvent.click(screen.getByRole("button", {name: "Buyers"}));
  fireEvent.change(screen.getByLabelText("Buyer notes"), {target: {value: "Draft criteria"}});
  fireEvent.click(screen.getByRole("button", {name: "Properties"}));
  expect(screen.queryByRole("textbox", {name: "Buyer notes"})).toBeNull();
  fireEvent.click(screen.getByRole("button", {name: "Buyers"}));
  expect((screen.getByLabelText("Buyer notes") as HTMLInputElement).value).toBe("Draft criteria");
});

it("opens properties on an explicit request without losing the previous workspace", () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([])));
  const onUnauthorized = vi.fn();
  const {rerender} = render(<LiveRecords onUnauthorized={onUnauthorized}/>);
  fireEvent.click(screen.getByRole("button", {name: "Buyers"}));
  fireEvent.change(screen.getByLabelText("Buyer notes"), {target: {value: "Keep this"}});
  rerender(<LiveRecords onUnauthorized={onUnauthorized} propertiesRequest={1}/>);
  expect(screen.getByRole("button", {name: "Properties"}).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", {name: "Buyers"}));
  expect((screen.getByLabelText("Buyer notes") as HTMLInputElement).value).toBe("Keep this");
  rerender(<LiveRecords onUnauthorized={onUnauthorized} propertiesRequest={2}/>);
  expect(screen.getByRole("button", {name: "Properties"}).getAttribute("aria-pressed")).toBe("true");
});
