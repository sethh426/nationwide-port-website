import {describe,it,expect,vi} from "vitest";
import {parseResearchRequest,runParallelResearch,ResearchInputError,ResearchUnavailable,ResearchProviderError} from "./parallel-research.js";
const env={PORT_ENABLE_PARALLEL_RESEARCH:"true",PARALLEL_API_KEY:"synthetic-test-key",PORT_PARALLEL_DAILY_MILLS_LIMIT:"100000"};
function mock(data:unknown,status=200) {
  return vi.fn(async (_url: string | URL | Request,_init?:RequestInit)=>new Response(JSON.stringify(data),{status}));
}
describe("Parallel web research",()=>{
  it("rejects empty queries, extra fields, and non-public URLs",()=>{
    for(const input of [
      {operation:"search",objective:"Vacant land",search_queries:[]},
      {operation:"search",objective:"Vacant land",search_queries:["land sales"],mode:"advanced"},
      {operation:"extract",objective:"Evidence",urls:["http://127.0.0.1/"]},
      {operation:"extract",objective:"Evidence",urls:["http://user:pass@county.gov/"]},
      {operation:"extract",objective:"Evidence",urls:["https://foo.local/"]},
      {operation:"research",question:"Land",effort:"high"},
    ]) expect(()=>parseResearchRequest(input)).toThrow(ResearchInputError);
  });
  it("does not call provider without feature flag and key",async()=>{
    const fetcher=mock({});
    await expect(runParallelResearch({operation:"search",objective:"Land",search_queries:["land sales"]},{fetcher,env:{}})).rejects.toBeInstanceOf(ResearchUnavailable);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("sends fast v1 search and preserves results, warnings and session",async()=>{
    const data={results:[{url:"https://county.gov/land",excerpts:["public evidence"]}],warnings:[{message:"warning"}],session_id:"session_1"};
    const fetcher=mock(data);
    const result=await runParallelResearch({operation:"search",objective:"Find public land sales",search_queries:["county vacant land sales"]},{fetcher,env});
    const [url,init]=fetcher.mock.calls[0];
    expect(url).toBe("https://api.parallel.ai/v1/search");
    expect(init?.headers).toMatchObject({"x-api-key":"synthetic-test-key"});
    expect(JSON.parse(String(init?.body))).toEqual({objective:"Find public land sales",search_queries:["county vacant land sales"],mode:"fast"});
    expect(result).toMatchObject({results:data.results,warnings:data.warnings,sessionId:"session_1",evidenceStatus:"unverified"});
  });
  it("preserves extraction failures and uses v1 nested settings",async()=>{
    const fetcher=mock({results:[],errors:[{url:"https://county.gov/land"}]});
    const result=await runParallelResearch({operation:"extract",objective:"Find evidence",urls:["https://county.gov/land"],full_content:true,session_id:"session_1"},{fetcher,env});
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toMatchObject({advanced_settings:{full_content:true},session_id:"session_1"});
    expect(result).toMatchObject({errors:[{url:"https://county.gov/land"}],results:[]});
  });
  it("uses Bearer authentication and retains citations",async()=>{
    const citation={type:"url_citation",url:"https://county.gov/land",title:"County",start_index:0,end_index:5};
    const fetcher=mock({status:"completed",id:"resp_1",output:[{type:"message",content:[{type:"output_text",text:"Result",annotations:[citation]}]}]});
    const result=await runParallelResearch({operation:"research",question:"What does the county require?"},{fetcher,env});
    const [url,init]=fetcher.mock.calls[0];
    expect(url).toBe("https://api.parallel.ai/v1/responses");
    expect(init?.headers).toMatchObject({Authorization:"Bearer synthetic-test-key"});
    expect(JSON.parse(String(init?.body))).toMatchObject({model:"parallel",reasoning:{effort:"low"}});
    expect(result).toMatchObject({answer:"Result",citations:[citation]});
  });
  it("does not retry failed calls or expose provider error bodies",async()=>{
    const fetcher=mock({error:"private provider content"},401);
    await expect(runParallelResearch({operation:"search",objective:"Land",search_queries:["land sales"]},{fetcher,env})).rejects.toMatchObject({status:401,message:"Research provider request failed"});
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("rejects incomplete research responses",async()=>{
    const fetcher=mock({status:"incomplete",output:[]});
    await expect(runParallelResearch({operation:"research",question:"Research land"},{fetcher,env})).rejects.toBeInstanceOf(ResearchProviderError);
  });
});
