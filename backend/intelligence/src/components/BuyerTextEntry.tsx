import React, { useEffect, useRef, useState } from "react";
import type { BuyerTextDraft } from "../../server/buyer-text";

type ModelReview = { area: string; status: "agrees" | "review"; detail: string };
type Preview = { tokenCount: number; tokenLimit: number; tokenizer: string; drafts: BuyerTextDraft[] };
async function request(path: string, body: unknown) {
  const response = await fetch("/api/admin/" + path, {
    method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Request unavailable");
  return result;
}
const headers = "name,email,phone,source,state,town,minAcres,maxAcres,budget,demandConfirmed,doNotContact,notes,zip,section,excludedSections,strictBudget,expires,flCounty,confirmedOn";
const csvCell = (value: unknown) => '"' + String(value ?? "").replaceAll('"', '""') + '"';

export function BuyerTextEntry({ onUnauthorized, onSaved }: {
  onUnauthorized: () => void; onSaved: () => void;
}) {
  const [text, setText] = useState("");
  const [reviews, setReviews] = useState<ModelReview[]>();
  const [modelState, setModelState] = useState("on_demand");
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/admin/buyer-model/status", { credentials: "same-origin", cache: "no-store", signal: controller.signal })
      .then(r => r.ok ? r.json() : null).then(s => { if (s) setModelState(s.sufficientResources ? s.state : "resources_unavailable"); })
      .catch(() => {});
    return () => { controller.abort(); abort.current?.abort(); };
  }, []);
  const [name, setName] = useState("");
  const [preview, setPreview] = useState<Preview>();
  const [reference, setReference] = useState("");
  const [date, setDate] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  function failed(e: unknown) {
    const msg = e instanceof Error ? e.message : "Request unavailable";
    if (msg === "Unauthorized") onUnauthorized();
    setError(msg);
  }
  async function extract() {
    setBusy(true); setError(""); setMessage(""); setPreview(undefined); setReviews(undefined); setConfirmed(false);
    try { setPreview(await request("buyer-text/preview", { text })); }
    catch (e) { failed(e); } finally { setBusy(false); }
  }
  async function extractWithModel() {
    setBusy(true); setError(""); setMessage(""); setPreview(undefined); setReviews(undefined); setConfirmed(false);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const response = await request("buyer-model/review", { text });
      setModelState(response.state);
      for (let attempt = 0; attempt < 280; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 3000));
        if (controller.signal.aborted) return;
        const r = await fetch("/api/admin/buyer-model/jobs/" + response.id, {
          credentials: "same-origin", cache: "no-store", signal: controller.signal,
        });
        const job = await r.json();
        if (!r.ok) throw Error(job.error || "Model review unavailable");
        setModelState(job.state);
        if (job.state === "failed") throw Error(job.error || "Model review failed");
        if (job.state === "complete") {
          const checks: ModelReview[] = job.reviews;
          setReviews(checks);
          setPreview({ ...job.preview, drafts: job.preview.drafts.map((d: BuyerTextDraft, i: number) =>
            checks[i]?.status === "agrees" ? d : { ...d, blocked: true,
              issues: [...d.issues, checks[i]?.detail || "Model output could not be validated."] }) });
          return;
        }
      }
      throw Error("Model review timed out. Try source-based extraction.");
    } catch (e) { if (!controller.signal.aborted) failed(e); }
    finally { if (!controller.signal.aborted) { setBusy(false); setModelState("on_demand"); } }
  }
  function edit(index: number, key: keyof BuyerTextDraft, value: string | boolean) {
    if (!preview) return;
    setConfirmed(false);
    setPreview({ ...preview, drafts: preview.drafts.map((d, i) => i === index ? { ...d, [key]: value } : d) });
  }
  async function save() {
    if (!preview || !name.trim()) return;
    if (confirmed && (!reference.trim() || !date || preview.drafts.some(d => d.blocked || !d.budget))) {
      setError("Add the direct confirmation reference and date, and resolve all flagged rows.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      const lines = preview.drafts.map(d => {
        const row: Record<string, unknown> = {
          name: name.trim(), email: "", phone: "", source: reference.trim() || "Pasted criteria (unverified)",
          state: d.state, town: d.town, minAcres: d.minAcres, maxAcres: d.maxAcres,
          budget: d.budget, demandConfirmed: confirmed, doNotContact: false, notes: d.notes,
          zip: d.zip, section: d.section, excludedSections: d.excludedSections,
          strictBudget: d.strictBudget, expires: "", flCounty: d.flCounty,
          confirmedOn: confirmed ? date : "",
        };
        return headers.split(",").map(k => csvCell(row[k])).join(",");
      });
      const result = await request("pipeline", { action: "import", csv: headers + "\n" + lines.join("\n") });
      if (result.issues?.length) {
        setMessage("Import needs review. " + result.issues.join(" · "));
        if (result.added) onSaved();
        return;
      } else {
        setMessage(result.added + " new buyer records saved. " + (confirmed ? "Confirmation recorded." : "Demand remains unconfirmed."));
      }
      setPreview(undefined); setReviews(undefined); setText(""); setConfirmed(false); onSaved();
    } catch (e) { failed(e); } finally { setBusy(false); }
  }
  const blocked = !!preview?.drafts.some(d => d.blocked || !d.budget);
  return (
    <section className="buyer-text-entry" aria-labelledby="buyer-text-title">
      <small>BUYER INTAKE</small>
      <h3 id="buyer-text-title">Paste buyer criteria</h3>
      <p>Paste a buyer's message. Put each Florida area on its own line, then review the extracted fields.</p>
      <fieldset disabled={busy}>
        <label>Buyer name
          <input value={name} maxLength={150} onChange={e => { setName(e.target.value); setConfirmed(false); }} placeholder="Buyer or company"/>
        </label>
        <label>Buyer criteria
          <textarea value={text} maxLength={12000} rows={6} onChange={e => {
            setText(e.target.value); setPreview(undefined); setReviews(undefined); setConfirmed(false); setError(""); setMessage("");
          }} placeholder="Spring Hill, FL. Minimum 0.23 acres. Under $60,000."/>
        </label>
        <div className="buyer-text-actions">
          <button type="button" className="port-action-secondary" disabled={!text.trim()} onClick={() => void extractWithModel()}>
            {busy ? "Working…" : "Add model review"}
          </button>
          <button type="button" className="port-action-primary" disabled={!text.trim()} onClick={() => void extract()}>Extract criteria</button>
        </div>
        <p role="status">Qwen 0.5B · {modelState === "resources_unavailable" ? "Server resources unavailable" :
          modelState === "loading" ? "Loading public model files…" :
          modelState === "reviewing" ? "Reviewing privately…" :
          modelState === "complete" ? "Review complete" : "Loads on demand on the PORT server"}. First use may take several minutes.</p>
        {preview && <div className="buyer-text-preview">
          <p role="status">Hugging Face {preview.tokenizer} tokenizer · {preview.tokenCount} / {preview.tokenLimit} tokens · local processing</p>
          {preview.drafts.map((d, i) => <fieldset key={i} className="buyer-text-row">
            <legend>{d.area}</legend>
            {reviews?.[i]?.status === "agrees" && <p>{reviews[i].detail}</p>}
            {d.issues.length > 0 && <ul>{d.issues.map(x => <li key={x}>{x}</li>)}</ul>}
            <div className="acq-fields">
              {([
                ["town", "Town"], ["flCounty", "Florida county code"], ["zip", "ZIP"],
                ["minAcres", "Minimum acres"], ["maxAcres", "Maximum acres"],
                ["budget", "Price ceiling in USD"], ["section", "Allowed units (|)"],
                ["excludedSections", "Excluded units (|)"],
              ] as const).map(([key, label]) => <label key={key}>{label}
                <input value={d[key]} maxLength={key === "excludedSections" ? 500 : 120}
                  onChange={e => edit(i, key, e.target.value)}/>
              </label>)}
            </div>
            <label className="buyer-text-check"><input type="checkbox" checked={d.strictBudget}
              onChange={e => edit(i, "strictBudget", e.target.checked)}/> Price must be below the ceiling</label>
            <label>Source and restrictions
              <textarea rows={3} maxLength={2000} value={d.notes} onChange={e => edit(i, "notes", e.target.value)}/>
            </label>
          </fieldset>)}
          <label>Buyer communication reference
            <input value={reference} maxLength={1000} onChange={e => { setReference(e.target.value); setConfirmed(false); }}
              placeholder="Optional unless directly confirmed"/>
          </label>
          <label>Confirmation date
            <input type="date" value={date} onChange={e => { setDate(e.target.value); setConfirmed(false); }}/>
          </label>
          <label className="buyer-text-check">
            <input type="checkbox" disabled={blocked || !reference.trim() || !date} checked={confirmed}
              onChange={e => setConfirmed(e.target.checked)}/>
            I directly confirmed every displayed criterion and restriction with this buyer.
          </label>
          <p>{blocked ? "Resolve flagged rows before confirming. You can save these as unconfirmed drafts." :
            "Unconfirmed criteria stay paused until reviewed."}</p>
          <button type="button" className="port-action-primary" disabled={!name.trim()} onClick={() => void save()}>
            {confirmed ? "Save confirmed criteria" : "Save unconfirmed drafts"}
          </button>
        </div>}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
