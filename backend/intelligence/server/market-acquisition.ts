import {pool} from "../db/index.js";
import {listBuyerIntelligence} from "./buyer-intelligence.js";
import {queryIndiana} from "./indiana-query.js";
import {probeFlorida} from "./florida-query.js";
import {saveIndianaCandidate} from "./indiana-candidates.js";
import {saveFloridaCandidate} from "./florida-candidates.js";
import {toPropertyData} from "./property-data-contract.js";

export class MarketInputError extends Error {}
export function physicalZip(e:unknown):string|null{
 const x=e as any;
 return x?.status==="reported"&&typeof x.value==="string"&&/^\d{5}(?:-\d{4})?$/.test(x.value)&&typeof x.sourceUrl==="string"&&x.sourceUrl.startsWith("https://")&&Number.isFinite(Date.parse(x.retrievedAt))?x.value.slice(0,5):null;
}
export function marketScope(b:any,zip:string){
 return b&&b.demandConfirmed===true&&!b.doNotContact&&Array.isArray(b.zipCodes)&&b.zipCodes.includes(zip)&&["IN","FL"].includes(b.state);
}
export function marketMatch(b:any,p:any){
 const zip=physicalZip(p.evidence?.record?.zip);
 if(!b||!zip||p.state!==b.state||!marketScope(b,zip)||["rejected","archived"].includes(p.status))return null;
 const data=toPropertyData(p);
 const town=data.municipality.status==="reported"?data.municipality.value:null;
 if(b.town&&town&&town.toLowerCase()!==b.town.toLowerCase())return null;
 const acres=data.acreage.status==="reported"?data.acreage.value:null;
 if(acres!==null&&((b.minAcres!=null&&acres<b.minAcres)||(b.maxAcres!=null&&acres>b.maxAcres)))return null;
 return {candidateId:p.id,zip,state:p.state,jurisdiction:p.jurisdiction_id,assessmentId:p.assessment_id,property:data,
  ownerEvidenceAvailable:p.owner_evidence_available===true,ownershipVerified:false,
  askingPrice:null,sellerMotivation:null,budgetChecked:false,acreageChecked:acres!==null,
  municipalityChecked:!b.town||town!==null,qualificationPending:true,
  qualificationPath:"/api/admin/parcel-candidates/"+p.id+"/qualification"};
}
export async function marketQueue(){
 const buyers=(await listBuyerIntelligence()).filter(r=>r.buyer?.demandConfirmed===true&&!r.buyer.doNotContact&&r.buyer.zipCodes?.length);
 const result=await pool.query("SELECT p.id,p.state,p.jurisdiction_id,p.assessment_id,p.evidence,p.status,EXISTS(SELECT 1 FROM port_inquiries i WHERE i.id=p.id AND i.role='landowner') AS owner_evidence_available FROM port_parcel_candidates p WHERE p.status NOT IN ('archived','rejected') AND p.evidence->'record'->'zip'->>'status'='reported' ORDER BY p.created_at DESC,p.id LIMIT 501");
 const rows=result.rows.slice(0,500);
 const markets=buyers.map(b=>({buyerId:b.id,name:b.name,state:b.buyer.state,zipCodes:b.buyer.zipCodes,
  matches:rows.map(p=>marketMatch(b.buyer,p)).filter(x=>x!==null)}));
 return {markets,truncated:result.rows.length>500,parcelCount:rows.length};
}
let busy=false;
export async function discoverMarket(input:unknown){
 const d=input as any;
 if(!d||typeof d.buyerId!=="string"||!/^\d{5}$/.test(d.zip??"")||typeof d.county!=="string"||!Number.isSafeInteger(d.offset)||d.offset<0||d.offset>100000)throw new MarketInputError();
 if(busy)throw new MarketInputError();
 busy=true;
 try{
 const buyer=(await listBuyerIntelligence()).find(r=>r.id===d.buyerId)?.buyer;
 if(!marketScope(buyer,d.zip))throw new MarketInputError();
 const state=buyer.state;
 const stats={examined:0,saved:0,duplicates:0,failed:0,nextOffset:null as number|null};
 if(state==="IN"){
 if(process.env.PORT_ENABLE_IN_DISCOVERY!=="true"||!/^18\d{3}$/.test(d.county)||Number(d.county.slice(2))<1||Number(d.county.slice(2))>183||Number(d.county.slice(2))%2!==1)throw new MarketInputError();
 const batch=await queryIndiana(d.county,d.offset,fetch,undefined,true,true,d.zip);
 const records=batch.records.slice(0,5);
 for(const p of records){stats.examined++;try{const x=await saveIndianaCandidate(d.county,p.assessmentId,d.zip);if(x.saved)stats.saved++;else stats.duplicates++;}catch{stats.failed++;}}
 stats.nextOffset=batch.records.length>records.length?d.offset+records.length:batch.nextOffset;
 }else{
 if(process.env.PORT_ENABLE_FL_DISCOVERY!=="true"||!/^\d{2}$/.test(d.county)||Number(d.county)<11||Number(d.county)>77)throw new MarketInputError();
 const batch=await probeFlorida(fetch,d.offset,Number(d.county),undefined,false,d.zip);
 for(const p of batch.records){stats.examined++;try{const x=await saveFloridaCandidate(Number(d.county),p.parcelId,d.zip);if(x.saved)stats.saved++;else stats.duplicates++;}catch{stats.failed++;}}
 stats.nextOffset=batch.nextOffset;
 }
 return stats;
 }finally{busy=false;}
}
