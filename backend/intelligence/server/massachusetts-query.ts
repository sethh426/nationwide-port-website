import {MASSACHUSETTS_SOURCE} from "./massachusetts-source.js";
import {normalizeMassachusettsRecord} from "./massachusetts-record.js";
export async function queryMassachusetts(townId:number,fetcher:typeof fetch=fetch,assessmentId?:string,includeOwner=false){
 if(!Number.isInteger(townId)||townId<1||townId>351)throw Error("Invalid town ID");
 if(assessmentId!==undefined&&(typeof assessmentId!=="string"||!assessmentId.trim()||assessmentId.length>300))throw Error("Invalid assessment ID");
 const exact=assessmentId===undefined?"":` AND PROP_ID = '${assessmentId.replace(/'/g,"''")}'`;
 const url=new URL(MASSACHUSETTS_SOURCE.endpoint+"/query");
 url.search=new URLSearchParams({f:"json",where:`TOWNID_UC IN ('${townId}_1300','${townId}_1310','${townId}_131V') AND TOWN_ID = ${townId} AND PROP_ID IS NOT NULL AND POLY_TYPE IN ('FEE','TAX')${exact}`,outFields:"POLY_TYPE,OBJECTID,PROP_ID,TOWN_ID,LOC_ID,MAP_PAR_ID,CITY,SITE_ADDR,USE_CODE,USE_DESC,ZONING,LAND_VAL,BLDG_VAL,OTHER_VAL,FY,LOT_SIZE,LOT_UNITS,LS_PRICE,LS_DATE,LS_BOOK,LS_PAGE,REG_ID"+(includeOwner?",OWNER1":""),returnGeometry:"false",orderByFields:"OBJECTID",resultRecordCount:"25"}).toString();
 const response=await fetcher(url,{redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok||!response.body)throw Error("MassGIS unavailable");
 const reader=response.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1000000)throw Error("Response too large");chunks.push(value);}}finally{await reader.cancel();}
 const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(data.error||!Array.isArray(data.features)||data.features.length>25)throw Error("Invalid MassGIS response");
 const retrievedAt=new Date().toISOString();
 const seen=new Set<string>();
 return data.features.flatMap((f:{attributes:Record<string,unknown>})=>{if(f.attributes?.TOWN_ID!==townId||typeof f.attributes.PROP_ID!=="string"||!f.attributes.PROP_ID.trim())throw Error("Invalid assessment identity");if(f.attributes.POLY_TYPE!=="FEE"&&f.attributes.POLY_TYPE!=="TAX")return [];if(!["1300","1310","131V"].includes(String(f.attributes.USE_CODE)))return [];const id=f.attributes.PROP_ID.trim();if(assessmentId!==undefined&&id!==assessmentId)throw Error("Mismatched assessment");if(seen.has(id))return [];seen.add(id);return [normalizeMassachusettsRecord(f.attributes,url.href,retrievedAt)];});
}
