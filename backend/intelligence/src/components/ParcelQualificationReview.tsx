import React, { useState } from "react";
import "./parcel-qualification.css";

type Buyer = { id: string; index: number; name: string; area: string };
type Fit = {
  buyer: string; index: number; name: string; status: "incompatible" | "unverified" | "confirmed";
  pair?: {seller:string;buyer:string;index:number} | null;
  reasons: string[]; needs: string[]; reject: string[];
};
type Review = {
  parcelId: string; transactionAuthorized: false; retrievedAt: string;
  status: string; geometryStatus: string; geometrySourceUrl: string | null; sourceIssue?: string | null;
  cadastralArea: { acres: number } | null;
  parcelScreen: { sourceUrl: string; retrievedAt: string; vintage: number; acres: number;
    address: string; town: string; zip: string; landUseCode: string; structureCount: number; landOnly: boolean; addressMatchesSaved: boolean | null } | null;
  site: { status: string } | null;
  hazards: { qualification: { status: string; missing: string[]; blockers: string[]; concerns: string[] } };
  valuation: { range: { lowCents: number; highCents: number } | null } | null;
  maximumAcquisitionOfferCents: number | null; assignmentMarginCents: number | null;
  reasons: string[]; buyerFit: Fit | null;
};
const money = (n: number | null | undefined) => typeof n === "number"
  ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n / 100)
  : "Not established";
const labels: Record<string, string> = {
  parcelIdentity: "Parcel identity", acreage: "Lot area", zoningCompatibility: "Zoning compatibility",
  minimumLot: "Minimum lot size", setbacks: "Setbacks", legalAccess: "Legal access",
  utilities: "Utilities", waterSewer: "Water and sewer", septic: "Septic suitability",
  flood: "Flood risk", wetlands: "Wetlands", terrain: "Terrain", environment: "Environmental review",
  easements: "Easements", taxes: "Taxes", ownership: "Ownership", sellerAuthority: "Seller authority",
  title: "Title", buyerDemand: "Buyer demand", assignmentPermission: "Assignment permission",
  jurisdictionReview: "Jurisdiction review",
};
const readable = (s: string) => labels[s] ?? s.replace(/([a-z])([A-Z])/g, "$1 $2");
const formatDate = (s: string) => Number.isFinite(Date.parse(s)) ? new Date(s).toLocaleString() : "Unknown";
const key = (b: {id: string; index: number}) => b.id + ":" + b.index;

