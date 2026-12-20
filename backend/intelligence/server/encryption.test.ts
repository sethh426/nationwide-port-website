import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { encryptRecord, decryptRecord } from "./encryption";
beforeEach(()=>vi.stubEnv("PORT_DATA_KEY","ab".repeat(32)));
afterEach(()=>vi.unstubAllEnvs());
describe("encrypted records",()=>{
 it("round trips and randomizes ciphertext",()=>{const x={email:"test@example.invalid"};const a=encryptRecord(x,"inquiry:1");expect(decryptRecord(a,"inquiry:1")).toEqual(x);expect(a).not.toBe(encryptRecord(x,"inquiry:1"));expect(a).not.toContain(x.email);});
 it("rejects a different context",()=>{expect(()=>decryptRecord(encryptRecord({x:1},"a"),"b")).toThrow();});
 it("rejects missing key",()=>{vi.stubEnv("PORT_DATA_KEY","");expect(()=>encryptRecord({x:1},"a")).toThrow();});
});
