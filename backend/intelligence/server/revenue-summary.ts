import {pool} from "../db/index.js";
import {decryptRecord} from "./encryption.js";
export async function revenueSummary(){
 const rows=(await pool.query("SELECT id,payload,management_payload,lead_status,follow_up_date::text AS follow_up_date FROM port_inquiries WHERE management_payload IS NOT NULL")).rows;
 let receivedCents=0,closedCount=0,openCount=0,unknownNetCount=0,potentialNetCents=0;
 const deadlines:{id:string;property:string;date:string;kind:string}[]=[];
 const receipts:{sellerId:string;buyerId:string;property:string;receivedCents:number;closingDate:string;titleCompany:string}[]=[];
 for(const r of rows){
 const m=decryptRecord(r.management_payload,"management:"+r.id) as any;
 const p=decryptRecord(r.payload,"inquiry:"+r.id) as any;
 const property=String(p.property??"Unknown property");
 if(r.follow_up_date&&!["archived","disqualified","converted"].includes(r.lead_status)&&!m.contact?.doNotContact&&!p.buyer?.doNotContact)deadlines.push({id:r.id,property,date:r.follow_up_date,kind:"Lead follow-up"});
 for(const d of Array.isArray(m.deals)?m.deals:[]){
 if(d.stage==="closed"&&Number.isSafeInteger(d.receivedCents)&&d.receivedCents>=0){receivedCents+=d.receivedCents;closedCount++;receipts.push({sellerId:r.id,buyerId:d.buyerId,property,receivedCents:d.receivedCents,closingDate:d.closingDate,titleCompany:d.titleCompany});}
 else if(d.stage!=="cancelled"&&d.stage!=="closed"){openCount++;if(Number.isSafeInteger(d.potentialNet))potentialNetCents+=d.potentialNet;else unknownNetCount++;if(d.closingDate)deadlines.push({id:r.id,property,date:d.closingDate,kind:"Closing"});}
 }
 }
 return {receivedCents,closedCount,openCount,unknownNetCount,potentialNetCents,deadlines:deadlines.sort((a,b)=>a.date.localeCompare(b.date)),receipts:receipts.sort((a,b)=>b.closingDate.localeCompare(a.closingDate))};
}
