import type { USState } from "./national-coverage.js";
export const STATE_FIPS: Record<USState,string> = {
AL:"01",AK:"02",AZ:"04",AR:"05",CA:"06",CO:"08",CT:"09",DE:"10",FL:"12",GA:"13",HI:"15",ID:"16",IL:"17",IN:"18",IA:"19",KS:"20",KY:"21",LA:"22",ME:"23",MD:"24",MA:"25",MI:"26",MN:"27",MS:"28",MO:"29",MT:"30",NE:"31",NV:"32",NH:"33",NJ:"34",NM:"35",NY:"36",NC:"37",ND:"38",OH:"39",OK:"40",OR:"41",PA:"42",RI:"44",SC:"45",SD:"46",TN:"47",TX:"48",UT:"49",VT:"50",VA:"51",WA:"53",WV:"54",WI:"55",WY:"56"
};
export const GEOGRAPHY_REFERENCE = "https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html";
// Syntax and state consistency only; membership in a dated county registry must be verified separately.
export function parcelIdentity(state:USState,countyGeoid:string,apn:string){
 if(!Object.hasOwn(STATE_FIPS,state)||!/^\d{5}$/.test(countyGeoid)||!countyGeoid.startsWith(STATE_FIPS[state])||countyGeoid.endsWith("000"))throw Error("Invalid county identifier");
 if(typeof apn!=="string"||!apn.trim()||apn.length>200)throw Error("Invalid parcel identifier");
 return JSON.stringify([countyGeoid,apn.trim()]);
}
