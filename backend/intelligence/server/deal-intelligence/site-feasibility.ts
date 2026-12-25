export type Evidence<T>={value:T;sourceUrl:string;retrievedAt:string;parcelId:string};
export interface SiteInput {
 parcelId:string;asOf:string;
 proposedUse:string;
 allowedUses?:Evidence<readonly string[]>;
 lotAreaSqFt?:Evidence<number>;
 minimumLotSqFt?:Evidence<number>;
 lotWidthFt?:Evidence<number>;
 minimumWidthFt?:Evidence<number>;
 lotDepthFt?:Evidence<number>;
 setbacksFt?:Evidence<{front:number;rear:number;left:number;right:number}>;
 setbackEnvelopeSqFt?:Evidence<number>;
 rectangularLot?:Evidence<boolean>;
 legalAccess?:Evidence<boolean>;
 physicalAccess?:Evidence<boolean>;
 water?:Evidence<"available"|"unavailable">;
 sewer?:Evidence<"available"|"unavailable">;
 septicApproval?:Evidence<boolean>;
 environmentalRestriction?:Evidence<boolean>;
}
export function screenSite(s:SiteInput){
 const now=Date.parse(s.asOf);if(!s.parcelId.trim()||!s.proposedUse.trim()||!Number.isFinite(now))throw Error("Invalid site");
 function read<T>(e:Evidence<T>|undefined):T|undefined{
 if(!e||e.parcelId!==s.parcelId)return;
 try{const u=new URL(e.sourceUrl),t=Date.parse(e.retrievedAt);if(u.protocol!=="https:"||u.username||u.password||!Number.isFinite(t)||t>now||now-t>365*86400000)return;}catch{return;}
 return e.value;
 }
 const num=(e:Evidence<number>|undefined)=>{const n=read(e);return typeof n==="number"&&Number.isFinite(n)&&n>0?n:undefined;};
 const compare=(a:number|undefined,b:number|undefined)=>a===undefined||b===undefined?"unknown":a>=b?"pass":"fail";
 const bool=(v:boolean|undefined)=>v===true?"pass":v===false?"fail":"unknown";
 const uses=read(s.allowedUses),area=num(s.lotAreaSqFt),width=num(s.lotWidthFt),depth=num(s.lotDepthFt),setbacks=read(s.setbacksFt);
 const zoning=Array.isArray(uses)&&uses.every(x=>typeof x==="string")?uses.includes(s.proposedUse)?"pass":"fail":"unknown";
 let envelopeSqFt:number|null=null;
 if(read(s.rectangularLot)===true&&width!==undefined&&depth!==undefined&&area!==undefined&&Math.abs(width*depth-area)<=area*.05&&setbacks&&[setbacks.front,setbacks.rear,setbacks.left,setbacks.right].every(n=>Number.isFinite(n)&&n>=0)){
 const envelope=Math.max(0,width-setbacks.left-setbacks.right)*Math.max(0,depth-setbacks.front-setbacks.rear);
 if(Number.isFinite(envelope))envelopeSqFt=Math.min(area,envelope);
 }
 // A sourced site plan can document an envelope for irregular lots.
 const surveyed=num(s.setbackEnvelopeSqFt);
 if(surveyed!==undefined&&area!==undefined&&surveyed<=area)
   envelopeSqFt=envelopeSqFt===null?surveyed:Math.min(envelopeSqFt,surveyed);
 else if(s.setbackEnvelopeSqFt&&surveyed!==undefined&&area!==undefined&&surveyed>area)
   envelopeSqFt=null;
 const sewer=read(s.sewer),septic=read(s.septicApproval),water=read(s.water),restriction=read(s.environmentalRestriction);
 const findings={zoning,minimumLot:compare(area,num(s.minimumLotSqFt)),minimumWidth:compare(width,num(s.minimumWidthFt)),setbacks:envelopeSqFt===null?"unknown":envelopeSqFt>0?"pass":"fail",legalAccess:bool(read(s.legalAccess)),physicalAccess:bool(read(s.physicalAccess)),water:water==="available"?"pass":water==="unavailable"?"fail":"unknown",wastewater:sewer==="available"||septic===true?"pass":sewer==="unavailable"&&septic===false?"fail":"unknown",environment:restriction===true?"fail":restriction===false?"pass":"unknown"};
 return {parcelId:s.parcelId,findings,envelopeSqFt,status:Object.values(findings).includes("fail")?"hold":Object.values(findings).includes("unknown")?"research":"professional_review",buildabilityVerified:false as const};
}
// Trusted evidence only. Rectangular envelope is a dimensional estimate, not a survey or permit.
