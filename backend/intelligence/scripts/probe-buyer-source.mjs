// Explicit operator invocation only. No credentials, company names or database writes.
const base="https://data.cityofchicago.org";
async function read(path){
 const response=await fetch(base+path,{signal:AbortSignal.timeout(10000),redirect:"error"});
 if(!response.ok||!response.headers.get("content-type")?.includes("json"))throw Error("Unexpected response: "+response.status);
 const reader=response.body.getReader();let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2000000)throw Error("Response exceeds limit");chunks.push(value);}}finally{await reader.cancel();}
 return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
try{
 const metadata=await read("/api/views/ydr8-5enu.json");
 const fields=new Set(metadata.columns.map(c=>c.fieldName));
 const required=["id","permit_type","issue_date",...Array.from({length:15},(_,i)=>["contact_"+(i+1)+"_type","contact_"+(i+1)+"_name"]).flat()];
 const missing=required.filter(f=>!fields.has(f));
 const count=await read("/resource/ydr8-5enu.json?%24select=count%28%2A%29");
 if(!Array.isArray(count)||!/^\d+$/.test(String(count[0]?.count)))throw Error("Unexpected aggregate schema");
 console.log(JSON.stringify({checkedAt:new Date().toISOString(),missing,recordCount:count[0].count,permissionApproved:false},null,2));
 if(missing.length)process.exitCode=1;
}catch(error){console.error("Source probe failed:",error.message);process.exitCode=1;}
