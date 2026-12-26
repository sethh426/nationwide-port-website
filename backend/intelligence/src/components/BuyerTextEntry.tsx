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
  const [reviewed, setReviewed] = useState<number[]>([]);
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
  const [ready, setReady] = useState(false);
  const [draftStatus, setDraftStatus] = useState("Loading draft…");
  const revision = useRef(0);
  const pending = useRef<unknown>(null);
  const lastSent = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(false);
  function nextRevision() {
    revision.current = Math.max(Date.now(), revision.current + 1);
    return revision.current;
  }
  function sendDraft(draft: unknown, keepalive = false) {
    const signature = JSON.stringify(draft);
    if (signature === lastSent.current) return;
    lastSent.current = signature;
    const rev = nextRevision();
    const tooLarge = !!draft && (new TextEncoder().encode(signature).length > 28500 ||
      ((draft as { preview?: Preview }).preview?.drafts.length ?? 0) > 30);
    const savedDraft = tooLarge ? { ...(draft as object), preview: null } : draft;
    void fetch("/api/admin/buyer-draft", {
      method: "POST", credentials: "same-origin", cache: "no-store", keepalive,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draft: savedDraft, revision: rev }),
    }).then(r => {
      if (!r.ok) throw Error("Draft could not be saved");
      if (mounted.current && revision.current === rev) setDraftStatus(tooLarge ? "Text saved. Large review edits are not saved for recovery." : draft ? "Draft saved for this session" : "Draft cleared");
    }).catch(() => {
      if (revision.current === rev) {
        lastSent.current = "";
        if (mounted.current) setDraftStatus("Draft not saved. Check your connection.");
      }
    });
  }
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    void fetch("/api/admin/buyer-draft", { credentials: "same-origin", cache: "no-store", signal: controller.signal })
      .then(async r => {
        if (r.status === 401) { onUnauthorized(); return; }
        if (!r.ok) throw Error("Draft unavailable");
        const data = await r.json();
        if (controller.signal.aborted) return;
        revision.current = data.revision || 0;
        if (data.draft) {
          const d = data.draft;
          setText(d.text); setName(d.name); setReference(d.reference); setDate(d.date);
          setPreview(d.preview || undefined);
          setDraftStatus("Draft restored");
        } else setDraftStatus("Your draft saves automatically");
      }).catch(() => { if (!controller.signal.aborted) setDraftStatus("Draft recovery unavailable"); })
      .finally(() => { if (!controller.signal.aborted) setReady(true); });
    const flush = () => {
      if (timer.current) clearTimeout(timer.current);
      if (pending.current) sendDraft(pending.current, true);
    };
    const visibility = () => { if (document.hidden) flush(); };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", flush);
    return () => {
      controller.abort(); mounted.current = false;
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const draft = text || name || reference || date || preview
      ? { text, name, reference, date, preview: preview || null } : null;
    pending.current = draft;
    if (!draft) return;
    setDraftStatus("Saving draft…");
    timer.current = setTimeout(() => sendDraft(draft), 600);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [ready, text, name, reference, date, preview]);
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
    setConfirmed(false); setReviews(undefined);
    setReviewed(r => r.filter(i => i !== index));
    setPreview({ ...preview, drafts: preview.drafts.map((d, i) => i === index ? { ...d, [key]: value } : d) });
  }
  function addTier(index: number) {
    if (!preview || preview.drafts.length >= 30) return;
    const original = preview.drafts[index];
    const extra = { ...original, budget: "", minAcres: "", maxAcres: "", strictBudget: false,
      tierLabel: undefined, blocked: true, notes: "Selected tier: enter condition\nSource: " + original.notes,
      issues: ["Enter this tier's ceiling and conditions, then verify against the source."] };
    setPreview({ ...preview, drafts: [...preview.drafts.slice(0, index + 1), extra, ...preview.drafts.slice(index + 1)] });
    setReviewed([]); setReviews(undefined); setConfirmed(false);
  }
  function removeDraft(index: number) {
    if (!preview || preview.drafts.length <= 1) return;
    setPreview({ ...preview, drafts: preview.drafts.filter((_, i) => i !== index) });
    setReviewed([]); setReviews(undefined); setConfirmed(false);
  }
  async function save() {
    if (!preview || !name.trim()) return;
    if (confirmed && (!reference.trim() || !date || preview.drafts.some((d, i) => !d.budget || (d.blocked && !reviewed.includes(i))))) {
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
      const csv = headers + "\n" + lines.join("\n");
      if (csv.length > 30000) throw Error("These drafts exceed the import limit. Save smaller batches.");
      const result = await request("pipeline", { action: "import", csv });
      if (result.issues?.length) {
        setMessage("Import needs review. " + result.issues.join(" · "));
        if (result.added) onSaved();
        return;
      } else {
        setMessage(result.added + " new buyer records saved. " + (confirmed ? "Confirmation recorded." : "Demand remains unconfirmed."));
      }
      pending.current = null;
      if (timer.current) clearTimeout(timer.current);
      sendDraft(null, true);
      setPreview(undefined); setReviews(undefined); setReviewed([]); setText(""); setName(""); setReference(""); setDate("");
      setConfirmed(false); onSaved();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Request unavailable";
      const row = /(?:Check buyer row|Buyer row) (\d+)/i.exec(msg);
      if (row && preview.drafts[Number(row[1]) - 2]) {
        const area = preview.drafts[Number(row[1]) - 2].area;
        setError(area + " needs attention. " + (msg.split(" · ")[1] || "Check the price and acreage fields.") +
          " Open this area to edit, then save again.");
      } else failed(e);
    } finally { setBusy(false); }
  }
  const blocked = !!preview?.drafts.some((d, i) => !d.budget || (d.blocked && !reviewed.includes(i)));
  return (
    <section className="buyer-text-entry" aria-labelledby="buyer-text-title">
      <div className="intake-heading">
        <div className="intake-icon" aria-hidden="true">✦</div>
        <div><small>BUYER WORKSPACE</small><h3 id="buyer-text-title" tabIndex={-1}>Add buyer criteria</h3></div>
      </div>
      <div className="intake-steps" aria-label="Intake progress">
        <span className={!preview ? "current" : "done"}>1 · Paste</span>
        <span className={preview ? "current" : ""}>2 · Review &amp; save</span>
      </div>
      <p>Paste the entire buyer message. PORT will organize the areas for review.</p>
      <div className="intake-draft-status" role="status"><i/> {draftStatus}</div>
      <fieldset disabled={busy || !ready}>
        <label>Buyer name
          <input value={name} maxLength={150} onChange={e => { setName(e.target.value); setConfirmed(false); }} placeholder="Buyer or company"/>
        </label>
        {!preview && <label>Buyer criteria
          <textarea value={text} maxLength={12000} rows={6} onChange={e => {
            setText(e.target.value); setPreview(undefined); setReviews(undefined); setConfirmed(false); setError(""); setMessage("");
          }} placeholder="Paste the buyer’s complete message here…"/>
        </label>}
        {!preview && <>
          <button type="button" className="port-action-primary" disabled={!text.trim()} onClick={() => void extract()}>
            {busy ? "Working…" : "Organize criteria →"}
          </button>
          <details className="intake-advanced">
            <summary>Optional model review</summary>
            <p>Qwen checks the extracted criteria. First use may take several minutes. Status · {modelState.replaceAll("_", " ")}.</p>
            <button type="button" disabled={!text.trim()} onClick={() => void extractWithModel()}>Run Qwen review</button>
          </details>
        </>}
        {preview && <div className="buyer-text-preview">
          <div className="intake-review-heading"><h4>Review areas</h4><span>{preview.drafts.length} areas</span></div>
          <p>Open an area to check or edit its details. Restrictions remain in each area's notes.</p>
          {preview.drafts.map((d, i) => <details key={i} className="buyer-text-row">
            <summary><span>{d.area}{d.tierLabel ? " · " + d.tierLabel : d.zip ? " · " + d.zip : ""}</span><em>{d.blocked && !reviewed.includes(i) ? "Needs review" : d.budget ? (d.strictBudget ? "Below " : "Up to ") + Number(d.budget).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }) : "Ceiling needed"}</em></summary>
            <fieldset>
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
            {d.issues.some(x => x.includes("price") || x.includes("tier")) &&
              <button type="button" onClick={() => addTier(i)}>Add another tier</button>}
            {preview.drafts.length > 1 && <button type="button" onClick={() => removeDraft(i)}>Remove draft</button>}
            {d.blocked && <label className="buyer-text-check">
              <input type="checkbox" disabled={!/^\d+(?:\.\d{1,2})?$/.test(d.budget) || Number(d.budget) <= 0}
                checked={reviewed.includes(i)} onChange={e => {
                  setReviewed(r => e.target.checked ? [...r, i] : r.filter(n => n !== i)); setConfirmed(false);
                }}/> I checked and corrected this row against the source.
            </label>}
            </fieldset>
          </details>)}
          <details className="intake-advanced"><summary>Confirm directly with buyer (optional)</summary>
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
          </details>
          <p>{blocked ? "Resolve flagged rows before confirming. You can save these as unconfirmed drafts." :
            "Unconfirmed criteria stay paused until reviewed."}</p>
          <button type="button" onClick={() => { setPreview(undefined); setReviews(undefined); setReviewed([]); setConfirmed(false); }}>Back to text</button>
          <button type="button" className="port-action-primary" disabled={!name.trim()} onClick={() => void save()}>
            {confirmed ? "Save confirmed criteria" : "Save unconfirmed drafts"}
          </button>
        </div>}
      </fieldset>
      {error && <p role="alert" className="intake-error">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}



