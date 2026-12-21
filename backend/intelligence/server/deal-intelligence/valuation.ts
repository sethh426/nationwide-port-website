export interface LandSale {
 transactionId:string; parcelId:string; marketId:string; useClass:string;
 soldAt:string; priceCents:number; acres:number; distanceMiles:number;
 saleType:"closed"|"asking"|"pending"; armsLength:boolean|null;
 vacant:boolean|null; singleParcel:boolean|null;
 sourceUrl:string; retrievedAt:string;
}
export interface Subject {parcelId:string;marketId:string;useClass:string;acres:number;asOf:string}
function https(s:string){try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}}
export function valueLand(subject:Subject,sales:readonly LandSale[]){
 const asOf=Date.parse(subject.asOf);
 if(!subject.parcelId.trim()||!subject.marketId.trim()||!subject.useClass.trim()||!Number.isFinite(subject.acres)||subject.acres<=0||!Number.isFinite(asOf))throw Error("Invalid subject");
 const rejected:{transactionId:string;reason:string}[]=[];
 const groups=new Map<string,LandSale[]>();
 for(const s of sales){const g=groups.get(s.transactionId)||[];g.push(s);groups.set(s.transactionId,g);}
 const accepted:LandSale[]=[];
 for(const [id,group] of groups){
 const s=group[0];const sold=Date.parse(s.soldAt),retrieved=Date.parse(s.retrievedAt);
 let reason="";
 if(!id.trim()||!s.parcelId.trim()||group.some(x=>JSON.stringify(x)!==JSON.stringify(s)))reason="missing or conflicting transaction identity";
 else if(s.parcelId===subject.parcelId||s.marketId!==subject.marketId||s.useClass!==subject.useClass)reason="subject or incompatible market/use";
 else if(s.saleType!=="closed"||s.armsLength!==true||s.vacant!==true||s.singleParcel!==true)reason="not verified comparable sale type";
 else if(!Number.isSafeInteger(s.priceCents)||s.priceCents<=0||s.priceCents>100000000000||!Number.isFinite(s.acres)||s.acres<subject.acres/2||s.acres>subject.acres*2)reason="invalid price or incompatible acreage";
 else if(!Number.isFinite(s.distanceMiles)||s.distanceMiles<0||s.distanceMiles>10)reason="outside screening radius";
 else if(!Number.isFinite(sold)||sold>asOf||asOf-sold>365*86400000||!Number.isFinite(retrieved)||retrieved<sold||retrieved>asOf||!https(s.sourceUrl))reason="stale or invalid provenance";
 if(reason)rejected.push({transactionId:id,reason});else accepted.push(s);
 }
 const byParcel=new Map<string,LandSale>();
 for(const s of accepted.sort((a,b)=>Date.parse(b.soldAt)-Date.parse(a.soldAt)||a.transactionId.localeCompare(b.transactionId))){
 if(byParcel.has(s.parcelId))rejected.push({transactionId:s.transactionId,reason:"repeat parcel"});else byParcel.set(s.parcelId,s);
 }
 const comps=[...byParcel.values()];
 const values=comps.map(s=>s.priceCents/s.acres*subject.acres).sort((a,b)=>a-b);
 const q=(p:number)=>{const i=(values.length-1)*p;const l=Math.floor(i);return Math.round(values[l]+(values[Math.ceil(i)]-values[l])*(i-l));};
 const sufficient=values.length>=5&&values.every(Number.isSafeInteger)===false?values.length>=5&&values.every(v=>Number.isFinite(v)&&v<=Number.MAX_SAFE_INTEGER):values.length>=5;
 return {parcelId:subject.parcelId,status:sufficient?"preliminary":"unavailable",range:sufficient?{lowCents:q(.25),medianCents:q(.5),highCents:q(.75)}:null,comps,rejected,method:"unadjusted acreage-scaled empirical quartiles",appraisal:false as const};
}
// Thresholds are provisional screening policy, not a validated valuation model.
// Trusted ingestion must verify sale classification, market, use and distance.
