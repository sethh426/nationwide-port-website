import { Scorecard } from "./StrategyReview";
import React, { useEffect, useState } from "react";
const money = (n: number) =>
  (n / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
export function RevenueDashboard({
  onUnauthorized,
}: {
  onUnauthorized: () => void;
}) {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    setError("");
    fetch("/api/admin/revenue-summary", {
      credentials: "same-origin",
      cache: "no-store",
      signal: c.signal,
    })
      .then(async (r) => {
        if (r.status === 401) {
          onUnauthorized();
          return;
        }
        if (!r.ok) throw Error();
        const d = await r.json();
        if (!c.signal.aborted) setData(d);
      })
      .catch(() => {
        if (!c.signal.aborted) {
          setData(null);
          setError("Revenue records unavailable.");
        }
      });
    return () => c.abort();
  }, [refresh, onUnauthorized]);
  const today = new Date(),
    localDate = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");
  return (
    <section>
      <button onClick={() => setRefresh((n) => n + 1)}>Refresh</button>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p>Loading revenue records...</p>
      ) : (
        <>
          <div className="port-stats">
            <div>
              <small>Recorded payments received</small>
              <strong>{money(data.receivedCents)}</strong>
            </div>
            <div>
              <small>Closed transactions</small>
              <strong>{data.closedCount}</strong>
            </div>
            <div>
              <small>Open worksheets</small>
              <strong>{data.openCount}</strong>
            </div>
          </div>
          <p>
            Operator-reconciled payments. {data.unverified} historical or
            conflicting receipts held for review.
          </p>
          {data.metrics && <Scorecard data={data.metrics} />}
          <h3>Potential proceeds</h3>
          <strong>{money(data.potentialNetCents)}</strong>
          <p>
            {data.unknownNetCount} open worksheets have incomplete amounts. Only
            the largest recorded estimate per identified, unsettled parcel
            contributes. This is a scenario total.
          </p>
          <h3>Action queue</h3>
          {data.deadlines.length === 0 ? (
            <p>No recorded deadlines.</p>
          ) : (
            data.deadlines.map((d: any, i: number) => (
              <article className="port-card" key={d.id + ":" + i}>
                <strong>
                  {d.kind} ·{" "}
                  {d.date < localDate
                    ? "Overdue"
                    : d.date === localDate
                      ? "Today"
                      : "Upcoming"}
                </strong>
                <p>
                  {d.property} · {d.date}
                </p>
              </article>
            ))
          )}
          <h3>Recorded closing receipts</h3>
          {data.receipts.length === 0 ? (
            <p>No recorded closing payments.</p>
          ) : (
            data.receipts.map((r: any) => (
              <article className="port-card" key={r.sellerId + ":" + r.buyerId}>
                <strong>{money(r.receivedCents)}</strong>
                <p>
                  {r.property} · {r.closingDate}
                </p>
                <small>{r.titleCompany}</small>
              </article>
            ))
          )}
        </>
      )}
    </section>
  );
}
