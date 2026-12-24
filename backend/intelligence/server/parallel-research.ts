// Server-only adapter. Returned web content is untrusted research evidence.
type RecordValue = Record<string, unknown>;
export class ResearchInputError extends Error {}
export class ResearchUnavailable extends Error {}
export class ResearchProviderError extends Error {
  constructor(public readonly status: number) { super("Research provider request failed"); }
}
function object(value: unknown): RecordValue {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ResearchInputError("Expected object");
  return value as RecordValue;
}
function bounded(value: unknown, max: number): string {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new ResearchInputError("Invalid text");
  return value.trim();
}
function exact(value: RecordValue, keys: string[]) {
  if (Object.keys(value).some(k => !keys.includes(k))) throw new ResearchInputError("Unknown field");
}
function publicUrl(value: unknown): string {
  const raw = bounded(value, 2048);
  let url: URL;
  try { url = new URL(raw); } catch { throw new ResearchInputError("Invalid URL"); }
  const host = url.hostname.toLowerCase();
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      url.port || !host.includes(".") || /^\d|\[/.test(host) ||
      /(?:^|\.)(localhost|local|internal|test|invalid|example|onion|lan)$/.test(host))
    throw new ResearchInputError("Only public web URLs are supported");
  return url.href;
}
export type ResearchRequest =
  | { operation: "search"; objective: string; search_queries: string[] }
  | { operation: "extract"; objective: string; urls: string[]; full_content: boolean; session_id?: string }
  | { operation: "research"; question: string; effort: "low" | "medium" };
export function parseResearchRequest(input: unknown): ResearchRequest {
  const d = object(input);
  if (d.operation === "search") {
    exact(d, ["operation","objective","search_queries"]);
    if (!Array.isArray(d.search_queries) || d.search_queries.length < 1 || d.search_queries.length > 3) throw new ResearchInputError("Supply one to three queries");
    return {operation:"search", objective:bounded(d.objective,1000), search_queries:d.search_queries.map(q=>bounded(q,150))};
  }
  if (d.operation === "extract") {
    exact(d, ["operation","objective","urls","full_content","session_id"]);
    if (!Array.isArray(d.urls) || d.urls.length < 1 || d.urls.length > 3) throw new ResearchInputError("Supply one to three URLs");
    if (d.full_content !== undefined && typeof d.full_content !== "boolean") throw new ResearchInputError("Invalid full_content");
    return {operation:"extract", objective:bounded(d.objective,1000), urls:[...new Set(d.urls.map(publicUrl))], full_content:d.full_content===true,
      ...(d.session_id === undefined ? {} : {session_id:bounded(d.session_id,200)})};
  }
  if (d.operation === "research") {
    exact(d, ["operation","question","effort"]);
    if (d.effort !== undefined && d.effort !== "low" && d.effort !== "medium") throw new ResearchInputError("Invalid effort");
    return {operation:"research",question:bounded(d.question,2000),effort:d.effort==="medium"?"medium":"low"};
  }
  throw new ResearchInputError("Unknown operation");
}
export function parallelConfigured(env = process.env): boolean {
  return env.PORT_ENABLE_PARALLEL_RESEARCH === "true" && Boolean(env.PARALLEL_API_KEY?.trim());
}
// One shared process-wide daily limit, not a durable billing limit. No automatic retries.
let budgetDay = "";
let reserved = 0;
function reserve(units: number, env: NodeJS.ProcessEnv) {
  const cap = Number(env.PORT_PARALLEL_DAILY_MILLS_LIMIT ?? "500");
  // The limit is in thousandths of a dollar, default 500 mills = $0.50.
  const day = new Date().toISOString().slice(0,10);
  if (day !== budgetDay) { budgetDay = day; reserved = 0; }
  if (!Number.isSafeInteger(cap) || cap < 1 || reserved + units > cap) throw new ResearchProviderError(429);
  reserved += units;
}
export async function runParallelResearch(input: unknown, options: {fetcher?: typeof fetch; env?: NodeJS.ProcessEnv} = {}) {
  const d = parseResearchRequest(input);
  const env = options.env ?? process.env;
  if (!parallelConfigured(env)) throw new ResearchUnavailable("Research not configured");
  const key = env.PARALLEL_API_KEY!.trim();
  const fetcher = options.fetcher ?? fetch;
  let path: string, body: RecordValue, cost: number, timeout: number;
  if (d.operation === "search") {
    path="/search"; body={objective:d.objective, search_queries:d.search_queries, mode:"fast"}; cost=1; timeout=15000;
  } else if (d.operation === "extract") {
    path="/extract"; body={urls:d.urls, objective:d.objective, advanced_settings:{full_content:d.full_content}, ...(d.session_id ? {session_id:d.session_id} : {})}; cost=d.urls.length; timeout=30000;
  } else {
    path="/responses"; body={model:"parallel",input:d.question,reasoning:{effort:d.effort}}; cost=d.effort==="medium"?50:10; timeout=90000;
  }
  reserve(cost,env);
  const headers: Record<string,string> = {"Content-Type":"application/json"};
  if (d.operation === "research") headers.Authorization = "Bearer " + key;
  else headers["x-api-key"] = key;
  let response: Response;
  try {
    response=await fetcher("https://api.parallel.ai/v1"+path,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(timeout),redirect:"error"});
  } catch { throw new ResearchProviderError(503); }
  if (!response.ok) throw new ResearchProviderError(response.status);
  let data: RecordValue;
  try { data=object(await response.json()); } catch { throw new ResearchProviderError(502); }
  if (d.operation === "research") {
    if (data.status !== "completed" || !Array.isArray(data.output)) throw new ResearchProviderError(502);
    const parts = data.output.flatMap(item => {
      if (!item || item.type !== "message" || !Array.isArray(item.content)) return [];
      return item.content.filter((part: any)=>part && part.type==="output_text" && typeof part.text==="string");
    });
    if (!parts.length) throw new ResearchProviderError(502);
    return {provider:"parallel",operation:d.operation,evidenceStatus:"unverified",retrievedAt:new Date().toISOString(),
      responseId:data.id,answer:parts.map(p=>p.text).join("\n"),citations:parts.flatMap(p=>Array.isArray(p.annotations)?p.annotations.filter((a:any)=>a?.type==="url_citation"):[]),usage:data.usage};
  }
  if (!Array.isArray(data.results) || (d.operation==="extract" && !Array.isArray(data.errors))) throw new ResearchProviderError(502);
  return {provider:"parallel",operation:d.operation,evidenceStatus:"unverified",retrievedAt:new Date().toISOString(),
    results:data.results,errors:data.errors??[],warnings:data.warnings??[],sessionId:data.session_id,usage:data.usage};
}
