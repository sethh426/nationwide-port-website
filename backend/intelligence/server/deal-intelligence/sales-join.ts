type Row=Record<string,string>;
export interface JoinSchema { disclosureKeys:readonly string[]; parcelKeys:readonly string[]; parcelIdentity:string }
export function joinSingleParcelSales(disclosures:readonly Row[],parcels:readonly Row[],schema:JoinSchema){
 if(!schema.disclosureKeys.length||schema.disclosureKeys.length!==schema.parcelKeys.length||!schema.parcelIdentity.trim())throw Error("Invalid join schema");
 if(disclosures.length>100000||parcels.length>100000)throw Error("Join limit");
 const key=(row:Row,fields:readonly string[])=>{const values=fields.map(f=>Object.hasOwn(row,f)?row[f].trim():"");return values.every(Boolean)?JSON.stringify(values):null;};
 const index=(rows:readonly Row[],fields:readonly string[])=>{const map=new Map<string,Row[]>();let invalid=0;for(const row of rows){const k=key(row,fields);if(!k){invalid++;continue;}const group=map.get(k);if(group)group.push(row);else map.set(k,[row]);}return {map,invalid};};
 const d=index(disclosures,schema.disclosureKeys),p=index(parcels,schema.parcelKeys);
 const matched:{disclosure:Row;parcel:Row;key:string}[]=[];let ambiguous=0,missing=0;
 for(const [k,group] of d.map){const related=p.map.get(k);if(group.length!==1){ambiguous++;continue;}if(!related){missing++;continue;}if(related.length!==1||!Object.hasOwn(related[0],schema.parcelIdentity)||!related[0][schema.parcelIdentity].trim()){ambiguous++;continue;}matched.push({disclosure:group[0],parcel:related[0],key:k});}
 return {matched,ambiguous,missing,invalidDisclosures:d.invalid,invalidParcels:p.invalid,orphanParcelGroups:[...p.map.keys()].filter(k=>!d.map.has(k)).length};
}
// Join success is not evidence of an arm's-length sale or historical vacancy.
