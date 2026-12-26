import React, { useState } from "react";
import { buyerResearchSeeds } from "./buyerResearchSeeds";

const cell = (v: unknown) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
function safeSource(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !!url.hostname && !url.username && !url.password && value.length <= 1000;
  } catch { return false; }
}
export function BuyerResearchReview({ onUnauthorized, onSaved }: {
  onUnauthorized: () => void; onSaved: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [source, setSource] = useState<string>(buyerResearchSeeds[0].source);
  const [checkedOn, setCheckedOn] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [notes, setNotes] = useState("");
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const seed = buyerResearchSeeds[index];
  function reset() { setReviewed(false); setCheckedOn(""); setNotes(""); setPreview(""); setMessage(""); }
  function csv() {
    const historic = "Historical reference " + seed.historicalDate + ": " + seed.note +
      ("historicalZips" in seed ? " Historical ZIPs: " + seed.historicalZips.join(" ") + "." : "");
    const detail = ("Operator checked public source " + checkedOn + ". Acquisition criteria and contact permission remain unconfirmed. " +
      historic + (notes.trim() ? " Review notes: " + notes.trim() : "")).slice(0, 2000);
    return ["name,state,source,notes,demandConfirmed,doNotContact",
      [seed.name, seed.state, source, detail, false, seed.doNotContact].map(cell).join(",")].join("\n");
  }
  async function submit(action: "preview" | "import") {
    const data = action === "preview" ? csv() : preview;
    if (!data || !reviewed || !safeSource(source) || !checkedOn || checkedOn > new Date().toISOString().slice(0, 10)) {
      setMessage("Check the source and review date first."); return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/admin/pipeline", { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, csv: data }) });
      if (r.status === 401) { onUnauthorized(); return; }
      const result = await r.json();
      if (!r.ok) throw Error(result.error || "Review unavailable.");
      const expectedRestriction = seed.doNotContact && result.issues?.length === 1 &&
        result.issues[0] === seed.name + " · opted out";
      if ((result.issues?.length && !expectedRestriction) || !result.added) {
        setPreview(""); setMessage("Existing or restricted record. Review the directory before importing."); return;
      }
      if (action === "preview") { setPreview(data); setMessage("Ready to save as unconfirmed research."); }
      else { reset(); setMessage("Research record saved with demand unconfirmed."); onSaved(); }
    } catch (e) { setMessage(e instanceof Error ? e.message : "Review unavailable."); }
    finally { setBusy(false); }
  }
  const invalidate = () => { setPreview(""); setReviewed(false); setMessage(""); };
  return <details className="port-manager">
    <summary>Review historical buyer research</summary>
    <p>These public references need a fresh source check. Saved records have unconfirmed demand and cannot open parcel searches.</p>
    <label>Historical reference<select value={index} disabled={busy} onChange={e => {
      const i = Number(e.target.value); setIndex(i); setSource(buyerResearchSeeds[i].source); reset();
    }}>{buyerResearchSeeds.map((s, i) => <option key={s.name + s.state} value={i}>{s.name} · {s.state}</option>)}</select></label>
    <p>{seed.kind} · {seed.historicalDate}</p><p>{seed.note}</p>
    <a href={seed.source} target="_blank" rel="noreferrer">Open historical source</a>
    {"secondarySource" in seed && seed.secondarySource && <> · <a href={seed.secondarySource} target="_blank" rel="noreferrer">Second source</a></>}
    {seed.doNotContact && <p>Historical contact restriction will be retained.</p>}
    <label>Current public source URL<input type="url" value={source} disabled={busy} onChange={e => { setSource(e.target.value); invalidate(); }}/></label>
    <label>Date checked<input type="date" value={checkedOn} disabled={busy} onChange={e => { setCheckedOn(e.target.value); invalidate(); }}/></label>
    <label>Review notes<textarea maxLength={500} value={notes} disabled={busy} onChange={e => { setNotes(e.target.value); invalidate(); }}/></label>
    <label><input type="checkbox" checked={reviewed} disabled={busy} onChange={e => { setReviewed(e.target.checked); setPreview(""); }}/>
      I checked the current source and will keep buying criteria unconfirmed.</label>
    <button disabled={busy || !reviewed} onClick={() => void submit("preview")}>Preview research record</button>
    {preview && <button disabled={busy} onClick={() => void submit("import")}>Save unconfirmed record</button>}
    <p role="status">{message}</p>
  </details>;
}
