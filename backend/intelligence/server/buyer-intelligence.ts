import {randomUUID} from "node:crypto";
import {pool} from "../db/index.js";
import {encryptRecord,decryptRecord} from "./encryption.js";
import {listParcelCandidates} from "./parcel-candidates.js";
export class BuyerInputError extends Error {}
export function validateBuyer(input:unknown){
 if(!input||typeof input!=="object")throw new BuyerInputError();
 const v=input as Record<string,unknown>;
 const field=(key:string,max:number,required=false)=>{const x=v[key];if(typeof x!=="string"||x.length>max||required&&!x.trim())throw new BuyerInputError();return x.trim();};
 const name=field("name",150,true),email=field("email",254),phone=field("phone",32),source=field("source",1000,true),state=field("state",2,true).toUpperCase(),town=field("town",100),notes=field("notes",2000);
 if(!"AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ").includes(state)||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||phone&&!/^\+?[0-9 ()-]{7,32}$/.test(phone))throw new BuyerInputError();
 const number=(k:string)=>{const x=v[k];if(x===null)return null;if(typeof x!=="number"||!Number.isFinite(x)||x<=0||x>1e9)throw new BuyerInputError();return x;};
 const minAcres=number("minAcres"),maxAcres=number("maxAcres"),budget=number("budget");
 if(minAcres!==null&&maxAcres!==null&&minAcres>maxAcres)throw new BuyerInputError();
 if(typeof v.demandConfirmed!=="boolean"||typeof v.doNotContact!=="boolean")throw new BuyerInputError();
 return {name,email,phone,source,state,town,notes,minAcres,maxAcres,budget,demandConfirmed:v.demandConfirmed,doNotContact:v.doNotContact};
}
export async function saveBuyer(input:unknown){
 const buyer=validateBuyer(input),id=randomUUID();
 const client=await pool.connect();
 try{await client.query("BEGIN");await client.query("SELECT pg_advisory_xact_lock(7721901)");
 const existing=(await client.query("SELECT id,payload FROM port_inquiries WHERE role=\'builder\'")).rows;
 for(const row of existing){const p=decryptRecord(row.payload,"inquiry:"+row.id) as any;if(buyer.email&&String(p.email??"").toLowerCase()===buyer.email.toLowerCase()||p.buyer&&String(p.name??"").toLowerCase()===buyer.name.toLowerCase()&&p.buyer.state===buyer.state&&String(p.buyer.town??"").toLowerCase()===buyer.town.toLowerCase()){await client.query("ROLLBACK");return {id:row.id,duplicate:true};}}
 const payload={name:buyer.name,email:buyer.email,property:[buyer.town,buyer.state].filter(Boolean).join(", "),details:buyer.notes,origin:"buyer_research",buyer,criteriaRecordedAt:buyer.demandConfirmed?new Date().toISOString():null};
 await client.query("INSERT INTO port_inquiries(id,role,payload) VALUES($1,'builder',$2)",[id,encryptRecord(payload,"inquiry:"+id)]);
 await client.query("COMMIT");return {id,duplicate:false};
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
export function screenBuyer(b:ReturnType<typeof validateBuyer>,p:any){
 if(b.doNotContact||p.state!==b.state||["archived","rejected"].includes(p.status))return null;
 const townRaw=p.evidence?.jurisdiction?.town?.value;
 const town=typeof townRaw==="string"?townRaw:undefined;
 if(b.town&&(!town||town.toLowerCase()!==b.town.toLowerCase()))return null;
 const acreage=p.evidence?.record?.acreage;
 const raw=acreage?.value;
 const acres=typeof raw==="number"&&Number.isFinite(raw)&&raw>0&&(!acreage.status||acreage.status==="reported")?raw:undefined;
 if(typeof acres==="number"&&((b.minAcres!==null&&acres<b.minAcres)||(b.maxAcres!==null&&acres>b.maxAcres)))return null;
 return {parcelId:p.id,property:[p.evidence?.record?.siteAddress?.value,town,p.state].filter(Boolean).join(", "),acres:typeof acres==="number"?acres:null,acreageChecked:typeof acres==="number"&&(b.minAcres!==null||b.maxAcres!==null),matchStatus:"research_only",missingEvidence:["verified buyer criteria","current buyer demand","asking price","buildability",...(typeof acres==="number"?[]:["parcel acreage"]),...(b.minAcres===null&&b.maxAcres===null?["buyer acreage criteria"]:[])],budgetChecked:false,buildabilityVerified:false,demandConfirmed:b.demandConfirmed};
}
export function buyerCriteriaFresh(recordedAt:unknown,now=Date.now()){
 const time=typeof recordedAt==="string"?Date.parse(recordedAt):NaN;
 return Number.isFinite(time)&&time<=now&&now-time<=90*86400000;
}
export async function listBuyerIntelligence(){
 const rows=(await pool.query("SELECT id,payload,management_payload,lead_status FROM port_inquiries WHERE role='builder' AND lead_status NOT IN ('archived','disqualified','converted') ORDER BY created_at DESC LIMIT 100")).rows;
 const parcels=await listParcelCandidates();
 return rows.map(r=>{const p=decryptRecord(r.payload,"inquiry:"+r.id) as any;const management=r.management_payload?decryptRecord(r.management_payload,"management:"+r.id) as any:{};const fresh=buyerCriteriaFresh(p.criteriaRecordedAt);const buyer=p.buyer?{...p.buyer,demandConfirmed:!!p.buyer.demandConfirmed&&fresh,criteriaRecordedAt:p.criteriaRecordedAt??null,criteriaFresh:fresh,doNotContact:!!(p.buyer.doNotContact||management.contact?.doNotContact)}:null;return {id:r.id,name:p.name,email:p.email,property:p.property,status:r.lead_status,management,buyer:buyer??null,matches:buyer?parcels.map(x=>screenBuyer(buyer,x)).filter(Boolean):[]};});
}
