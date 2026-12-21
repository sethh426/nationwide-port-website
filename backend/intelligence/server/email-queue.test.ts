// @vitest-environment node
import {describe,it,expect} from "vitest";
import {validateDraft} from "./email-queue.js";
const draft={id:"12345678-1234-1234-1234-123456789abc",subject:"Land inquiry",body:"Example draft",evidence:"Documented source"};
describe("email draft validation",()=>{
 it("accepts valid drafts",()=>expect(validateDraft(draft)).toEqual(draft));
 it("rejects injected headers",()=>expect(()=>validateDraft({...draft,subject:"Hello\r\nBcc: x@example.com"})).toThrow());
 it("requires prospect evidence",()=>expect(()=>validateDraft({...draft,evidence:" "})).toThrow());
 it("rejects oversized body",()=>expect(()=>validateDraft({...draft,body:"x".repeat(5001)})).toThrow());
});
