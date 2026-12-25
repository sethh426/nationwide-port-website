// Optional real-model smoke test. Downloads the pinned public model on first use.
import { fork } from "node:child_process";
import assert from "node:assert/strict";
const child = fork(new URL("./buyer-model-worker.mjs", import.meta.url), [], { execArgv: [], stdio: ["ignore", "ignore", "inherit", "ipc"] });
const timeout = setTimeout(() => { child.kill("SIGKILL"); console.error("Model smoke test timed out"); process.exitCode = 1; }, 600000);
child.on("message", message => {
  if (message.type === "ready") {
    const base = { area: "Spring Hill", minAcres: "0.23", maxAcres: "", strictBudget: true,
      notes: "Spring Hill, FL. Minimum 0.23 acres. Under $60,000." };
    child.send({ type: "review", drafts: [{ ...base, budget: "60000" }, { ...base, budget: "90000" }] });
  } else {
    try { assert.equal(message.type, "result"); assert.deepEqual(message.outputs, ["A", "B"]); console.log("Qwen CPU smoke test passed."); }
    catch { console.error("Qwen CPU smoke test failed."); process.exitCode = 1; }
    clearTimeout(timeout); child.kill();
  }
});
child.on("exit", () => { clearTimeout(timeout); });
