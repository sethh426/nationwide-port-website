import React, { useState } from "react";

type Draft = { draftId: string; subject: string; body: string; evidence: string;
  recipient: string; status: string; createdAt: string };
type Record = { id?: unknown; management?: { emailDraft?: Draft }; [key: string]: unknown };

export function EmailReviewDraft({ record, onUnauthorized, onSaved }: {
  record: Record; onUnauthorized: () => void; onSaved: () => void;
}) {
  const draft = record.management?.emailDraft;
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [evidence, setEvidence] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(cancel = false) {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/email-review" + (cancel ? "/cancel" : ""), {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cancel ? { id: record.id, draftId: draft?.draftId } :
          { id: record.id, subject, body, evidence }),
      });
      if (response.status === 401) { onUnauthorized(); return; }
      if (!response.ok) throw Error();
      setMessage(cancel ? "Draft cancelled." : "Draft saved for review. Nothing was sent.");
      if (!cancel) { setSubject(""); setBody(""); setEvidence(""); }
      onSaved();
    } catch { setMessage("Could not update the draft. Check contact evidence and restrictions."); }
    finally { setBusy(false); }
  }
  return <details className="port-manager">
    <summary>Email review draft</summary>
    <p>Private review only. This tool cannot send email.</p>
    {draft?.status === "pending_review" ? <article className="port-event">
      <strong>{draft.subject}</strong><p>{draft.recipient} · Pending review</p>
      <p style={{ whiteSpace: "pre-wrap" }}>{draft.body}</p><small>Evidence: {draft.evidence}</small>
      <button disabled={busy} onClick={() => void submit(true)}>Cancel draft</button>
    </article> : <form onSubmit={e => { e.preventDefault(); void submit(); }}>
      <label>Subject<input required maxLength={200} value={subject} onChange={e => setSubject(e.target.value)} /></label>
      <label>Message<textarea required maxLength={5000} value={body} onChange={e => setBody(e.target.value)} /></label>
      <label>Contact source and relevance<textarea required maxLength={1000} value={evidence} onChange={e => setEvidence(e.target.value)} /></label>
      <button disabled={busy}>Queue for review</button>
    </form>}
    <p role="status">{message}</p>
  </details>;
}
