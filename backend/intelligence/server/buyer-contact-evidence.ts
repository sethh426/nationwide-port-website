export type ContactEvidence={company:string;channel:"email"|"phone";value:string;source:string;observedAt:string;method:"official_business_publication"|"direct_confirmation"};
export function reviewContact(input:unknown,now=Date.now()):ContactEvidence{
 if(!input||typeof input!=="object")throw Error("Invalid contact evidence");
 const x=input as Record<string,unknown>;
 const field=(k:string,max:number)=>{const v=x[k];if(typeof v!=="string"||!v.trim()||v.length>max)throw Error("Invalid "+k);return v.trim();};
 const company=field("company",150),value=field("value",254),source=field("source",1000),observedAt=field("observedAt",40);
 const time=Date.parse(observedAt);
 if(!Number.isFinite(time)||time>now||now-time>90*86400000)throw Error("Contact evidence stale or invalid");
 if(x.channel!=="email"&&x.channel!=="phone")throw Error("Invalid channel");
 if(x.channel==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)||x.channel==="phone"&&!/^\+?[0-9 ()-]{7,32}$/.test(value))throw Error("Invalid contact value");
 if(x.method!=="official_business_publication"&&x.method!=="direct_confirmation")throw Error("Invalid method");
 if(x.method==="official_business_publication"){const u=new URL(source);if(u.protocol!=="https:"||u.username||u.password)throw Error("Invalid official source");}
 return {company,value,source,observedAt:new Date(time).toISOString(),channel:x.channel,method:x.method};
}
export function contactReviewStatus(evidence:unknown,company:string,suppressed:boolean,now=Date.now()){
 if(suppressed)return "suppressed";
 try{const e=reviewContact(evidence,now);return e.company.toLowerCase()===company.trim().toLowerCase()?"operator_reviewed":"unverified";}catch{return "unverified";}
}
