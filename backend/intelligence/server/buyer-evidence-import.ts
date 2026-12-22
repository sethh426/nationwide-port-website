import {saveBuyer} from "./buyer-intelligence.js";
import {pool} from "../db/index.js";
export const candidates=[
  [
    "Maronda Homes",
    "https://www.marondahomes.com/fl/sebastian/vero-lake-estates-32958.html",
    "Published homesite purchase model in Vero Lake Estates; current third-party acquisition demand unconfirmed."
  ],
  [
    "Holiday Builders",
    "https://holidaybuilders.com/new-home-communities/sebastian-highlands/",
    "Published own homesites and build-on-your-lot offerings in Sebastian."
  ],
  [
    "D.R. Horton",
    "https://www.drhorton.com/florida/east-florida/vero-beach/pineapple-preserve",
    "Published Vero Beach community."
  ],
  [
    "Groza Builders",
    "https://www.grozabuilders.com/faq",
    "Published inventory-home model and Indian River service area."
  ],
  [
    "LINO Homes",
    "https://linohomes.com/",
    "Published scattered-lot construction and Vero Beach service area."
  ],
  [
    "Beachland Homes Corp.",
    "https://www.arhomes.com/builder/beachland-homes-corp/",
    "Published custom home construction on customer lots and in communities."
  ],
  [
    "RCL Development",
    "https://rcldev.com/",
    "Published Vero Beach custom home building."
  ],
  [
    "Builders East",
    "https://www.builderseastfl.com/build-on-your-lot",
    "Published barrier-island-only construction scope."
  ],
  [
    "Adams Homes of Northwest FL Inc",
    "https://business.sebastianchamber.com/member-directory/Search/builders-contractors-692978",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Apex Certified Contractors",
    "https://business.sebastianchamber.com/member-directory/Search/builders-contractors-692978",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "CEMCO Construction Company",
    "https://business.sebastianchamber.com/member-directory/Search/builders-contractors-692978",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Diaz Constructors",
    "https://business.sebastianchamber.com/member-directory/Search/builders-contractors-692978",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Hearndon Construction",
    "https://business.sebastianchamber.com/member-directory/Search/builders-contractors-692978",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "RST Quality Homes",
    "https://business.sebastianchamber.com/member-directory/Search/builders-contractors-692978",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Ryan Homes",
    "https://business.sebastianchamber.com/member-directory/Search/builders-contractors-692978",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Trendsetters Construction, Inc",
    "https://business.sebastianchamber.com/member-directory/Search/builders-contractors-692978",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Bill Bryant & Associates, LLC.",
    "https://business.indianriverchamber.com/list/category/contractors-139?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Cal Builders, Inc.",
    "https://business.indianriverchamber.com/list/category/contractors-139?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Croom Construction Company",
    "https://business.indianriverchamber.com/list/category/contractors-139?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Della Porta Construction, Inc.",
    "https://business.indianriverchamber.com/list/category/contractors-139?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Hayes Construction Group",
    "https://business.indianriverchamber.com/list/category/contractors-139?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Helmet House Construction",
    "https://business.indianriverchamber.com/list/category/contractors-139?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Huryn Construction",
    "https://business.indianriverchamber.com/list/category/contractors-139?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Proctor Construction Company",
    "https://business.indianriverchamber.com/list/category/contractors-139?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "GHO Homes",
    "https://business.indianriverchamber.com/members/category/contractor-residential-commercial-1063?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Passage Island Construction",
    "https://business.indianriverchamber.com/members/category/contractor-residential-commercial-1063?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "S&S Contracting of Florida, LLC",
    "https://business.indianriverchamber.com/members/category/contractor-residential-commercial-1063?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Samuel Construction Group, LLC",
    "https://business.indianriverchamber.com/members/category/contractor-residential-commercial-1063?o=alpha",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "Huntleigh Homes, Inc.",
    "https://members.treasurecoastba.com/member-directory/Search/custom-builder-596520",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ],
  [
    "JC Welton Construction, Inc.",
    "https://members.treasurecoastba.com/member-directory/Search/custom-builder-596520",
    "Directory-listed construction business; residential acquisition fit requires confirmation."
  ]
] as const;
export async function importEvidenceBuyers(){
 const stats={candidates:candidates.length,inserted:0,duplicates:0,failed:0};
 for(const [name,source,notes] of candidates){
 try{const result=await saveBuyer({name,source,state:"FL",town:"",email:"",phone:"",notes:notes+" Evidence reviewed 2026-12-21. Florida business location/service evidence only; acquisition geography, budget, acreage and demand unconfirmed.",minAcres:null,maxAcres:null,budget:null,demandConfirmed:false,doNotContact:false});if(result.duplicate)stats.duplicates++;else stats.inserted++;}catch{stats.failed++;}
 }return stats;
}
if(process.argv[1]?.endsWith("/buyer-evidence-import.ts")){
 try{const result=await importEvidenceBuyers();console.log(JSON.stringify(result));if(result.failed)process.exitCode=1;}finally{await pool.end();}
}
