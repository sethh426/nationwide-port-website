export class ZipDemandError extends Error {}
export type Origin = "buyer_direct"|"intermediary_reported"|"published"|"inferred";
export type Profile = {key:string;zip:string;state:string;origin:Origin;observedAt:string;sourceRef:string;maxPrice:number|null;typicalOffer:number|null;minAcres:number|null;maxAcres:number|null;monthlyLots:number|null;assignmentAccepted:boolean|null;closingDays:number|null;conditions:string;market:string;variant:string};
export type Relationship = {company:string;domain:string;contactEmail?:string;contacted:boolean;suppressed:boolean;marketNotes?:string;profiles:Profile[]};
const fail=()=>{throw new ZipDemandError("Invalid ZIP demand evidence")};
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))return fail();return v as Record<string,unknown>};
const str=(v:unknown,max:number)=>{if(typeof v!=="string"||!v.trim()||v.length>max)return fail();return v.trim()};
const num=(v:unknown,integer=false)=>{if(v===null)return null;if(typeof v!=="number"||!Number.isFinite(v)||v<=0||v>1e9||(integer&&!Number.isInteger(v)))return fail();return v};
const nullableBool=(v:unknown)=>{if(v===null||typeof v==="boolean")return v;return fail()};
export const isSharedDomain=(d:string)=>["gmail.com","googlemail.com","outlook.com","hotmail.com","live.com","yahoo.com","icloud.com","aol.com","proton.me","protonmail.com"].includes(d);
export const relationshipKey=(r:Relationship)=>isSharedDomain(r.domain)?r.contactEmail??r.company.toLowerCase():r.domain;
export function validateRelationship(raw:unknown,now=Date.now()):Relationship{
 const v=obj(raw),company=str(v.company,150),domain=str(v.domain,253).toLowerCase();
 if(!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/.test(domain)||typeof v.contacted!=="boolean"||typeof v.suppressed!=="boolean"||!Array.isArray(v.profiles)||v.profiles.length>100)return fail();
 const contactEmail=v.contactEmail===undefined?undefined:str(v.contactEmail,254).toLowerCase();
 if(contactEmail&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)||contactEmail.split("@")[1]!==domain)||isSharedDomain(domain)&&!contactEmail)return fail();
 const keys=new Set<string>();
 const profiles=v.profiles.map((raw):Profile=>{
  const p=obj(raw),key=str(p.key,150),zip=str(p.zip,5),state=str(p.state,2).toUpperCase(),origin=p.origin as Origin;
  const observedAt=str(p.observedAt,40),time=Date.parse(observedAt),sourceRef=str(p.sourceRef,500);
  if(keys.has(key)||!/^\d{5}$/.test(zip)||!"AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ").includes(state)||!["buyer_direct","intermediary_reported","published","inferred"].includes(origin)||!Number.isFinite(time)||time>now)return fail();keys.add(key);
  const minAcres=num(p.minAcres),maxAcres=num(p.maxAcres),maxPrice=num(p.maxPrice),typicalOffer=num(p.typicalOffer);
  if(minAcres!==null&&maxAcres!==null&&minAcres>maxAcres||maxPrice!==null&&typicalOffer!==null&&typicalOffer>maxPrice)return fail();
  return {key,zip,state,origin,observedAt:new Date(time).toISOString(),sourceRef,maxPrice,typicalOffer,minAcres,maxAcres,monthlyLots:num(p.monthlyLots,true),assignmentAccepted:nullableBool(p.assignmentAccepted),closingDays:num(p.closingDays,true),conditions:str(p.conditions,3000),market:str(p.market,150),variant:str(p.variant,150)};
 });
 return {company,domain,contactEmail,contacted:v.contacted,suppressed:v.suppressed,marketNotes:v.marketNotes===undefined?undefined:str(v.marketNotes,12000),profiles};
}
export function evidenceStatus(p:Profile,now=Date.now()){
 const time=Date.parse(p.observedAt);
 if(!Number.isFinite(time)||time>now||now-time>30*86400000)return "stale" as const;
 return p.origin==="buyer_direct"?"confirmed" as const:p.origin==="intermediary_reported"?"reported" as const:"inferred" as const;
}
export function outreachEligibility(r:Relationship){return r.suppressed?"blocked":r.contacted?"followup_review":"authorization_required"}
export function aggregateMarkets(rel:Relationship[],now=Date.now()){
 const groups=new Map<string,{state:string;zip:string;confirmed:Set<string>;reported:Set<string>;inferred:Set<string>;ceilings:number[];profiles:number}>();
 for(const r of rel){if(r.suppressed)continue;for(const p of r.profiles){const status=evidenceStatus(p,now);if(status==="stale")continue;const key=p.state+":"+p.zip;let g=groups.get(key);if(!g){g={state:p.state,zip:p.zip,confirmed:new Set(),reported:new Set(),inferred:new Set(),ceilings:[],profiles:0};groups.set(key,g)}g[status].add(relationshipKey(r));g.profiles++;if(status!=="inferred"&&p.maxPrice!==null)g.ceilings.push(p.maxPrice)}}
 return [...groups.values()].map(g=>({state:g.state,zip:g.zip,confirmed:g.confirmed.size,reported:[...g.reported].filter(x=>!g.confirmed.has(x)).length,inferred:[...g.inferred].filter(x=>!g.confirmed.has(x)&&!g.reported.has(x)).length,profiles:g.profiles,ceilingLow:g.ceilings.length?Math.min(...g.ceilings):null,ceilingHigh:g.ceilings.length?Math.max(...g.ceilings):null})).sort((a,b)=>b.confirmed-a.confirmed||b.reported-a.reported||b.inferred-a.inferred||a.zip.localeCompare(b.zip));
}
export type Parcel={id:string;state:string;zip:string|null;acres:number|null;askingPrice:number|null};
export function screenZip(r:Relationship,p:Profile,parcel:Parcel,now=Date.now()){
 const status=evidenceStatus(p,now);if(r.suppressed||status==="stale"||parcel.state!==p.state||parcel.zip!==p.zip||p.assignmentAccepted===false)return null;
 if(parcel.acres!==null&&(p.minAcres!==null&&parcel.acres<p.minAcres||p.maxAcres!==null&&parcel.acres>p.maxAcres))return null;
 if(parcel.askingPrice!==null&&p.maxPrice!==null&&parcel.askingPrice>=p.maxPrice)return null;
 return {parcelId:parcel.id,domain:r.domain,company:r.company,profileKey:p.key,zip:p.zip,market:p.market,variant:p.variant,evidence:status,status:"research_only",ceiling:p.maxPrice,missing:["parcel-specific buyer approval","availability","title","buildability","hazards","market boundary and conditions","contract terms",...(parcel.acres===null?["acreage"]:[]),...(parcel.askingPrice===null?["asking price"]:[]),...(p.maxPrice===null?["buyer price ceiling"]:[]),...(p.assignmentAccepted===null?["assignment acceptance"]:[])]};
}
