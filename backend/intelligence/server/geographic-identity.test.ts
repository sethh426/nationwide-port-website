import {describe,it,expect} from "vitest";
import {STATE_FIPS,parcelIdentity} from "./geographic-identity.js";
import {US_STATES} from "./national-coverage.js";
describe("geographic identity",()=>{
 it("maps all fifty states uniquely",()=>{expect(Object.keys(STATE_FIPS).sort()).toEqual([...US_STATES].sort());expect(new Set(Object.values(STATE_FIPS)).size).toBe(50);});
 it("preserves leading zeros and separates counties",()=>{expect(parcelIdentity("AL","01001","001")).not.toEqual(parcelIdentity("AL","01003","001"));expect(parcelIdentity("AL","01001","001")).not.toEqual(parcelIdentity("AL","01001","1"));});
 it("rejects cross-state and malformed identifiers",()=>{expect(()=>parcelIdentity("FL","18001","A")).toThrow();expect(()=>parcelIdentity("AL","1001","A")).toThrow();expect(()=>parcelIdentity("AL","01000","A")).toThrow();});
});
