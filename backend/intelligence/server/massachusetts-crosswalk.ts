import {normalizeMunicipality} from "./massachusetts-jurisdiction.js";
const endpoint="https://services1.arcgis.com/hGdibHYSPO59RG1h/ArcGIS/rest/services/Massachusetts_Municipalities_Hosted/FeatureServer/0/query";
export async function retrieveMunicipalities(fetcher:typeof fetch=fetch){
 const url=new URL(endpoint);
 url.search=new URLSearchParams({f:"json",where:"1=1",outFields:"TOWN_ID,TOWN,COUNTY,FIPS_STCO",returnGeometry:"false",orderByFields:"TOWN_ID",resultRecordCount:"351"}).toString();
 const response=await fetcher(url,{redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok||!response.body)throw Error("Municipality source unavailable");
 const reader=response.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1000000)throw Error("Crosswalk response too large");chunks.push(value);}}finally{await reader.cancel();}
 const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(data.error||data.exceededTransferLimit||!Array.isArray(data.features)||data.features.length!==351)throw Error("Incomplete municipality crosswalk");
 const now=new Date().toISOString();
 const rows=data.features.map((f:{attributes:Record<string,unknown>})=>normalizeMunicipality(f.attributes,url.href,now));
 if(new Set(rows.map((r:ReturnType<typeof normalizeMunicipality>)=>r.townId)).size!==351)throw Error("Duplicate municipality ID");
 return rows as ReturnType<typeof normalizeMunicipality>[];
}

type Municipalities=Awaited<ReturnType<typeof retrieveMunicipalities>>;
let cached:{rows:Municipalities;expires:number}|undefined;
let pending:Promise<Municipalities>|undefined;
let retryAfter=0;
const maxStale=7*86400000;
export async function getMunicipalities():Promise<Municipalities>{
 if(cached&&cached.expires>Date.now())return cached.rows;
 if(cached&&Date.now()<retryAfter&&Date.now()<cached.expires+maxStale)return cached.rows;
 if(!pending)pending=retrieveMunicipalities().then(rows=>{cached={rows,expires:Date.now()+86400000};retryAfter=0;return rows;}).catch(error=>{retryAfter=Date.now()+60000;if(cached&&Date.now()<cached.expires+maxStale)return cached.rows;throw error;}).finally(()=>{pending=undefined;});
 return pending;
}
