import {describe,it,expect} from "vitest";
import {expansionReady} from "./national-expansion.js";
describe("national expansion milestone",()=>{
 it("does not count metadata or disabled states",()=>expect(expansionReady([{state:"MA",productionEnabled:true,stage:"production_verified"},{state:"IN",productionEnabled:false,stage:"production_verified"},{state:"FL",productionEnabled:true,stage:"metadata_reviewed"}]).remaining).toBe(9));
 it("counts each state only once",()=>expect(expansionReady(Array(10).fill({state:"MA",productionEnabled:true,stage:"production_verified"})).complete).toBe(false));
});
