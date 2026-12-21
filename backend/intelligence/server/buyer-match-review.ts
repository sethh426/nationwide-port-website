// Pure review engine. No offers, valuation estimates, or database mutations.
export type Fact<T>={value:T;source:string;observedAt:string};
export type Criteria={states:Fact<string[]>;minAcres:Fact<number>;maxAcres:Fact<number>;maxPrice:Fact<number>;zoning?:Fact<string[]>;utilities?:Fact<string[]>};
export type ParcelFacts={state?:Fact<string>;acres?:Fact<number>;askingPrice?:Fact<number>;zoning?:Fact<string>;utilities?:Fact<string[]>};
export type Check={field:string;status:"pass"|"fail"|"unknown";reason:string};
export function reviewBuyerMatch(criteria:Partial<Criteria>,parcel:ParcelFacts,now=Date.now()){
 const checks:Check[]=[];
 const valid=(f:Fact<unknown>|undefined)=>!!f&&typeof f.source==="string"&&!!f.source.trim()&&Number.isFinite(Date.parse(f.observedAt))&&Date.parse(f.observedAt)<=now;
 const check=(field:string,facts:(Fact<unknown>|undefined)[],test:()=>boolean)=>{
  if(!facts.every(valid)){checks.push({field,status:"unknown",reason:"Missing or invalid evidence"});return;}
  const pass=test();checks.push({field,status:pass?"pass":"fail",reason:pass?"Meets recorded criterion":"Outside recorded criterion"});
 };
 const numeric=(f:Fact<number>|undefined)=>f&&Number.isFinite(f.value)&&f.value>=0?f:undefined;
 const min=numeric(criteria.minAcres),max=numeric(criteria.maxAcres),acres=numeric(parcel.acres);
 check("state",[criteria.states,parcel.state],()=>criteria.states!.value.includes(parcel.state!.value));
 check("acreage",[min,max,acres],()=>min!.value<=acres!.value&&acres!.value<=max!.value);
 check("price",[numeric(criteria.maxPrice),numeric(parcel.askingPrice)],()=>parcel.askingPrice!.value<=criteria.maxPrice!.value);
 if(criteria.zoning)check("zoning",[criteria.zoning,parcel.zoning],()=>criteria.zoning!.value.includes(parcel.zoning!.value));
 if(criteria.utilities)check("utilities",[criteria.utilities,parcel.utilities],()=>criteria.utilities!.value.every(u=>parcel.utilities!.value.includes(u)));
 return {checks,status:checks.some(c=>c.status==="fail")?"incompatible":checks.some(c=>c.status==="unknown")?"needs_evidence":"criteria_match",offerConfirmed:false,buildabilityConfirmed:false} as const;
}
