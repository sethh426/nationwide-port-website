import {floridaFields} from "./florida-fields.js";
import {FLORIDA_SOURCE} from "./florida-source.js";
// Raw diagnostic probe only. County codes and land use semantics require official review.
export async function probeFlorida(fetcher:typeof fetch=fetch,offset=0,county?:number,parcelId?:string,includeOwner=false){
 if(includeOwner&&parcelId===undefined)throw Error("Owner lookup requires exact parcel");
 if(!Number.isSafeInteger(offset)||offset<0)throw Error("Invalid offset");
 if(county!==undefined&&(!Number.isInteger(county)||county<11||county>77))throw Error("Invalid county");
 if(parcelId!==undefined&&(county===undefined||typeof parcelId!=="string"||!parcelId.trim()||parcelId.length>300))throw Error("Invalid parcel ID");
 const where="PARCEL_ID IS NOT NULL"+(county===undefined?"":" AND CO_NO = "+county+" AND DOR_UC = '000'")+(parcelId===undefined?"":" AND PARCEL_ID = '"+parcelId.replace(/'/g,"''")+"'");
 const url=new URL(FLORIDA_SOURCE.endpoint+"/query");
 url.search=new URLSearchParams({f:"json",where,outFields:"OBJECTID,PARCEL_ID,CO_NO,DOR_UC,ASMNT_YR,JV,PHY_ADDR1,PHY_CITY,PHY_ZIPCD,LND_SQFOOT,S_LEGAL"+(includeOwner?",OWN_NAME":""),returnGeometry:"false",orderByFields:"OBJECTID",resultRecordCount:"5",resultOffset:String(offset)}).toString();
 const r=await fetcher(url,{redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok||!r.body)throw Error("Florida source unavailable");
 const reader=r.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1000000)throw Error("Response too large");chunks.push(value);}}finally{await reader.cancel();}
 const d=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(d.error||!Array.isArray(d.features)||d.features.length>5)throw Error("Invalid Florida response");
 if(d.exceededTransferLimit&&!d.features.length)throw Error("Empty truncated Florida page");
 const retrievedAt=new Date().toISOString();
 const records=d.features.map((f:any)=>{const a=f.attributes;if(!Number.isSafeInteger(a?.OBJECTID)||typeof a.PARCEL_ID!=="string"||!a.PARCEL_ID.trim()||a.CO_NO==null)throw Error("Invalid Florida parcel identity");if(county!==undefined&&(Number(a.CO_NO)!==county||String(a.DOR_UC)!=="000"))throw Error("Florida filter mismatch");if(parcelId!==undefined&&a.PARCEL_ID!==parcelId)throw Error("Florida exact lookup mismatch");return {...(parcelId && !includeOwner?{physical:floridaFields(a,url.href,retrievedAt)}:{}),objectId:a.OBJECTID,parcelId:a.PARCEL_ID,countyCode:String(a.CO_NO),classification:a.DOR_UC??null,assessmentYear:a.ASMNT_YR??null,justValue:a.JV??null,assessorOwner:includeOwner&&typeof a.OWN_NAME==="string"?a.OWN_NAME.trim()||null:null};});
 if(parcelId!==undefined&&(records.length>1||d.exceededTransferLimit))throw Error("Ambiguous Florida parcel identity");
 if(new Set(records.map((r:any)=>r.objectId)).size!==records.length)throw Error("Duplicate Florida feature");
 return {count:records.length,records,fields:Object.keys(d.features[0]?.attributes??{}),sourceUrl:url.href,retrievedAt,nextOffset:d.exceededTransferLimit||records.length===5?offset+records.length:null};
}
