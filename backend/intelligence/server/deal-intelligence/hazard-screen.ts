// Disabled until operator source review and live validation.
const sources = {
 flood: "https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28",
 wetlands: "https://fwspublicservices.wim.usgs.gov/wetlandsmapservice/rest/services/Wetlands/MapServer/0",
} as const;
export type HazardSource = keyof typeof sources;
type Position = [number, number];
export type Geometry = {kind:"centroid"; point:Position} | {kind:"parcel"; rings:Position[][]};
function position(p:Position) {
 if (!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>90) throw Error("Invalid WGS84 coordinate");
}
export function hazardQuery(source:HazardSource,g:Geometry) {
 const base=sources[source]; if(!base) throw Error("Unknown source");
 let geometry:object;
 if(g.kind==="centroid"){position(g.point);geometry={x:g.point[0],y:g.point[1],spatialReference:{wkid:4326}};}
 else {
 if(g.kind!=="parcel"||!g.rings.length||g.rings.length>50||g.rings.reduce((n,r)=>n+r.length,0)>5000)throw Error("Geometry limit");
 for(const ring of g.rings){if(ring.length<4)throw Error("Invalid ring");ring.forEach(position);if(ring[0][0]!==ring[ring.length-1][0]||ring[0][1]!==ring[ring.length-1][1])throw Error("Unclosed ring");}
 geometry={rings:g.rings,spatialReference:{wkid:4326}};
 }
 const params=new URLSearchParams({f:"json",where:"1=1",geometry:JSON.stringify(geometry),geometryType:g.kind==="centroid"?"esriGeometryPoint":"esriGeometryPolygon",inSR:"4326",spatialRel:"esriSpatialRelIntersects",returnCountOnly:"true"});
 return {url:base+"/query",params};
}
export async function screenHazard(source:HazardSource,g:Geometry,enabled:ReadonlySet<HazardSource>,fetcher:typeof fetch=fetch){
 const query=hazardQuery(source,g);
 const base={source,sourceUrl:sources[source],scope:g.kind,retrievedAt:new Date().toISOString(),buildabilityVerified:false as const};
 if(!enabled.has(source))return {...base,status:"disabled" as const,count:null};
 try{
 const response=await fetcher(query.url,{method:"POST",body:query.params,signal:AbortSignal.timeout(8000),redirect:"error"});
 if(!response.ok)throw Error("HTTP failure");
 const reader=response.body?.getReader();if(!reader)throw Error("Missing response");
 let size=0;const decoder=new TextDecoder();let body="";
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536)throw Error("Response limit");body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}finally{await reader.cancel();}
 const data=JSON.parse(body);
 if(data.error||!Number.isSafeInteger(data.count)||data.count<0)throw Error("Invalid count");
 return {...base,retrievedAt:new Date().toISOString(),status:data.count>0?"mapped_features_intersect":"no_features_returned",count:data.count};
 }catch{return {...base,status:"unavailable" as const,count:null};}
}
// Count is intersecting mapped features, not overlap area or hazard severity.
// Parcel rings must be validated and normalized by the trusted geometry adapter.

/** Separate classification; a zero count is never regulatory clearance. */
export async function screenSpecialFloodHazard(g:Geometry,enabled:ReadonlySet<HazardSource>,fetcher:typeof fetch=fetch){
 const result=await screenHazard("flood",g,enabled,async (url,init)=>{
  if(!(init?.body instanceof URLSearchParams))throw Error("Unexpected query body");
  const body=new URLSearchParams(init.body);
  body.set("where","SFHA_TF = 'T'");
  return fetcher(url,{...init,body});
 });
 return {...result,classification:"special_flood_hazard_area" as const,coverageVerified:false as const};
}
