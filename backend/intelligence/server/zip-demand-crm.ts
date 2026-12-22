import {randomUUID} from "node:crypto";
import {pool} from "../db/index.js";
import {encryptRecord,decryptRecord} from "./encryption.js";
import {listParcelCandidates} from "./parcel-candidates.js";
import {aggregateMarkets,screenZip,validateRelationship,outreachEligibility,relationshipKey,isSharedDomain,ZipDemandError,type Relationship,type Parcel} from "./zip-demand.js";
const normalize=(s:unknown)=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
const emailDomain=(s:unknown)=>String(s??"").trim().toLowerCase().split("@")[1]??"";
export async function importZipRelationship(input:unknown){
 const incoming=validateRelationship(input);const client=await pool.connect();
 try{await client.query("BEGIN");await client.query("SELECT pg_advisory_xact_lock(7721901)");
 const rows=(await client.query("SELECT id,payload,management_payload,lead_status FROM port_inquiries WHERE role='builder' FOR UPDATE")).rows;
 const hits=rows.map(row=>({row,p:decryptRecord(row.payload,"inquiry:"+row.id) as any,m:row.management_payload?decryptRecord(row.management_payload,"management:"+row.id) as any:{}})).filter(({p})=>(p.zipDemand&&relationshipKey(p.zipDemand)===relationshipKey(incoming))||(!isSharedDomain(incoming.domain)&&emailDomain(p.email)===incoming.domain)||(incoming.contactEmail&&String(p.email??"").toLowerCase()===incoming.contactEmail)||normalize(p.name)===normalize(incoming.company));
 if(hits.length>1&&!incoming.suppressed)throw new ZipDemandError("Duplicate company records require review");
 let id=hits[0]?.row.id??randomUUID();
 const prior=hits[0]?.p.zipDemand as Relationship|undefined;
 const merged=new Map((prior?.profiles??[]).map(p=>[p.key,p]));
 for(const p of incoming.profiles){const old=merged.get(p.key);if(!old||Date.parse(p.observedAt)>=Date.parse(old.observedAt))merged.set(p.key,p)}
 const suppressed=incoming.suppressed||hits.some(h=>h.p.zipDemand?.suppressed||h.p.buyer?.doNotContact||h.m.contact?.doNotContact);
 const rel=validateRelationship({...incoming,marketNotes:incoming.marketNotes??prior?.marketNotes,suppressed,contacted:incoming.contacted||!!prior?.contacted||hits.some(h=>!!h.m.lastOutreach),profiles:[...merged.values()]});
 if(!hits.length){const p={name:rel.company,email:rel.contactEmail??"",property:"ZIP demand relationship",details:"Operator-reviewed evidence; no automatic contact",origin:"buyer_research",zipDemand:rel};await client.query("INSERT INTO port_inquiries(id,role,payload) VALUES($1,'builder',$2)",[id,encryptRecord(p,"inquiry:"+id)])}
 else {for(const h of hits){const payload={...h.p,email:h.p.email||rel.contactEmail||"",zipDemand:h.row.id===id?rel:{...rel,profiles:[]}};await client.query("UPDATE port_inquiries SET payload=$2,updated_at=now() WHERE id=$1",[h.row.id,encryptRecord(payload,"inquiry:"+h.row.id)]);if(suppressed){await client.query("UPDATE port_inquiries SET management_payload=$2 WHERE id=$1",[h.row.id,encryptRecord({...h.m,contact:{...h.m.contact,doNotContact:true}},"management:"+h.row.id)])}}}
 await client.query("COMMIT");return {id,profiles:rel.profiles.length,suppressed,updated:!!hits.length};
 }catch(e){await client.query("ROLLBACK");throw e}finally{client.release()}
}
export async function listZipDemand(){
 const rows=(await pool.query("SELECT id,payload,management_payload,lead_status FROM port_inquiries WHERE role='builder'")).rows;
 const relationships:Relationship[]=[];
 for(const row of rows){const p=decryptRecord(row.payload,"inquiry:"+row.id) as any;if(!p.zipDemand)continue;const m=row.management_payload?decryptRecord(row.management_payload,"management:"+row.id) as any:{};const r=validateRelationship(p.zipDemand);relationships.push({...r,suppressed:r.suppressed||!!m.contact?.doNotContact||!!p.buyer?.doNotContact||["archived","converted","disqualified"].includes(row.lead_status)})}
 const suppressed=new Set(relationships.filter(r=>r.suppressed).map(relationshipKey));for(const r of relationships){if(suppressed.has(relationshipKey(r)))r.suppressed=true}
 const candidates=await listParcelCandidates();const parcels:Parcel[]=candidates.filter(x=>!["archived","rejected"].includes(x.status)).map(x=>{
 const a=x.propertyData.address;const address=a.status==="reported"?a.value:"";const zip=address.match(/\b[A-Z]{2}\s+(\d{5})(?:-\d{4})?\s*$/i)?.[1]??null;
 const acres=x.propertyData.acreage;return {id:x.id,state:x.state,zip,acres:acres.status==="reported"&&acres.value>0?acres.value:null,askingPrice:null}
 });
 const matches=relationships.flatMap(r=>r.profiles.flatMap(p=>parcels.map(x=>screenZip(r,p,x)).filter(x=>x!==null)));
 return {markets:aggregateMarkets(relationships),relationships:relationships.map(r=>({...r,outreach:outreachEligibility(r)})),matches,parcelCount:parcels.length,parcelsWithZip:parcels.filter(p=>p.zip!==null).length};
}
