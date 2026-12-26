import {describe, expect, it, vi} from "vitest";
import {DailyCallLimit, parseResearchRequest, parallelConfigured, runParallelResearch,
  ResearchInputError, ResearchProviderError, ResearchUnavailable} from "./parallel-research.js";

const env = {PORT_ENABLE_PARALLEL_RESEARCH: "true", PORT_PARALLEL_BILLING_REVIEWED: "true",
  PORT_PARALLEL_DAILY_CALL_UNITS: "5", PARALLEL_API_KEY: "test-only"};
const search = {operation: "search", objective: "Find official land sales", search_queries: ["county land sales"]};
const mock = (body: unknown, status = 200) => vi.fn(async () => Response.json(body, {status}));

describe("Parallel research", () => {
  it("requires explicit activation, billing review, key and limit", async () => {
    const fetcher = mock({});
    for (const config of [{}, {...env, PORT_PARALLEL_BILLING_REVIEWED: "false"},
      {...env, PORT_PARALLEL_DAILY_CALL_UNITS: "0"}]) {
      expect(parallelConfigured(config)).toBe(false);
      await expect(runParallelResearch(search, {env: config, fetcher})).rejects.toBeInstanceOf(ResearchUnavailable);
    }
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("rejects private URLs, unsupported fields and unbounded requests", () => {
    for (const input of [
      {...search, mode: "advanced"}, {...search, search_queries: []},
      ...["https://127.0.0.1/", "https://[::1]/", "http://county.gov/", "https://user:pass@county.gov/",
        "https://foo.local/"].map(url => ({operation: "extract", objective: "Check records", urls: [url]})),
    ]) expect(() => parseResearchRequest(input)).toThrow(ResearchInputError);
  });
  it("uses v1 search and preserves evidence warnings", async () => {
    const fetcher = mock({results: [{url: "https://county.gov/land"}], warnings: [{message: "Review"}], session_id: "s1"});
    const result = await runParallelResearch(search, {env, fetcher, limit: new DailyCallLimit()});
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.parallel.ai/v1/search");
    expect(init.headers).toMatchObject({"x-api-key": "test-only"});
    expect(JSON.parse(String(init.body))).toEqual({objective: search.objective, search_queries: search.search_queries, mode: "fast"});
    expect(result).toMatchObject({evidenceStatus: "unverified", sessionId: "s1", warnings: [{message: "Review"}]});
  });
  it("uses v1 extract settings and counts URL units", async () => {
    const fetcher = mock({results: [], errors: [{url: "https://county.gov/land"}]});
    const limit = new DailyCallLimit();
    const input = {operation: "extract", objective: "Review records", urls: ["https://county.gov/land"], full_content: true};
    const result = await runParallelResearch(input, {env: {...env, PORT_PARALLEL_DAILY_CALL_UNITS: "1"}, fetcher, limit});
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.parallel.ai/v1/extract");
    expect(JSON.parse(String(init.body)).advanced_settings).toEqual({full_content: true});
    expect(result.errors).toHaveLength(1);
    await expect(runParallelResearch(search, {env: {...env, PORT_PARALLEL_DAILY_CALL_UNITS: "1"}, fetcher, limit}))
      .rejects.toBeInstanceOf(ResearchProviderError);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("requires separate approval for responses and never returns provider errors", async () => {
    const fetcher = mock({error: "private"}, 401);
    const input = {operation: "research", question: "Review land records"};
    await expect(runParallelResearch(input, {env, fetcher})).rejects.toBeInstanceOf(ResearchUnavailable);
    expect(fetcher).not.toHaveBeenCalled();
    await expect(runParallelResearch(input, {env: {...env, PORT_PARALLEL_RESPONSES_APPROVED: "true"}, fetcher, limit: new DailyCallLimit()}))
      .rejects.toMatchObject({status: 503});
  });
});
