import {describe,it,expect} from "vitest";
import {reviewContact,contactReviewStatus} from "./buyer-contact-evidence.js";
const now=Date.parse("2026-12-21"),e={company:"Fixture LLC",channel:"email",value:"test@example.org",source:"https://example.org/contact",observedAt:"2026-12-20",method:"official_business_publication"};
describe("contact evidence",()=>{
 it("accepts operator-reviewed evidence",()=>expect(contactReviewStatus(e,"Fixture LLC",false,now)).toBe("operator_reviewed"));
 it("honors suppression",()=>expect(contactReviewStatus(e,"Fixture LLC",true,now)).toBe("suppressed"));
 it("rejects mismatched identity",()=>expect(contactReviewStatus(e,"Other LLC",false,now)).toBe("unverified"));
 it("rejects stale evidence",()=>expect(()=>reviewContact({...e,observedAt:"2025-01-01"},now)).toThrow());
 it("rejects insecure source",()=>expect(()=>reviewContact({...e,source:"http://example.org"},now)).toThrow());
 it("rejects malformed email",()=>expect(()=>reviewContact({...e,value:"invalid"},now)).toThrow());
});
