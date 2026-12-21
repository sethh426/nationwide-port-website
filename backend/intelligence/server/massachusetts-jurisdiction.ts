import {reported} from "./parcel-evidence.js";
export const MA_JURISDICTION_CATALOG="https://www.mass.gov/info-details/massgis-data-municipalities";
export function normalizeMunicipality(a:Record<string,unknown>,sourceUrl:string,retrievedAt:string){
 const id=a.TOWN_ID, town=a.TOWN, county=a.COUNTY, fips=String(a.FIPS_STCO);
 if(typeof id!=="number"||!Number.isInteger(id)||id<1||id>351||typeof town!=="string"||!town.trim()||typeof county!=="string"||!county.trim()||!/^25(001|003|005|007|009|011|013|015|017|019|021|023|025|027)$/.test(fips))throw Error("Invalid Massachusetts jurisdiction");
 return {townId:id,town:reported(town.trim(),sourceUrl,retrievedAt),county:reported(county.trim(),sourceUrl,retrievedAt),countyGeoid:reported(fips,sourceUrl,retrievedAt)};
}
