import { fork, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, statfsSync } from "node:fs";
import { freemem } from "node:os";
import { previewBuyerText, type BuyerTextDraft } from "./buyer-text.js";

export const MODEL_ID = "onnx-community/Qwen2.5-0.5B-Instruct";
export const MODEL_REVISION = "22942cb7d7ba4cc81bb4673549ca4d4614469b5e";
type Review = { area: string; status: "agrees" | "review"; detail: string };
type Job = {
  id: string; owner: string; state: "loading" | "reviewing" | "complete" | "failed";
  expires: number; error?: string; preview?: ReturnType<typeof previewBuyerText>; reviews?: Review[];
};
let child: ChildProcess | undefined;
let ready = false;
let active: Job | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;
let deadline: ReturnType<typeof setTimeout> | undefined;

function stop() {
  if (idle) clearTimeout(idle);
  if (deadline) clearTimeout(deadline);
  const old = child;
  child = undefined; ready = false;
  if (old) { old.removeAllListeners(); old.kill("SIGKILL"); }
}
function availableMemory() {
  let available = freemem();
  try {
    const max = readFileSync("/sys/fs/cgroup/memory.max", "utf8").trim();
    const current = Number(readFileSync("/sys/fs/cgroup/memory.current", "utf8"));
    if (max !== "max" && Number.isFinite(current)) available = Math.min(available, Number(max) - current);
  } catch { /* cgroup v2 may not be present */ }
  return available;
}
export function modelResources() {
  let disk = 0;
  try { const fs = statfsSync("/tmp"); disk = Number(fs.bavail) * Number(fs.bsize); } catch { /* unavailable */ }
  return { memory: availableMemory(), disk };
}
export function modelStatus() {
  const resources = modelResources();
  return {
    model: MODEL_ID, revision: MODEL_REVISION,
    state: active && ["loading", "reviewing"].includes(active.state) ? active.state : ready ? "warm" : "on_demand",
    sufficientResources: resources.memory >= 1600 * 1024 ** 2 && resources.disk >= 1200 * 1024 ** 2,
  };
}

// The model chooses between two tokens. Its judgment never changes extracted values.
export function checkModelOutput(raw: unknown, draft: BuyerTextDraft): Review {
  if (raw === "A") return { area: draft.area, status: "agrees", detail: "Qwen found no disagreement in the proposed fields." };
  return { area: draft.area, status: "review", detail: raw === "B"
    ? "Qwen flagged a possible mismatch. Check the original text."
    : "Model output could not be validated." };
}

function fail(job: Job, message: string) {
  job.state = "failed"; job.error = message; job.preview = undefined;
  stop();
}
function sendReview(job: Job) {
  if (!child?.connected || !job.preview) return fail(job, "Model worker unavailable.");
  if (idle) clearTimeout(idle);
  job.state = "reviewing";
  if (deadline) clearTimeout(deadline);
  deadline = setTimeout(() => fail(job, "Model review timed out."), 180_000);
  child.send({ type: "review", drafts: job.preview.drafts }, err => {
    if (err && active === job) fail(job, "Model worker unavailable.");
  });
}
const cleanup = setInterval(() => {
  if (active && active.expires < Date.now() && !["loading", "reviewing"].includes(active.state)) active = undefined;
}, 60_000);
cleanup.unref();
export function startModelReview(text: unknown, owner: string) {
  if (active && ["loading", "reviewing"].includes(active.state)) throw Error("A model review is already running.");
  const preview = previewBuyerText(text);
  if (preview.drafts.length > 4) throw Error("Use at most four areas per model review.");
  if (!child && (modelResources().memory < 1600 * 1024 ** 2 || modelResources().disk < 1200 * 1024 ** 2))
    throw Error("The server needs at least 1.6 GiB available memory and 1.2 GiB temporary disk for Qwen.");
  const job: Job = { id: randomBytes(24).toString("hex"), owner, state: child ? "reviewing" : "loading",
    expires: Date.now() + 15 * 60_000, preview };
  active = job;
  if (ready && child?.connected) {
    sendReview(job);
  } else {
    // Do not inherit application credentials into the model process.
    const env: NodeJS.ProcessEnv = { PATH: process.env.PATH, HOME: "/tmp", HF_HUB_DISABLE_TELEMETRY: "1",
      DO_NOT_TRACK: "1", OMP_NUM_THREADS: "2" };
    for (const k of ["HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "NODE_EXTRA_CA_CERTS", "NODE_USE_ENV_PROXY"])
      if (process.env[k]) env[k] = process.env[k];
    child = fork(new URL("./buyer-model-worker.mjs", import.meta.url), [], {
      env, execArgv: [], stdio: ["ignore", "ignore", "ignore", "ipc"],
    });
    child.on("message", (message: any) => {
      const current = active;
      if (!current || !["loading", "reviewing"].includes(current.state)) return;
      if (message?.type === "ready" && current.state === "loading") { ready = true; return sendReview(current); }
      if (message?.type === "error") return fail(current, "Model download or inference failed. Check server resources and network.");
      if (message?.type === "result" && current.state === "reviewing" && current.preview) {
        if (!Array.isArray(message.outputs) || message.outputs.length !== current.preview.drafts.length)
          return fail(current, "Model output could not be validated.");
        current.reviews = current.preview.drafts.map((d, i) => checkModelOutput(message.outputs[i], d));
        current.state = "complete";
        if (deadline) clearTimeout(deadline);
        idle = setTimeout(stop, 90_000);
      }
    });
    child.on("error", () => { if (active) fail(active, "Model worker unavailable."); });
    child.on("exit", () => {
      child = undefined; ready = false;
      if (active && ["loading", "reviewing"].includes(active.state)) fail(active, "Model worker stopped.");
    });
    deadline = setTimeout(() => fail(job, "Model loading timed out."), 10 * 60_000);
  }
  return { id: job.id, state: job.state };
}
export function modelJob(id: string, owner: string) {
  if (!active || active.id !== id || active.owner !== owner || active.expires < Date.now()) return null;
  const { state, error, preview, reviews } = active;
  return state === "complete" ? { state, preview, reviews } : { state, error };
}