export function ParcelQualificationReview({ id, assessmentId, onUnauthorized, onContinue, onOpenPair, onReviewListing }: {
  id: string; assessmentId?: string; onUnauthorized: () => void; onContinue?: (assessmentId: string) => void;
  onOpenPair?: (pair: {seller:string;buyer:string;index:number}) => void;
  onReviewListing?: () => void;
}) {
  const [review, setReview] = useState<Review | null>(null);
  const [buyers, setBuyers] = useState<Buyer[] | null>(null);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function loadBuyers() {
    try {
      const r = await fetch("/api/admin/pipeline", { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "qualificationBuyers" }), cache: "no-store" });
      if (r.status === 401) { onUnauthorized(); return; }
      if (!r.ok) throw Error();
      const data = await r.json();
      if (!Array.isArray(data.buyers)) throw Error();
      setBuyers(data.buyers);
    } catch { setMessage("Current buyer criteria could not be loaded. Try again."); }
  }
  async function run() {
    setBusy(true); setMessage("Checking official records and available evidence…");
    try {
      const buyer = buyers?.find(b => key(b) === selected);
      const r = await fetch("/api/admin/parcel-candidates/" + encodeURIComponent(id) + "/qualification", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buyer ? { buyer: buyer.id, index: buyer.index } : {}), cache: "no-store",
      });
      if (r.status === 401) { onUnauthorized(); return; }
      if (!r.ok) {
        setMessage(r.status === 429 ? "Review is busy. Try again shortly." :
          r.status === 409 ? "Buyer criteria changed. Reload the buyer list." : "Review unavailable. Try again.");
        return;
      }
      const result = await r.json() as Review;
      if (result.parcelId !== id || result.transactionAuthorized !== false) throw Error();
      setReview(result); setMessage("Review complete.");
      if (!buyers) await loadBuyers();
    } catch { setMessage("Review failed. Try again."); }
    finally { setBusy(false); }
  }
  const screen = review?.parcelScreen;
  const fit = review?.buyerFit;
  const currentFit = fit && selected === fit.buyer + ":" + fit.index ? fit : null;
  const held = !screen || !screen.landOnly || screen.addressMatchesSaved === false || currentFit?.status !== "confirmed" ||
    review?.status !== "professional_review";
  const next = !screen ? "Verify the parcel with the official source and rerun the review."
    : screen.addressMatchesSaved === false ? "Reconcile the saved address with the official parcel record."
    : !screen.landOnly ? "Verify the reported improvements and land classification with the county before vacant-land review."
    : !currentFit ? "Choose a current buyer and check the recorded criteria."
    : currentFit.status === "incompatible" ? "Review the mismatch or select another buyer."
    : currentFit.status === "confirmed" ? "Continue the deal review to verify sale readiness."
    : "Verify listing status, seller authority and remaining site and price conditions.";
  return <section className="qual-panel" aria-label="Property qualification">
    {!review && <button className="qual-primary" disabled={busy} onClick={() => void run()}>
      {busy ? "Reviewing…" : "Run qualification"}</button>}
    <p className="qual-message" role="status">{message}</p>
    {review && <>
      <div className="qual-result">
        <small>SALE READINESS</small>
        <h4>{held ? "Hold for review" : "Professional review"}</h4>
        <p>{screen?.addressMatchesSaved === false ? "The saved address differs from the official record."
          : screen && !screen.landOnly ? "The tax roll does not establish an unimproved vacant lot."
          : held ? "A sale and full buyer match require supporting evidence."
          : "The recorded buyer criteria and deal review support professional review."}</p>
      </div>
      <div className="qual-facts">
        <div><small>Official parcel</small><strong>{screen ? "Located on tax roll" : "Not verified"}</strong></div>
        <div><small>Lot area</small><strong>{screen ? screen.acres.toFixed(2) + " acres" : "Not verified"}</strong></div>
        <div><small>Improvements</small><strong>{screen ? screen.structureCount + " building(s) reported" : "Unknown"}</strong></div>
        <div><small>100% buyer match</small><strong>{currentFit?.status === "incompatible" ? "No · mismatch" : currentFit?.status === "confirmed" ? "Yes · reviewed criteria" : "Not established"}</strong></div>
      </div>
      <div className="qual-buyer">
        <label>Check against buyer criteria
          <select value={selected} disabled={busy || !buyers?.length} onChange={e => setSelected(e.target.value)}>
            <option value="">{buyers?.length ? "Select a current buyer" : "No current buyers loaded"}</option>
            {buyers?.map(b => <option key={key(b)} value={key(b)}>{b.name} · {b.area} · row {b.index + 1}</option>)}
          </select>
        </label>
        <div className="qual-actions">
          <button disabled={busy || !selected} onClick={() => void run()}>{busy ? "Checking…" : "Check buyer fit"}</button>
          {!buyers?.length && <button disabled={busy} onClick={() => void loadBuyers()}>Reload buyers</button>}
          <button disabled={busy} onClick={() => void run()}>Refresh review</button>
        </div>
        {currentFit && <>
          <p><strong>{currentFit.name}</strong> · {currentFit.status === "incompatible" ? "Incompatible" : currentFit.status === "confirmed" ? "Reviewed criteria matched" : "Further verification required"}</p>
          {currentFit.reject.length > 0 && <ul>{currentFit.reject.map(x => <li key={x}>{x}</li>)}</ul>}
        </>}
      </div>
      <div className="qual-next">
        <small>NEXT STEP</small><p>{next}</p>
        {currentFit?.pair && onOpenPair ? <button className="qual-primary" onClick={() => onOpenPair(currentFit.pair!)}>Open deal review</button> :
          onContinue && assessmentId && <button className="qual-primary" onClick={() => onContinue(assessmentId)}>Open in Acquisitions</button>}
        {onReviewListing && screen?.landOnly && screen.addressMatchesSaved !== false &&
          currentFit?.status !== "incompatible" && <button className="qual-primary" onClick={onReviewListing}>Review listing check</button>}
        {screen && <a href={screen.sourceUrl} target="_blank" rel="noreferrer">View official tax-roll record ↗</a>}
      </div>
      <details className="qual-detail"><summary>Evidence and remaining checks</summary>
        {!screen && review.sourceIssue && <p>Source check · {review.sourceIssue}</p>}
        {screen && <p>Roll {screen.vintage} · {screen.address || "Address not provided"} · {screen.town} {screen.zip}<br/>
          Land-use code {screen.landUseCode} · Retrieved {formatDate(screen.retrievedAt)}</p>}
        <p>Mapped area {review.cadastralArea ? review.cadastralArea.acres.toFixed(2) + " acres" : "unavailable"} · Not a survey.</p>
        <p>Feasibility · {review.site?.status ?? "Not established"}</p>
        <p>Comparable range · {review.valuation?.range ? money(review.valuation.range.lowCents) + " – " + money(review.valuation.range.highCents) : "Not established"}</p>
        <p>Acquisition ceiling · {money(review.maximumAcquisitionOfferCents)}</p>
        <p>Gross assignment spread · {money(review.assignmentMarginCents)}</p>
        {currentFit && <><h5>Criteria matched</h5><ul>{currentFit.reasons.map(x => <li key={x}>{x}</li>)}</ul>
          <h5>Buyer checks remaining</h5><ul>{currentFit.needs.map(x => <li key={x}>{x}</li>)}</ul></>}
        <h5>Property checks</h5>
        <ul>{[...new Set([...review.hazards.qualification.missing, ...review.hazards.qualification.blockers,
          ...review.hazards.qualification.concerns, ...review.reasons])].map(x => <li key={x}>{readable(x)}</li>)}</ul>
        <p>Zero mapped features does not establish environmental clearance.</p>
      </details>
    </>}
  </section>;
}
