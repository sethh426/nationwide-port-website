import {mkdir,readFile,writeFile,rename,unlink} from "node:fs/promises";
import {join} from "node:path";
import {createHash,randomUUID} from "node:crypto";
const digest=(b:Uint8Array)=>createHash("sha256").update(b).digest("hex");
export async function acquireArchive(config:{directory:string;url:string;approvedOrigin:string;maxBytes:number;maxAgeMs:number},validate:(bytes:Uint8Array)=>Promise<void>,fetcher:typeof fetch=fetch){
 const url=new URL(config.url);
 if(url.protocol!=="https:"||url.origin!==config.approvedOrigin||url.username||url.password||!Number.isSafeInteger(config.maxBytes)||config.maxBytes<4||config.maxBytes>128*1024*1024||!Number.isSafeInteger(config.maxAgeMs)||config.maxAgeMs<0)throw Error("Invalid archive policy");
 await mkdir(config.directory,{recursive:true,mode:0o700});
 const key=digest(Buffer.from(url.href)),manifest=join(config.directory,key+".json");
 try{
 const m=JSON.parse(await readFile(manifest,"utf8"));
 if(!/^[a-f0-9]{64}$/.test(m.sha256)||!Number.isFinite(m.fetchedAt)||m.fetchedAt>Date.now()||Date.now()-m.fetchedAt>config.maxAgeMs)throw Error("Stale cache");
 const bytes=await readFile(join(config.directory,m.sha256+".zip"));
 if(bytes.length>config.maxBytes||digest(bytes)!==m.sha256)throw Error("Corrupt cache");
 await validate(bytes);
 return {bytes,sha256:m.sha256,fetchedAt:m.fetchedAt,cached:true};
 }catch{/* No unvalidated fallback. */}
 const response=await fetcher(url.href,{redirect:"error",signal:AbortSignal.timeout(120000)});
 if(!response.ok||!response.body)throw Error("Archive unavailable");
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>config.maxBytes)throw Error("Archive exceeds budget");chunks.push(value);}}finally{await reader.cancel();}
 const bytes=Buffer.concat(chunks);
 if(bytes.length<4||bytes.readUInt32LE(0)!==0x04034b50)throw Error("Not a ZIP archive");
 await validate(bytes);
 const sha256=digest(bytes),fetchedAt=Date.now();
 async function atomic(path:string,data:Uint8Array|string){const tmp=path+"."+randomUUID();try{await writeFile(tmp,data,{mode:0o600,flag:"wx"});await rename(tmp,path);}finally{await unlink(tmp).catch(()=>{});}}
 await atomic(join(config.directory,sha256+".zip"),bytes);
 await atomic(manifest,JSON.stringify({sha256,fetchedAt}));
 return {bytes,sha256,fetchedAt,cached:false};
}
// Run from a background worker, not an HTTP request. Validator must inspect ZIP structure and schema before publication.
