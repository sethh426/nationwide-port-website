import {TEXAS_SOURCE} from "./texas-source.js";
// Raw research records only: no vacancy inference from zero improvement value.
export async function queryTexas(countyFips:string,offset=0,fetcher:typeof fetch=fetch,parcelId?:string){
 if(!/^48\d{3}$/.test(countyFips)||Number(countyFips.slice(2))<1||Number(countyFips.slice(2))>507||Number(countyFips.slice(2))%2!==1)throw Error("Invalid county");
 if(!Number.isSafeInteger(offset)||offset<0)throw Error("Invalid offset");
 if(parcelId!==undefined&&(typeof parcelId!=="string"||!parcelId.trim()||parcelId.length>300))throw Error("Invalid parcel ID");
 const url=new URL(TEXAS_SOURCE.endpoint+"/query");
 const where="fips = '"+countyFips+"' AND prop_id IS NOT NULL"+(parcelId===undefined?"":" AND prop_id = '"+parcelId.replace(/'/g,"''")+"'");
 url.search=new URLSearchParams({f:"json",where,outFields:"objectid,prop_id,fips,stat_land_use,loc_land_use,land_value,imp_value,legal_area,lgl_area_unit,tax_year,situs_addr,situs_city,date_acq",returnGeometry:"false",orderByFields:"objectid",resultRecordCount:"25",resultOffset:String(offset)}).toString();
 const response=await fetcher(url,{redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!response.ok||!response.body)throw Error("Texas source unavailable");
 const reader=response.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1000000)throw Error("Response too large");chunks.push(value);}}finally{await reader.cancel();}
 const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(data.error||!Array.isArray(data.features)||data.features.length>25||data.exceededTransferLimit&&!data.features.length)throw Error("Invalid Texas response");
 const records=data.features.map((f:{attributes:Record<string,unknown>})=>{const a=f.attributes;if(!a||!Number.isSafeInteger(a.objectid)||typeof a.prop_id!=="string"||!a.prop_id.trim()||a.fips!==countyFips||parcelId!==undefined&&a.prop_id!==parcelId)throw Error("Texas identity mismatch");return {objectId:a.objectid,parcelId:a.prop_id,countyFips,stateUse:a.stat_land_use??null,localUse:a.loc_land_use??null,landValue:a.land_value??null,improvementValue:a.imp_value??null,area:a.legal_area??null,areaUnit:a.lgl_area_unit??null,taxYear:a.tax_year??null,address:a.situs_addr??null,city:a.situs_city??null,acquired:a.date_acq??null};});
 if(new Set(records.map((r:{objectId:unknown})=>r.objectId)).size!==records.length||parcelId!==undefined&&records.length>1)throw Error("Ambiguous Texas identity");
 return {records,nextOffset:data.exceededTransferLimit||records.length===25?offset+records.length:null,sourceUrl:url.href,retrievedAt:new Date().toISOString(),vacancyVerified:false,ownershipVerified:false,buildabilityVerified:false};
}
