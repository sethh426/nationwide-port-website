import {reported} from "./parcel-evidence.js";
export function normalizeMassachusettsRecord(a:Record<string,unknown>,sourceUrl:string,retrievedAt:string){
 const stringField=(key:string)=>typeof a[key]==="string"&&(a[key] as string).trim()?reported((a[key] as string).trim(),sourceUrl,retrievedAt):{status:"unknown"} as const;
 const numberField=(key:string)=>typeof a[key]==="number"&&Number.isFinite(a[key])&&(a[key] as number)>=0?reported(a[key] as number,sourceUrl,retrievedAt):{status:"unknown"} as const;
 const size=a.LOT_SIZE;
 const units=typeof a.LOT_UNITS==="string"?a.LOT_UNITS.trim().toUpperCase():"";
 const acreage=typeof size==="number"&&Number.isFinite(size)&&size>0&&(["A","ACRE","ACRES","S","SQUARE FEET","SQ FT"].includes(units))?reported(["S","SQUARE FEET","SQ FT"].includes(units)?size/43560:size,sourceUrl,retrievedAt):{status:"unknown"} as const;
 return {statewideAssessmentId:{status:"unknown"} as const,townId:numberField("TOWN_ID"),siteAddress:stringField("SITE_ADDR"),assessedBuildingValue:numberField("BLDG_VAL"),assessedOtherValue:numberField("OTHER_VAL"),assessmentFiscalYear:numberField("FY"),lotSize:numberField("LOT_SIZE"),lotUnits:stringField("LOT_UNITS"),locationId:stringField("LOC_ID"),assessorPropertyId:stringField("PROP_ID"),mapParcelId:stringField("MAP_PAR_ID"),municipality:stringField("CITY"),useCode:stringField("USE_CODE"),useDescription:stringField("USE_DESC"),zoning:stringField("ZONING"),assessedLandValue:numberField("LAND_VAL"),lastSalePrice:numberField("LS_PRICE"),lastSaleDate:stringField("LS_DATE"),acreage,assessorOwner:stringField("OWNER1"),deedBook:stringField("LS_BOOK"),deedPage:stringField("LS_PAGE"),registeredLandId:stringField("REG_ID"),marketValue:{status:"unknown"} as const};
}
