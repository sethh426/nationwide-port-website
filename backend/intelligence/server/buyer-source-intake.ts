// Review-only intake. No network, database writes or outreach.
export const buyerSources = {
 chicagoPermits: {url:"https://data.cityofchicago.org/Buildings/Building-Permits/ydr8-5enu", permission:"pending_review", enabled:false}
} as const;
export type Candidate = {company:string; state:string; sourceUrl:string; recordId:string; retrievedAt:string; stage:"discovered"; demandConfirmed:false};
export function normalizeAuthorizedCandidates(input:unknown, authorization:{approved:boolean;sourceUrl:string}, now=Date.now()):Candidate[]{
 if(!authorization.approved) throw new Error("Source authorization required");
 const url=new URL(authorization.sourceUrl);
 if(url.protocol!=="https:"||url.username||url.password) throw new Error("Invalid source URL");
 if(!Array.isArray(input)||input.length>500) throw new Error("Invalid batch");
 const unique=new Map<string,Candidate>();
 for(const row of input){
  if(!row||typeof row!=="object") throw new Error("Invalid record");
  const field=(key:string,max:number)=>{const v=row[key];if(typeof v!=="string"||!v.trim()||v.length>max)throw new Error("Invalid "+key);return v.trim();};
  const company=field("company",150),state=field("state",2).toUpperCase(),recordId=field("recordId",150),retrievedAt=field("retrievedAt",40);
  if(!"AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ").includes(state))throw new Error("Invalid state");
  const time=Date.parse(retrievedAt);if(!Number.isFinite(time)||time>now)throw new Error("Invalid timestamp");
  const key=JSON.stringify([recordId,company.toLowerCase().replace(/\s+/g," "),state]);
  if(!unique.has(key))unique.set(key,{company,state,recordId,retrievedAt:new Date(time).toISOString(),sourceUrl:url.href,stage:"discovered",demandConfirmed:false});
 }
 return [...unique.values()];
}
