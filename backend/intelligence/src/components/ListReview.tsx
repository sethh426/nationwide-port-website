import React, { useState, useEffect } from "react";
import type { reviewList } from "../../server/list-review";
export function ListReview({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [result, setResult] = useState<ReturnType<typeof reviewList>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    if (!generation) return;
    const controller = new AbortController();
    const clear = () => {
      controller.abort();
      setResult(undefined);
      setBusy(false);
    };
    const hide = () => {
      if (document.hidden) clear();
    };
    document.addEventListener("visibilitychange", hide);
    const timer = setTimeout(clear, 300000);
    fetch("/api/admin/list-review", {
      method: "POST",
      body: "{}",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then(async (r) => {
        if (r.status === 401) {
          onUnauthorized();
          return;
        }
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!controller.signal.aborted) setResult(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [generation, onUnauthorized]);
  return (
    <section className="port-console">
      <h2>Seller list review</h2>
      <p>
        Review the latest 50 qualified or matched seller records after
        exclusions. No external searches or calls. Every entry needs screening
        before contact.
      </p>
      <div className="port-quick-actions">
        <button
          disabled={busy}
          onClick={() => {
            setResult(undefined);
            setError(false);
            setBusy(true);
            setGeneration((n) => n + 1);
          }}
        >
          {busy ? "Checking records…" : "Run list review"}
        </button>
        {result && (
          <button onClick={() => setResult(undefined)}>Clear screen</button>
        )}
      </div>
      {error && <p role="alert">Review unavailable. No partial list shown.</p>}
      {result && (
        <>
          <p role="status">
            Showing {result.items.length} of {result.eligible} for review ·{" "}
            {result.held} held · {result.duplicates} repeated numbers
          </p>
          <ol>
            {result.items.map((item, index) => (
              <li key={index}>
                <strong>{item.name}</strong> · {item.property}
                <p>
                  {item.ending ? "••• ••• " + item.ending + " · " : ""}
                  {item.stage}
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
