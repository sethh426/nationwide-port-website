import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const DAY=86400000, MAX_DAYS=30, MIN_BUYERS=3;
const zipOK=x=>typeof x==='string'&&/^\d{5}$/.test(x);
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const day=x=>Date.parse(x+'T00:00:00Z');
const band=n=>n>=10?'10+':n>=6?'6–9':'3–5';
const date=t=>new Date(t).toISOString().slice(0,10);
export function aggregate(rows,asOf){
  if(!Array.isArray(rows)||!validDate(asOf))throw Error('Invalid private input or as-of date');
  const groups=new Map(), now=day(asOf);
  for(const r of rows){
    if(!r||r.publicationApproved!==true||r.status!=='active'||r.evidenceKind!=='direct_buyer_confirmation'||typeof r.evidenceRef!=='string'||!r.evidenceRef.trim()||typeof r.organizationKey!=='string'||!r.organizationKey.trim()||!zipOK(r.zip)||!validDate(r.verifiedOn))continue;
    const verified=day(r.verifiedOn);
    if(verified>now||now-verified>=MAX_DAYS*DAY)continue;
    const org=r.organizationKey.trim().toLowerCase();
    if(!groups.has(r.zip))groups.set(r.zip,new Map());
    const g=groups.get(r.zip);
    g.set(org,Math.max(g.get(org)??0,verified));
  }
  const markets=[];
  for(const [zip,g] of groups){
    if(g.size<MIN_BUYERS)continue;
    const expiry=Math.min(...g.values())+MAX_DAYS*DAY;
    markets.push({zip,buyerBand:band(g.size),expiresOn:date(expiry)});
  }
  return {schemaVersion:1,asOf,markets:markets.sort((a,b)=>a.zip.localeCompare(b.zip))};
}
function exactKeys(obj,keys){return obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));}
export function validateSnapshot(s,today){
  if(!validDate(today)||!exactKeys(s,['schemaVersion','asOf','markets'])||s.schemaVersion!==1||!(s.asOf===null||validDate(s.asOf))||!Array.isArray(s.markets)||(!s.asOf&&s.markets.length)||s.asOf&&day(s.asOf)>day(today))throw Error('Invalid public snapshot');
  const seen=new Set();
  for(const m of s.markets){
    if(!exactKeys(m,['zip','buyerBand','expiresOn'])||!zipOK(m.zip)||seen.has(m.zip)||!['3–5','6–9','10+'].includes(m.buyerBand)||!validDate(m.expiresOn)||day(m.expiresOn)<=day(s.asOf)||day(m.expiresOn)>day(s.asOf)+MAX_DAYS*DAY)throw Error('Invalid public market or forbidden field');
    seen.add(m.zip);
  }
  return {...s,markets:s.markets.filter(m=>day(m.expiresOn)>day(today))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const input=process.argv[2];
  if(!input)throw Error('Pass a private approved criteria JSON file outside the public repository');
  const asOf=date(Date.now());
  const result=validateSnapshot(aggregate(JSON.parse(fs.readFileSync(input,'utf8')),asOf),asOf);
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
}
