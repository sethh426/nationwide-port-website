// Allen County GIS Current Owner Data table; no mailing or contact fields requested.
const endpoint="https://gis.acimap.us/services/rest/services/CFW/Parcels_With_Ownership_Information/MapServer/1/query";
export async function researchAllenOwner(assessmentId:string,fetcher:typeof fetch=fetch){
 if(!/^\d{18}$/.test(assessmentId)||!assessmentId.startsWith("02"))throw Error("Invalid Allen County state parcel key");
 const url=new URL(endpoint);
 url.search=new URLSearchParams({f:"json",where:"UnformattedStateKey = '"+assessmentId+"'",outFields:"UnformattedStateKey,OwnerofRecord,PayYear",returnGeometry:"false",resultRecordCount:"2"}).toString();
 const response=await fetcher(url,{redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok||!response.body)throw Error("Allen owner source unavailable");
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>100000)throw Error("Response too large");chunks.push(value);}}finally{await reader.cancel();}
 const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(data.error||!Array.isArray(data.features)||data.features.length>1||data.exceededTransferLimit===true)throw Error("Ambiguous or invalid owner response");
 if(!data.features.length)return null;
 const a=data.features[0].attributes;
 if(a?.UnformattedStateKey!==assessmentId)throw Error("Owner parcel identity mismatch");
 const retrievedAt=new Date().toISOString();
 const reported=(value:unknown)=>typeof value==="string"&&value.trim()||typeof value==="number"&&Number.isFinite(value)?{status:"reported" as const,value:String(value).trim(),sourceUrl:url.href,retrievedAt}:{status:"unknown" as const};
 return {owner:reported(a.OwnerofRecord),assessmentYear:reported(null),payYear:reported(a.PayYear),deedBook:reported(null),deedPage:reported(null),registeredLandId:reported(null),ownershipVerified:false};
}
