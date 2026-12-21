import { describe, it, expect } from "vitest";
import { retrieveParcelPage } from "./parcel-source.js";
const source = {endpoint:"https://example.com/FeatureServer/0",state:"FL",county:"Fixture",apnField:"APN",acreageField:"ACRES"};
describe("parcel retrieval", () => {
  it("preserves reported acreage and unknown zoning", async () => {
    const fetcher: typeof fetch = async () => new Response(JSON.stringify({features:[{attributes:{APN:"fixture",ACRES:0.5}}],exceededTransferLimit:true}));
    const result = await retrieveParcelPage(source,0,fetcher);
    expect(result.nextOffset).toBe(1);
    expect(result.parcels[0].acreage).toMatchObject({status:"reported",value:0.5});
    expect(result.parcels[0].zoning).toEqual({status:"unknown"});
  });
  it("rejects API errors", async () => {
    const fetcher: typeof fetch = async () => new Response(JSON.stringify({error:{code:400}}));
    await expect(retrieveParcelPage(source,0,fetcher)).rejects.toThrow();
  });
  it("rejects invalid field names before requesting data", async () => {
    const fetcher: typeof fetch = async () => { throw new Error("unexpected network request"); };
    await expect(retrieveParcelPage({...source,apnField:"bad field"},0,fetcher)).rejects.toThrow("Invalid field");
  });
});
