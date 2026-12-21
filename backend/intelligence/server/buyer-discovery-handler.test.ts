import {describe,it,expect,vi} from "vitest";
vi.mock("./buyer-review-service.js",()=>({reviewChicagoCandidate:vi.fn()}));
import {createBuyerDiscoveryHandler} from "./buyer-discovery-handler.js";
const path="/api/admin/buyer-discovery/chicago";
const req={session:"fixture",method:"GET",path};
const setup=()=>({authorize:vi.fn().mockResolvedValue(undefined),config:()=>({approved:true,enabled:true}),discover:vi.fn().mockResolvedValue({candidates:[],reviewGroups:[],retrievedAt:"fixture",persisted:false}),review:vi.fn().mockResolvedValue({id:"fixture",duplicate:false})});
describe("buyer discovery HTTP handler",()=>{
 it("ignores unrelated routes",async()=>expect(await createBuyerDiscoveryHandler(setup())({...req,path:"/other"})).toBeNull());
 it("blocks unauthorized requests",async()=>{const d=setup();d.authorize.mockRejectedValue(new Error());expect((await createBuyerDiscoveryHandler(d)(req))?.status).toBe(401);expect(d.discover).not.toHaveBeenCalled();});
 it("blocks disabled sources",async()=>{const d={...setup(),config:()=>({approved:false,enabled:true})};expect((await createBuyerDiscoveryHandler(d)(req))?.status).toBe(503);expect(d.discover).not.toHaveBeenCalled();});
 it("blocks cross-origin review",async()=>expect((await createBuyerDiscoveryHandler(setup())({...req,path:path+"/review",method:"POST",origin:"https://example.org",contentType:"application/json"}))?.status).toBe(403));
 it("limits retrieval requests",async()=>{const d=setup(),handler=createBuyerDiscoveryHandler(d);for(let i=0;i<6;i++)expect((await handler(req))?.status).toBe(200);expect((await handler(req))?.status).toBe(429);expect(d.discover).toHaveBeenCalledTimes(6);});
});
