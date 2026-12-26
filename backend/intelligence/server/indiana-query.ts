import {PARCEL_SOURCE_REGISTRY} from "./parcel-registry.js";
export async function queryIndiana(countyFips:string,offset=0,fetcher:typeof fetch=fetch,assessmentId?:string,vacantOnly=false,archive2025=false,zip?:string,limit=25){
 if(assessmentId!==undefined&&(typeof assessmentId!=="string"||!assessmentId.trim()||assessmentId.length>300))throw Error("Invalid assessment ID");
 if(!/^18\d{3}$/.test(countyFips)||Number(countyFips.slice(2))<1||Number(countyFips.slice(2))>183||Number(countyFips.slice(2))%2!==1||!Number.isSafeInteger(offset)||offset<0)throw Error("Invalid Indiana jurisdiction or offset");
 if(zip!==undefined&&!/^\d{5}$/.test(zip))throw Error("Invalid ZIP");
 if(!Number.isSafeInteger(limit)||limit<1||limit>25)throw Error("Invalid page size");
 const url=new URL((archive2025?"https://gisdata.in.gov/server/rest/services/Hosted/Parcel_Boundaries_of_Indiana_2025/FeatureServer/0":PARCEL_SOURCE_REGISTRY["IN-001"].endpoint)+"/query");
 url.search=new URLSearchParams({f:"json",where:"county_fips = '"+countyFips+"' AND state_parcel_id IS NOT NULL AND state_parcel_id <> ''"+(assessmentId===undefined?"":" AND state_parcel_id = '"+assessmentId.replace(/'/g,"''")+"'")+(zip===undefined?"":" AND (dlgf_prop_address_zip = '"+zip+"' OR dlgf_prop_address_zip LIKE '"+zip+"-%')")+(vacantOnly?" AND dlgf_prop_class_code IN ('500','501','502','503','504','505')":""),outFields:"objectid,state_parcel_id,county_fips,dlgf_prop_class_code,dlgf_prop_address,dlgf_prop_address_city,dlgf_prop_address_zip",returnGeometry:"false",orderByFields:"objectid",resultOffset:String(offset),resultRecordCount:String(limit)}).toString();
 const response=await fetcher(url,{redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok||!response.body)throw Error("Indiana source unavailable");
 const reader=response.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1000000)throw Error("Response too large");chunks.push(value);}}finally{await reader.cancel();}
 const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(data.error||!Array.isArray(data.features)||data.features.length>limit)throw Error("Invalid Indiana response");
 const retrievedAt=new Date().toISOString();
 const records=data.features.map((f:any)=>{const a=Object.fromEntries(Object.entries(f.attributes??{}).map(([k,v])=>[k.toLowerCase(),v])) as Record<string,any>;if(String(a.county_fips)!==countyFips||typeof a.state_parcel_id!=="string"||!a.state_parcel_id.trim()||!Number.isSafeInteger(a.objectid))throw Error("Invalid parcel identity: "+JSON.stringify({fields:Object.keys(a),countyMatches:String(a.county_fips)===countyFips,parcelType:typeof a.state_parcel_id,parcelPresent:!!a.state_parcel_id,objectIdType:typeof a.objectid}));return {state:"IN",countyFips,assessmentId:a.state_parcel_id,objectId:a.objectid,classification:a.dlgf_prop_class_code??null,siteAddress:typeof a.dlgf_prop_address==="string"?a.dlgf_prop_address.trim()||null:null,city:typeof a.dlgf_prop_address_city==="string"?a.dlgf_prop_address_city.trim()||null:null,zip:typeof a.dlgf_prop_address_zip==="string"?a.dlgf_prop_address_zip.trim()||null:null,sourceUrl:url.href,retrievedAt,buildabilityVerified:false,availabilityVerified:false};});
 if(zip!==undefined&&records.some((r:any)=>!new RegExp("^"+zip+"(?:-\\d{4})?$").test(r.zip??"")))throw Error("ZIP mismatch");
 if(vacantOnly&&records.some((r:any)=>!/^50[0-5]$/.test(String(r.classification))))throw Error("Vacant classification mismatch");
 if(assessmentId!==undefined&&records.some((r:any)=>r.assessmentId!==assessmentId))throw Error("Exact parcel identity mismatch");
 if(data.exceededTransferLimit===true&&!records.length)throw Error("Empty truncated page");
 if(new Set(records.map((r:any)=>r.objectId)).size!==records.length)throw Error("Duplicate feature identity");
 return {records,nextOffset:data.exceededTransferLimit===true||records.length===limit?offset+records.length:null};
}
