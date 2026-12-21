import {describe,it,expect} from "vitest";
import {parseSalesTsv} from "./sales-tsv.js";
describe("sales TSV",()=>{
 it("parses quoted fields and CRLF",()=>expect(parseSalesTsv('"id"\t"price"\r\n"1"\t"200"\r\n',["id"])).toEqual([{id:"1",price:"200"}]));
 it("handles embedded tabs and escaped quotes",()=>expect(parseSalesTsv('id\tnote\n1\t"a\tb ""c"""',["id"])[0].note).toBe('a\tb "c"'));
 it("rejects missing headers",()=>expect(()=>parseSalesTsv("id\n1",["price"])).toThrow());
 it("rejects duplicate headers",()=>expect(()=>parseSalesTsv("id\tid\n1\t2",[])).toThrow());
 it("rejects malformed quotes",()=>expect(()=>parseSalesTsv('id\n"1',[])).toThrow());
 it("rejects wrong width",()=>expect(()=>parseSalesTsv("id\tprice\n1",[])).toThrow());
 it("enforces row budget",()=>expect(()=>parseSalesTsv("id\n1\n2",[],1)).toThrow());
});
