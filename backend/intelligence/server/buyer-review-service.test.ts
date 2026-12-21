import {describe,it,expect,vi} from "vitest";
vi.mock("./buyer-crm-intake.js",()=>({persistReviewedCandidate:vi.fn()}));
import {reviewChicagoCandidate} from "./buyer-review-service.js";
import type {Candidate} from "./buyer-source-intake.js";
const candidate:Candidate={company:"Synthetic LLC",state:"IL",sourceUrl:"https://example.org/source",recordId:"fixture",retrievedAt:"2026-01-01T00:00:00Z",stage:"discovered",demandConfirmed:false};
const setup=()=>({authorize:vi.fn().mockResolvedValue(undefined),config:{approved:true,enabled:true},discover:vi.fn().mockResolvedValue({candidates:[candidate],reviewGroups:[],retrievedAt:candidate.retrievedAt,persisted:false}),persist:vi.fn().mockResolvedValue({id:"fixture",duplicate:false})});
const selection={recordId:"fixture",company:"Synthetic LLC"};
describe("authenticated buyer review",()=>{
 it("rejects unauthorized sessions before retrieval",async()=>{const d=setup();d.authorize.mockRejectedValue(new Error("Unauthorized"));await expect(reviewChicagoCandidate("invalid",selection,d)).rejects.toThrow("Unauthorized");expect(d.discover).not.toHaveBeenCalled();expect(d.persist).not.toHaveBeenCalled();});
 it("blocks disabled sources",async()=>{const d=setup();d.config.enabled=false;await expect(reviewChicagoCandidate("session",selection,d)).rejects.toThrow("disabled");expect(d.discover).not.toHaveBeenCalled();});
 it("rejects missing candidates",async()=>{const d=setup();await expect(reviewChicagoCandidate("session",{...selection,recordId:"missing"},d)).rejects.toThrow("no longer available");expect(d.persist).not.toHaveBeenCalled();});
 it("ignores client evidence and demand claims",async()=>{const d=setup();await reviewChicagoCandidate("session",{...selection,demandConfirmed:true,sourceUrl:"https://example.org/forged"},d);expect(d.persist).toHaveBeenCalledWith(candidate,{approved:true});});
 it("rejects malformed selections",async()=>{const d=setup();await expect(reviewChicagoCandidate("session",{recordId:123},d)).rejects.toThrow("Invalid selection");expect(d.discover).not.toHaveBeenCalled();});
});
