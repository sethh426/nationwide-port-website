import React from "react";
import type {
  opportunity,
  ComparableReport,
  inquirySignal,
} from "../../server/opportunities";
type Evidence = ReturnType<typeof opportunity>;
const money = (c: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    c / 100,
  );
export function Opportunity({ item }: { item?: Evidence }) {
  if (!item) return null;
  return (
    <div className="acq-signal">
      <small>
        {item.interest} {item.asOf && " · " + item.asOf}
      </small>
      <div>{item.label}</div>
      {item.gapCents != null && (
        <p>
          Lower quartile minus price and costs <b>{money(item.gapCents)}</b>
        </p>
      )}
      {item.spreadCents != null && (
        <p>
          Recorded buyer offer minus price and costs{" "}
          <b>{money(item.spreadCents)}</b>
        </p>
      )}
    </div>
  );
}
export function SellerEvidence({
  inquiry,
  market,
  available,
  compare,
}: {
  inquiry?: ReturnType<typeof inquirySignal>;
  market?: ComparableReport;
  available: boolean;
  compare: () => void;
}) {
  return (
    <>
      {inquiry && (
        <p>
          Self-reported · {inquiry.date} · {inquiry.timing} · {inquiry.listed} ·
          Asking price {inquiry.ask || "unknown"}. Verify these answers with the
          owner.
        </p>
      )}
      {(available || market) && (
        <details>
          <summary>
            Closed sales ·{" "}
            {market?.range
              ? money(market.range.medianCents) + " median"
              : "comparison needed"}
          </summary>
          <p>
            Compare price plus costs to the lower quartile of similar closed
            sales. Positive headroom is a screening signal only. Confirm access,
            utilities and buildability separately.
          </p>
          {market && (
            <>
              <p>
                {market.sales.length} qualifying sales · {market.on} ·{" "}
                {market.source && (
                  <a
                    href={market.source}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View source
                  </a>
                )}
              </p>
              {market.origin && (
                <p>
                  Reviewed import · {market.rejected?.length ?? 0} rejected rows
                </p>
              )}
              {market.range ? (
                <p>
                  25th percentile {money(market.range.lowCents)} · Median{" "}
                  {money(market.range.medianCents)} · 75th percentile{" "}
                  {money(market.range.highCents)}
                </p>
              ) : (
                <strong>{market.issues.join(" · ")}</strong>
              )}
              <details>
                <summary>Inspect comparable parcels</summary>
                {market.sales.map((x) => (
                  <p key={x.transactionId}>
                    {x.parcelId} · {x.soldAt} · {x.distanceMiles.toFixed(2)} mi
                    · {money(x.priceCents)} · {x.transactionId}
                  </p>
                ))}
              </details>
            </>
          )}
          {available && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                compare();
              }}
            >
              <label>
                <input type="checkbox" required /> Allow sending the parcel ID,
                county and nearby search area to Florida’s ArcGIS service.
              </label>
              <button>Compare Florida sales</button>
            </form>
          )}
        </details>
      )}
    </>
  );
}
