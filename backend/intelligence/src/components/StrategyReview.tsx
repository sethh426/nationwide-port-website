import React, { useState } from "react";
import type { strategy } from "../../server/strategy";
import type { scorecard } from "../../server/scorecard";
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const cash = (v: number | null) => (v == null ? "—" : currency.format(v / 100));
const percent = (v: number | null) =>
  v == null ? "—" : (v * 100).toFixed(1) + "%";
export function ListingCheck({
  status,
  cross,
  required = true,
}: {
  status?: string;
  cross?: string;
  required?: boolean;
}) {
  return (
    <>
      <label>
        Current listing review
        <select required={required} name="listingStatus" defaultValue={status || ""}>
          <option value="">Select a result</option>
          <option value="clear">
            No public marketing or active agreement found
          </option>
          <option value="listed">Listed or coming soon</option>
          <option value="pending">Pending or under contract</option>
          <option value="hold">Hold or withdrawn</option>
          <option value="expired">Expired or cancelled only</option>
          <option value="unknown">Unknown or conflicting</option>
        </select>
      </label>
      <label>
        Second independent listing source
        <input
          name="listingCrossSource"
          maxLength={1000}
          defaultValue={cross ?? ""}
        />
      </label>
    </>
  );
}
export function Screening({
  gate,
  reviewed,
}: {
  gate: ReturnType<typeof strategy>;
  reviewed: boolean;
}) {
  return (
    <section className="acq-signal">
      <small>
        {gate.pass
          ? reviewed
            ? "Diligence recorded"
            : "Diligence review required"
          : "Hold · step " + gate.stage + " of 10"}
      </small>
      <h3>{gate.reason}</h3>
      {gate.exit != null && (
        <>
          <div className="acq-fields">
            {[
              ["Conservative exit", gate.exit],
              ["Maximum seller price", gate.maxSeller],
              ["Net after 10% downside", gate.downsideNet],
            ].map(([label, value]) => (
              <div key={label}>
                <small>{label}</small>
                <strong>{cash(value as number | null)}</strong>
              </div>
            ))}
          </div>
          <p>
            Uses the lower of comparable-sale Q1 and the buyer ceiling. Costs,
            the reserve and your minimum profit reduce the maximum seller price.
            A written offer can lower it again.
          </p>
        </>
      )}
    </section>
  );
}
export function PriceImport({ save }: { save: (v: any) => void }) {
  const [error, set] = useState("");
  return (
    <details>
      <summary>Import individually reviewed sales</summary>
      <p>
        Use a JSON file under 28 KB with marketId, useClass and a sales array.
        Each sale needs the same market and use, parcelId, transactionId,
        soldAt, retrievedAt, sourceUrl, priceCents, acres, distanceMiles,
        saleType, armsLength, vacant and singleParcel. Use ISO dates, an HTTPS
        source and actual booleans.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          set("");
          const file = new FormData(e.currentTarget).get("file");
          try {
            if (!(file instanceof File) || !file.size || file.size > 28000)
              throw Error();
            const dataset = JSON.parse(await file.text());
            if (!Array.isArray(dataset.sales)) throw Error();
            save({ ...dataset, checked: true });
          } catch {
            set("Check file size, JSON format and sales array.");
          }
        }}
      >
        <input
          required
          name="file"
          type="file"
          accept=".json,application/json"
          aria-label="Comparable sale evidence"
        />
        <label>
          <input type="checkbox" required /> I verified this parcel, market,
          use, comparable distances, source deeds and sale classifications.
        </label>
        <button>Check comparable sales</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
export function Decision({
  status,
  save,
}: {
  status?: string;
  save: (v: any) => void;
}) {
  return (
    <details>
      <summary>Buyer response · {status || "No presentation recorded"}</summary>
      <p>
        Record only documented activity. Verify authority before sharing a
        parcel. This form sends nothing.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save({
            ...Object.fromEntries(new FormData(e.currentTarget)),
            authorized: true,
          });
        }}
      >
        <label>
          Event
          <select name="outcome" required>
            <option value="presented">Presented for consideration</option>
            {status === "presented" && (
              <>
                <option value="accepted">Written offer received</option>
                <option value="declined">Buyer declined</option>
              </>
            )}
          </select>
        </label>
        <label>
          Event date
          <input name="on" type="date" required />
        </label>
        <label>
          Buyer correspondence reference
          <input name="evidence" required maxLength={1000} />
        </label>
        <label>
          <input type="checkbox" required /> I checked authority to share and
          the buyer’s exact response.
        </label>
        <button>Record buyer event</button>
      </form>
    </details>
  );
}
export function Scorecard({ data: m }: { data: ReturnType<typeof scorecard> }) {
  const stats = [
    ["Seller response within 14 days", m.response],
    ["Website inquiry responses", m.inbound],
    ["Parcel research responses", m.research],
    ["Willing among explicit decisions", m.willingness],
    ["Requests confirmed by owner within 30 days", m.confirmedRequests],
    ["Wrong party among reviewed contacts", m.identity.wrong],
    ["Wrong party among reviewed High matches", m.identity.high],
    ["Wrong party among reviewed Moderate matches", m.identity.moderate],
    ["Buyer acceptance per presentation pair", m.acceptance],
    ["Signed rights per approved parcel", m.contract],
    ["Closings per signed parcel", m.close],
  ] as const;
  return (
    <details className="port-manager strategy-card">
      <summary>
        Strategy results · {m.qualified} qualified parcels · {m.closed}{" "}
        reconciled closings
      </summary>
      <p>
        Recorded history, including lost and archived cases. A dash means there
        is no denominator. Percentages are observed outcomes. Intervals describe
        sampling uncertainty only.
      </p>
      {stats.map(([name, r]) => (
        <div key={name} className="strategy-row">
          <div>
            {name}
            <small>
              {r.numerator} / {r.denominator}
              {r.low != null &&
                " · 95% interval " + percent(r.low) + " – " + percent(r.high)}
            </small>
          </div>
          <b>{percent(r.p)}</b>
        </div>
      ))}
      <p>
        {m.pending} seller contacts are still within 14 days. {m.buyerPending}{" "}
        buyer presentations await a decision. Seller rates count one first
        outbound attempt per inquiry. Buyer results use the latest status of
        each parcel and buyer pair.
      </p>
      <div className="strategy-row">
        Median negotiated discount · {m.negotiations} signed parcels
        <b>{percent(m.discount)}</b>
      </div>
      <div className="strategy-row">
        Lookup spend per directly confirmed seller record ·{" "}
        {m.identity.confirmedPaid} confirmed
        <b>
          {m.identity.costMicros == null
            ? "—"
            : "$" + (m.identity.costMicros / 1e6).toFixed(4)}
        </b>
      </div>
      <p>
        Includes all known lookup charges and counts each researched seller
        record once. Contact error rates use only documented outcomes.
        Unreviewed matches remain unknown.
      </p>
      <div className="strategy-row">
        Documented sourcing cost per qualified parcel
        <b>{cash(m.costPerQualified)}</b>
      </div>
      <div className="strategy-row">
        Net assignment profit after transaction costs<b>{cash(m.realized)}</b>
      </div>
      <p>
        {m.starts} lookup reservations · {cash(m.chargesMicros / 10000)} known
        run charges · {m.unknownRuns} unknown · {cash(m.otherSourcingCents)}{" "}
        other sourcing costs logged. Unreconciled runs hide unit cost. Record
        all sourcing costs separately from deal costs. Missing expenses and
        unrecorded responses can distort these figures.
      </p>
    </details>
  );
}
