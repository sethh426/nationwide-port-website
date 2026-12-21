import {describe,it,expect} from "vitest";
import {chicagoDiscoveryConfig,createBuyerDiscoveryLimiter} from "./buyer-discovery-config.js";
describe("buyer discovery configuration",()=>{
 it("defaults to disabled and unapproved",()=>expect(chicagoDiscoveryConfig({})).toEqual({approved:false,enabled:false}));
 it("requires independent explicit flags",()=>expect(chicagoDiscoveryConfig({PORT_ENABLE_CHICAGO_BUYER_DISCOVERY:"true"})).toEqual({approved:false,enabled:true}));
 it("does not accept truthy alternatives",()=>expect(chicagoDiscoveryConfig({PORT_ENABLE_CHICAGO_BUYER_DISCOVERY:"1",PORT_CHICAGO_BUYER_SOURCE_APPROVED:"TRUE"})).toEqual({approved:false,enabled:false}));
 it("limits requests and resets the window",()=>{const allow=createBuyerDiscoveryLimiter(2,1000);expect(allow(100)).toBe(true);expect(allow(101)).toBe(true);expect(allow(102)).toBe(false);expect(allow(1100)).toBe(true);});
});
