import {describe,it,expect,vi} from "vitest";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {acquireArchive} from "./archive-cache.js";
describe("archive cache",()=>{
 it("reuses validated persisted bytes",async()=>{const directory=await mkdtemp(join(tmpdir(),"port-"));try{const c={directory,url:"https://example.invalid/a.zip",approvedOrigin:"https://example.invalid",maxBytes:100,maxAgeMs:60000};const f=vi.fn(async()=>new Response(new Uint8Array([80,75,3,4,1])));const v=vi.fn(async()=>{});expect((await acquireArchive(c,v,f)).cached).toBe(false);expect((await acquireArchive(c,v,f)).cached).toBe(true);expect(f).toHaveBeenCalledTimes(1);expect(v).toHaveBeenCalledTimes(2);}finally{await rm(directory,{recursive:true,force:true});}});
 it("rejects invalid archive without publication",async()=>{const directory=await mkdtemp(join(tmpdir(),"port-"));try{const c={directory,url:"https://example.invalid/a.zip",approvedOrigin:"https://example.invalid",maxBytes:100,maxAgeMs:60000};const f=vi.fn(async()=>new Response(new Uint8Array([80,75,3,4,1])));await expect(acquireArchive(c,async()=>{throw Error("schema")},f)).rejects.toThrow("schema");expect((await acquireArchive(c,async()=>{},f)).cached).toBe(false);expect(f).toHaveBeenCalledTimes(2);}finally{await rm(directory,{recursive:true,force:true});}});
});
