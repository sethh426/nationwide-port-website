// Provider output is untrusted research evidence. No request runs without explicit setup.
type Obj = Record<string, unknown>;
export class ResearchInputError extends Error {}
export class ResearchUnavailable extends Error {}
export class ResearchProviderError extends Error {
  constructor(public readonly status: number) { super("Research provider unavailable"); }
}
function object(value: unknown): Obj {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ResearchInputError();
  return value as Obj;
}
function text(value: unknown, max: number): string {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new ResearchInputError();
  return value.trim();
}
function only(value: Obj, keys: string[]) {
  if (Object.keys(value).some(key => !keys.includes(key))) throw new ResearchInputError();
}
function publicUrl(value: unknown): string {
  let url: URL;
  try { url = new URL(text(value, 2048)); } catch { throw new ResearchInputError(); }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !host.includes(".") || /^[\d[]/.test(host) ||
      /(?:^|\.)(localhost|local|internal|test|invalid|example|onion|lan)$/.test(host))
    throw new ResearchInputError();
  return url.href;
}
export type ResearchRequest =
  | { operation: "search"; objective: string; search_queries: string[] }
  | { operation: "extract"; objective: string; urls: string[]; full_content: boolean; session_id?: string }
  | { operation: "research"; question: string; effort: "low" | "medium" };
export function parseResearchRequest(input: unknown): ResearchRequest {
  const d = object(input);
  if (d.operation === "search") {
    only(d, ["operation", "objective", "search_queries"]);
    if (!Array.isArray(d.search_queries) || d.search_queries.length < 1 || d.search_queries.length > 3)
      throw new ResearchInputError();
    return {operation: "search", objective: text(d.objective, 1000), search_queries: d.search_queries.map(q => text(q, 150))};
  }
  if (d.operation === "extract") {
    only(d, ["operation", "objective", "urls", "full_content", "session_id"]);
    if (!Array.isArray(d.urls) || d.urls.length < 1 || d.urls.length > 3 ||
        (d.full_content !== undefined && typeof d.full_content !== "boolean")) throw new ResearchInputError();
    return {operation: "extract", objective: text(d.objective, 1000),
      urls: [...new Set(d.urls.map(publicUrl))], full_content: d.full_content === true,
      ...(d.session_id === undefined ? {} : {session_id: text(d.session_id, 200)})};
  }
  if (d.operation === "research") {
    only(d, ["operation", "question", "effort"]);
    if (d.effort !== undefined && d.effort !== "low" && d.effort !== "medium") throw new ResearchInputError();
    return {operation: "research", question: text(d.question, 2000), effort: d.effort === "medium" ? "medium" : "low"};
  }
  throw new ResearchInputError();
}
export function parallelConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  const limit = Number(env.PORT_PARALLEL_DAILY_CALL_UNITS);
  return env.PORT_ENABLE_PARALLEL_RESEARCH === "true" &&
    env.PORT_PARALLEL_BILLING_REVIEWED === "true" && !!env.PARALLEL_API_KEY?.trim() &&
    Number.isSafeInteger(limit) && limit >= 1 && limit <= 1000;
}
// This is an additional process-local guard. Enforce a separate provider account limit.
export class DailyCallLimit {
  private day = "";
  private used = 0;
  reserve(units: number, limit: number, now = new Date()) {
    const day = now.toISOString().slice(0, 10);
    if (day !== this.day) { this.day = day; this.used = 0; }
    if (this.used + units > limit) throw new ResearchProviderError(429);
    this.used += units;
  }
}
const daily = new DailyCallLimit();
async function readResponse(response: Response): Promise<Obj> {
  if (!response.body) throw new ResearchProviderError(502);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 1_000_000) throw new ResearchProviderError(502);
      chunks.push(value);
    }
    return object(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch { throw new ResearchProviderError(502); }
  finally { await reader.cancel().catch(() => {}); }
}
export async function runParallelResearch(input: unknown, options: {
  env?: NodeJS.ProcessEnv; fetcher?: typeof fetch; limit?: DailyCallLimit;
} = {}) {
  const request = parseResearchRequest(input);
  const env = options.env ?? process.env;
  if (!parallelConfigured(env) ||
      (request.operation === "research" && env.PORT_PARALLEL_RESPONSES_APPROVED !== "true"))
    throw new ResearchUnavailable();
  let path: string, body: Obj, units = 1, timeout = 15000;
  if (request.operation === "search") {
    path = "/search";
    body = {objective: request.objective, search_queries: request.search_queries, mode: "fast"};
  } else if (request.operation === "extract") {
    path = "/extract";
    units = request.urls.length;
    timeout = 30000;
    body = {objective: request.objective, urls: request.urls, mode: "fast",
      advanced_settings: {full_content: request.full_content},
      ...(request.session_id ? {session_id: request.session_id} : {})};
  } else {
    path = "/responses";
    timeout = 55000;
    body = {model: "parallel", input: request.question, reasoning: {effort: request.effort}};
  }
  (options.limit ?? daily).reserve(units, Number(env.PORT_PARALLEL_DAILY_CALL_UNITS));
  const headers: Record<string, string> = {"Content-Type": "application/json"};
  if (request.operation === "research") headers.Authorization = "Bearer " + env.PARALLEL_API_KEY!.trim();
  else headers["x-api-key"] = env.PARALLEL_API_KEY!.trim();
  let response: Response;
  try {
    response = await (options.fetcher ?? fetch)("https://api.parallel.ai/v1" + path, {
      method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout), redirect: "error",
    });
  } catch { throw new ResearchProviderError(503); }
  if (!response.ok) throw new ResearchProviderError(response.status === 429 ? 429 : 503);
  const data = await readResponse(response);
  if (request.operation === "research") {
    if (data.status !== "completed" || !Array.isArray(data.output)) throw new ResearchProviderError(502);
    const parts = data.output.flatMap((item: any) => item?.type === "message" && Array.isArray(item.content)
      ? item.content.filter((part: any) => part?.type === "output_text" && typeof part.text === "string") : []);
    if (!parts.length) throw new ResearchProviderError(502);
    return {provider: "parallel", operation: request.operation, evidenceStatus: "unverified",
      retrievedAt: new Date().toISOString(), answer: parts.map((p: any) => p.text).join("\n"),
      citations: parts.flatMap((p: any) => Array.isArray(p.annotations) ? p.annotations.filter((a: any) => a?.type === "url_citation") : [])};
  }
  if (!Array.isArray(data.results)) throw new ResearchProviderError(502);
  return {provider: "parallel", operation: request.operation, evidenceStatus: "unverified",
    retrievedAt: new Date().toISOString(), results: data.results, errors: data.errors ?? [],
    warnings: data.warnings ?? [], sessionId: data.session_id};
}
