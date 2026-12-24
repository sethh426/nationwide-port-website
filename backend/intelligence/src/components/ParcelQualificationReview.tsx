import React, { useState } from "react";
type Review = {
  parcelId: string;
  geometryStatus: string;
  geometryVintage: string | null;
  cadastralArea: { acres: number; squareFeet: number } | null;
  retrievedAt: string;
  site: { status: string; findings: Record<string, string> } | null;
  hazards: {
    qualification: {
      status: string;
      missing: string[];
      blockers: string[];
      concerns: string[];
    };
    observations: {
      source: string;
      classification?: string;
      scope: string;
      status: string;
      count: number | null;
    }[];
  };
  marketAudit?: {
    sourceUrl: string;
    neighborhood: string;
    rows: number;
  } | null;
  valuation: {
    monthCheck?: {
      month: string;
      trainingCount: number;
      testCount: number;
      priorMedianCents: number;
      insidePriorQuartiles: number;
      medianAbsoluteErrorBps: number;
    } | null;
    comps?: {
      parcelId: string;
      transactionId: string;
      soldAt: string;
      priceCents: number;
      distanceMiles: number;
      acres: number;
    }[];
    range: { medianCents: number; lowCents: number; highCents: number } | null;
  } | null;
  maximumAcquisitionOfferCents: number | null;
  assignmentMarginCents: number | null;
  reasons: string[];
  transactionAuthorized: false;
};
const money = (n: number | null | undefined) =>
  typeof n === "number"
    ? new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n / 100)
    : "Unavailable";
export function ParcelQualificationReview({
  id,
  onUnauthorized,
}: {
  id: string;
  onUnauthorized: () => void;
}) {
  const [review, setReview] = useState<Review | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function run() {
    setBusy(true);
    setReview(null);
    setMessage("Reviewing saved parcel…");
    try {
      const r = await fetch(
        "/api/admin/parcel-candidates/" +
          encodeURIComponent(id) +
          "/qualification",
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: "{}",
          cache: "no-store",
        },
      );
      if (r.status === 401) {
        onUnauthorized();
        return;
      }
      if (!r.ok) {
        if (r.status === 503) {
          const error = await r.json().catch(() => null);
          if (error?.error === "Qualification awaiting activation") {
            setMessage("Parcel qualification is awaiting activation.");
            return;
          }
        }
        setMessage("Review unavailable (HTTP " + r.status + ").");
        return;
      }
      const result = (await r.json()) as Review;
      if (result.parcelId !== id || result.transactionAuthorized !== false)
        throw Error("Invalid result");
      setReview(result);
      setMessage(
        "Research review completed; not an authorization to transact.",
      );
    } catch {
      setMessage("Review failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <button disabled={busy} onClick={() => void run()}>
        {busy ? "Reviewing…" : "Run qualification"}
      </button>
      <p role="status">{message}</p>
      {review && (
        <div>
          <h4>Property qualification</h4>
          <p>Status: {review.hazards.qualification.status}</p>
          <p>
            Geometry: {review.geometryStatus} {review.geometryVintage ?? ""};
            calculated acres:{" "}
            {review.cadastralArea?.acres.toFixed(4) ?? "Unknown"} (not a survey)
          </p>
          <p>Feasibility: {review.site?.status ?? "Unknown"}</p>
          <p>
            Historical neighborhood sales (middle 50%):{" "}
            {review.valuation?.range
              ? money(review.valuation.range.lowCents) +
                " – " +
                money(review.valuation.range.highCents)
              : "Unavailable"}
          </p>
          {review.marketAudit && (
            <p>
              Latest comparable sale month{" "}
              {review.valuation?.comps?.[0]?.soldAt ?? "unknown"}. Parcel value
              remains unresolved. Check current sales, access, utilities, zoning
              and environmental constraints.
            </p>
          )}
          {review.marketAudit && (
            <details>
              <summary>
                {review.valuation?.comps?.length ?? 0} comparable sales ·
                neighborhood {review.marketAudit.neighborhood}
              </summary>
              <p>
                {review.valuation?.monthCheck && (
                  <>
                    In {review.valuation.monthCheck.month},{" "}
                    {review.valuation.monthCheck.insidePriorQuartiles} of{" "}
                    {review.valuation.monthCheck.testCount} sales fell within
                    the middle half of the previous{" "}
                    {review.valuation.monthCheck.trainingCount} sales. The
                    earlier median of{" "}
                    {money(review.valuation.monthCheck.priorMedianCents)} had a
                    median absolute percentage error of{" "}
                    {(
                      review.valuation.monthCheck.medianAbsoluteErrorBps / 100
                    ).toFixed(1)}
                    %.
                    <br />
                  </>
                )}
                Median {money(review.valuation?.range?.medianCents)}. The range
                covers the middle half of similar lot prices. Site differences
                and market changes remain unadjusted.
              </p>
              <p>
                <a
                  href={review.marketAudit.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Florida assessment roll · {review.marketAudit.rows} records
                  screened
                </a>
              </p>
              {review.valuation?.comps?.map((c) => (
                <p key={c.transactionId}>
                  {c.parcelId} · {c.soldAt} · {money(c.priceCents)} ·{" "}
                  {c.acres.toFixed(3)} acres · {c.distanceMiles.toFixed(2)} mi ·{" "}
                  {c.transactionId}
                </p>
              ))}
            </details>
          )}
          <p>
            Acquisition ceiling: {money(review.maximumAcquisitionOfferCents)}
          </p>
          <p>
            Potential gross assignment spread:{" "}
            {money(review.assignmentMarginCents)}
          </p>
          <p>Buyer compatibility: Not established in this review</p>
          <h5>Environmental screening</h5>
          {review.hazards.observations.map((o, i) => (
            <p key={i}>
              {o.classification ?? o.source}: {o.status} ({o.scope}; features:{" "}
              {o.count ?? "Unknown"})
            </p>
          ))}
          <p>Zero mapped features is not clearance.</p>
          <h5>Missing evidence and blockers</h5>
          <p>
            {[
              ...new Set([
                ...review.hazards.qualification.missing,
                ...review.hazards.qualification.blockers,
                ...review.hazards.qualification.concerns,
                ...review.reasons,
              ]),
            ].join(", ") || "Professional review required"}
          </p>
          <p>Retrieved: {review.retrievedAt}</p>
        </div>
      )}
    </section>
  );
}
