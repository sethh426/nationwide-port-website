import {FLORIDA_SOURCE} from "./florida-source.js";
// Raw diagnostic probe only. County codes and land use semantics require official review.
export async function probeFlorida(fetcher:typeof fetch=fetch,offset=0){
 if(!Number.isSafeInteger(offset)||offset<0)throw Error("Invalid offset");
 const url=new URL(FLORIDA_SOURCE.endpoint+"/query");
 url.search=new URLSearchParams({f:"json",where:"PARCEL_ID IS NOT NULL",outFields:"OBJECTID,PARCEL_ID,CO_NO,DOR_UC,ASMNT_YR,JV",returnGeometry:"false",orderByFields:"OBJECTID",resultRecordCount:"5",resultOffset:String(offset)}).toString();
 const r=await fetcher(url,{redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok||!r.body)throw Error("Florida source unavailable");
 const reader=r.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1000000)throw Error("Response too large");chunks.push(value);}}finally{await reader.cancel();}
 const d=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(d.error||!Array.isArray(d.features)||!d.features.length||d.features.length>5)throw Error("Invalid Florida response");
 const records=d.features.map((f:any)=>{const a=f.attributes;if(!Number.isSafeInteger(a?.OBJECTID)||typeof a.PARCEL_ID!=="string"||!a.PARCEL_ID.trim()||a.CO_NO==null)throw Error("Invalid Florida parcel identity");return {objectId:a.OBJECTID,parcelId:a.PARCEL_ID,countyCode:String(a.CO_NO)};});
 if(new Set(records.map((r:any)=>r.objectId)).size!==records.length)throw Error("Duplicate Florida feature");
 return {count:records.length,records,fields:Object.keys(d.features[0].attributes??{}),sourceUrl:url.href};
}
