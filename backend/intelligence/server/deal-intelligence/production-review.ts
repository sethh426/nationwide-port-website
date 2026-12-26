import {qualificationBuyer} from "../pipeline.js";
import {pool} from "../../db/index.js";
import {requireSession} from "../auth.js";
import {toPropertyData} from "../property-data-contract.js";
import {createAdminReview} from "./admin-review.js";
import type {HazardSource} from "./hazard-screen.js";
const enabled=new Set<HazardSource>();
if(process.env.PORT_ENABLE_FEMA_SCREEN==="true")enabled.add("flood");
if(process.env.PORT_ENABLE_NWI_SCREEN==="true")enabled.add("wetlands");
export const handleQualificationReview=createAdminReview({
 authorize:requireSession,
 enabled,
 loadBuyer:qualificationBuyer,
 load:async(id)=>{
  const result=await pool.query("SELECT id,state,jurisdiction_id,assessment_id,evidence FROM port_parcel_candidates WHERE id=$1 AND status NOT IN ('archived','rejected')",[id]);
  return result.rows[0]?toPropertyData(result.rows[0]):null;
 }
});
