import { ListingCheck } from "./StrategyReview";
import React, { useEffect, useRef, useState } from "react";
import type { parcelQueue } from "../../server/prospects";
import { ParcelQualificationReview } from "./ParcelQualificationReview";
import { readSearchProgress, saveSearchProgress, type BuyerScope } from "../lib/buyer-scope";
import "./parcel-workbench.css";

type Market = {
  state?: string;
  revision: string;
  buyer: string;
  index: number;
  name: string;
  town: string;
  zip: string;
  county: string;
  min: number | null;
  max: number | null;
  section: string;
  exclude: string;
  budget?: number | null;
  strictBudget?: boolean;
  notes?: string;
};
type Queue = ReturnType<typeof parcelQueue> & {
  markets: Market[];
  enabled: boolean;
  warning?: string;
};
type Row = Queue["rows"][number];
type Check = Row["checks"][number];
type Cursor = { start: number; end: number };
type Tally = {
  scanned: number;
  added: number;
  existing: number;
  skipped: { reason: string; count: number }[];
};
type Batch = Tally & { next: Cursor | null };
const empty: Tally = { scanned: 0, added: 0, existing: 0, skipped: [] };
function accumulate(prev: Tally, r: Batch): Tally {
  const groups = new Map(prev.skipped.map((x) => [x.reason, x.count]));
  for (const x of r.skipped)
    groups.set(x.reason, (groups.get(x.reason) ?? 0) + x.count);
  return {
    scanned: prev.scanned + r.scanned,
    added: prev.added + r.added,
    existing: prev.existing + r.existing,
    skipped: [...groups]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count),
  };
}
const number = (n: number) => n.toLocaleString("en-US");
type Props = {
  scope: BuyerScope;
  onMarketChange?: (market: NonNullable<BuyerScope["market"]>) => void;
  call: (action: string, values: object, signal?: AbortSignal) => Promise<any>;
  onUnauthorized: () => void;
  onCreated: (row: Row, check: Check) => Promise<void>;
  initialQuery?: string;
  refreshKey?: number;
};

export function ParcelWorkbench({
  scope,
  onMarketChange,
  call,
  onUnauthorized,
  onCreated,
  initialQuery = "",
  refreshKey = 0,
}: Props) {
  const [queue, setQueue] = useState<Queue>(),
    [filter, setFilter] = useState(initialQuery ? "All" : "Check listing"),
    [page, setPage] = useState(0);
  const [consent, allow] = useState("");
  const [inCounty, setInCounty] = useState("");
  const [market, setMarket] = useState(-1),
    [report, setReport] = useState(empty),
    [cursor, setCursor] = useState<Cursor | null>(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [query, setQuery] = useState(initialQuery);
  const [resumed, setResumed] = useState(false);
  const [selectedChecks, setSelectedChecks] = useState<Record<string, number>>({});
  const controller = useRef<AbortController | null>(null);
  const paused = useRef(false);
  const target = queue?.markets[market];
  const preferredBuyer = scope.market?.buyer, preferredIndex = scope.market?.index,
    preferredRevision = scope.market?.revision;
  const marketSignature = JSON.stringify(queue?.markets.map(m => [m.buyer, m.index, m.revision]));
  useEffect(() => {
    if (!queue) return;
    const index = preferredBuyer
      ? queue.markets.findIndex(m => m.buyer === preferredBuyer && m.index === preferredIndex && m.revision === preferredRevision)
      : queue.markets.length === 1 ? 0 : -1;
    setMarket(index);
    allow(""); setInCounty(""); setCursor(undefined); setReport(empty);
  }, [marketSignature, preferredBuyer, preferredIndex, preferredRevision]);
  useEffect(() => {
    if (!target) return;
    const saved = readSearchProgress(target);
    if (saved) {
      setCursor(saved.cursor); setInCounty(saved.county); setResumed(true);
    } else setResumed(false);
  }, [target?.buyer, target?.index, target?.revision]);
  const countyValid = /^18\d{3}$/.test(inCounty) && Number(inCounty.slice(2)) >= 1 &&
    Number(inCounty.slice(2)) <= 183 && Number(inCounty.slice(2)) % 2 === 1;

  async function run(task: (signal: AbortSignal) => Promise<void>) {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setMessage("");
    try {
      await task(current.signal);
    } catch (e) {
      if (!current.signal.aborted)
        setMessage(
          e instanceof Error ? e.message : "Parcel review unavailable",
        );
    } finally {
      if (controller.current === current) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  async function load(
    signal: AbortSignal,
    group = filter,
    p = page,
    text = query,
  ) {
    const data: Queue = await call(
      "parcels",
      { all: scope.all, ids: scope.ids, filter: group, page: p, query: text },
      signal,
    );
    if (signal.aborted) return;
    setQueue(data);
    setQuery(text);
    setFilter(group);
    setPage(p);
  }
  useEffect(() => {
    void run((signal) => load(signal));
    return () => {
      controller.current?.abort();
      controller.current = null;
    };
  }, [refreshKey]);

  function changeListing(row: Row) {
    if (!row.checks[0]) return;
    const { buyer, index, revision } = row.checks[0];
    void run(async (signal) => {
      await call(
        row.listedAt ? "recheck" : "listed",
        { id: row.id, buyer, index, revision },
        signal,
      );
      await load(
        signal,
        filter,
        page > 0 && queue?.rows.length === 1 ? page - 1 : page,
      );
      setMessage(
        row.listedAt
          ? "Returned to review. Listing status is unknown."
          : "Marked listed. Owner research is on hold.",
      );
    });
  }
  function search() {
    if (!target || consent !== target.revision) return;
    void run(async (signal) => {
      const args = {
        buyer: target.buyer,
        index: target.index,
        revision: target.revision,
        searchConsent: true,
        ...(target.state === "IN" ? { county: inCounty } : {}),
      };
      paused.current = false;
      let next: Cursor | null = cursor ?? (await call("bounds", args, signal));
      if (!cursor) setReport(empty);
      setCursor(next);
      saveSearchProgress(target, next, inCounty);
      // No unattended jobs. Each click processes at most ten sequential pages.
      try {
        for (
          let i = 0;
          next && i < (target.state === "IN" ? 3 : 10) && !paused.current && !signal.aborted;
          i++
        ) {
          const result: Batch = await call(
            "discover",
            { ...args, cursor: next },
            signal,
          );
          if (signal.aborted) return;
          setReport((previous) => accumulate(previous, result));
          next = result.next;
          setCursor(next);
          saveSearchProgress(target, next, inCounty);
        }
      } finally {
        if (!signal.aborted) await load(signal, "Check listing", 0, "");
      }
    });
  }
  if (!queue)
    return (
      <div role="status">
        {message || "Reading saved parcels…"}
        {message && (
          <button onClick={() => void run((signal) => load(signal))}>
            Retry
          </button>
        )}
      </div>
    );
  const rejected = report.scanned - report.added - report.existing;
  return (
    <section className="parcel-desk" aria-label="Parcel research">
      {queue.warning && <p role="alert">{queue.warning}</p>}
      <div className="parcel-source">
        <div className="parcel-caption">PUBLIC PARCEL RECORDS</div>
        <h3>Find land for a buyer</h3>
        {!queue.enabled ? (
          <p>
            Parcel discovery is disabled on this server. Saved parcels are
            still available.
          </p>
        ) : !queue.markets.length ? (
          <p>
            Add current buyer criteria with a five-digit ZIP and ceiling for an enabled state.
            Florida also requires a Department of Revenue county code.
          </p>
        ) : (
          <>
            <label>
              Search area
              <select
                disabled={busy}
                value={market}
                onChange={(e) => {
                  allow("");
                  setInCounty("");
                  setMarket(Number(e.target.value));
                  const selected = queue.markets[Number(e.target.value)];
                  if (selected) onMarketChange?.({ buyer: selected.buyer, index: selected.index, revision: selected.revision });
                  setReport(empty);
                  setCursor(undefined);
                  setMessage("");
                }}
              >
                <option value={-1} disabled>Select a confirmed buyer area</option>
                {queue.markets.map((m, i) => (
                  <option key={m.buyer + "-" + m.index} value={i}>
                    {m.name} · {m.town} {m.state ?? "FL"} {m.zip} {m.state === "IN" ? "" : "· DOR " + m.county} · row{" "}
                    {m.index + 1}
                  </option>
                ))}
              </select>
            </label>
            {!target ? <p>{preferredBuyer ? "The previously selected area changed or is unavailable. Select a current area." :
              "Select a buyer area to load its search requirements."}</p> : <>
            <div className="parcel-chips">
              <span>
                {target.zip} · {target.state === "IN" ? "Indiana" : "DOR " + target.county}
              </span>
              <span>
                {target.min ?? "Any"} – {target.max ?? "no max"} ac
              </span>
              {target.section && (
                <span>Sections {target.section.split("|").join(", ")}</span>
              )}
              {target.exclude && (
                <span>Exclude {target.exclude.split("|").join(", ")}</span>
              )}
            </div>
            <p>
              Save parcels that fit the location and acreage rules. Each search
              checks up to {target.state === "IN" ? "3 Indiana records" : "10 batches"}. Owner and listing checks are separate.
            </p>
            <p>Buyer ceiling {target.budget == null ? "unknown" : (target.strictBudget ? "below " : "up to ") + "$" + number(target.budget)}.
              {target.notes && <> Additional requirements need review · {target.notes}</>}</p>
            {resumed && cursor && <p role="status">Saved search position restored. Totals below cover this session.</p>}
            {target.state === "IN" && <p>Indiana search uses the 2025 cadastral archive. Acreage is a mapped estimate and requires verification.</p>}
            {target.state === "IN" && <label>Indiana county FIPS
              <input aria-label="Indiana county FIPS" value={inCounty} inputMode="numeric" maxLength={5} placeholder="18003" disabled={busy}
                onChange={e => { setInCounty(e.target.value.replace(/\D/g, "")); allow(""); setCursor(undefined); setReport(empty); }}/>
              <small>Enter the verified five-digit county code for this ZIP.</small>
            </label>}
            <label>
              <input
                type="checkbox"
                disabled={busy || target.state === "IN" && !countyValid}
                checked={consent === target.revision}
                onChange={(e) => allow(e.target.checked ? target.revision : "")}
              />{" "}
              Allow sending this county and ZIP to {target.state === "IN" ? "Indiana’s" : "Florida’s"} ArcGIS parcel service{target.state === "IN" ? ", including parcel IDs for mapped acreage" : ""}.
            </label>
            <div className="parcel-toolbar">
              <button
                className="parcel-start"
                disabled={busy || consent !== target.revision || target.state === "IN" && !countyValid}
                onClick={search}
              >
                {cursor === null
                  ? "Scan again"
                  : cursor
                    ? "Continue search"
                    : target.state === "IN" ? "Search Indiana records" : "Search Florida records"}
              </button>
              {busy && cursor && (
                <button
                  onClick={() => {
                    paused.current = true;
                    setMessage("Stopping after this batch.");
                  }}
                >
                  Pause
                </button>
              )}
              <span role="status">
                {busy
                  ? "Checking records…"
                  : cursor === null
                    ? "Search complete"
                    : cursor
                      ? "More records available"
                      : ""}
              </span>
            </div>
            {(report.scanned > 0 || cursor !== undefined) && (
              <>
                <div className="parcel-stats">
                  {[
                    ["Screened", report.scanned],
                    ["New parcels", report.added],
                    ["Existing", report.existing],
                    ["Skipped", rejected],
                  ].map(([title, n]) => (
                    <div key={title}>
                      <b>{number(Number(n))}</b>
                      {title}
                    </div>
                  ))}
                </div>
                {report.skipped.length > 0 && (
                  <details>
                    <summary>Why parcels were skipped</summary>
                    <p>First reason per record across completed batches</p>
                    {report.skipped.map((x) => (
                      <div className="parcel-reason" key={x.reason}>
                        <span>{x.reason}</span>
                        <b>{number(x.count)}</b>
                      </div>
                    ))}
                  </details>
                )}
              </>
            )}
            </>}
          </>
        )}
      </div>
      {message && (
        <p className="parcel-feedback" role="status">
          {message}
        </p>
      )}
      <div className="parcel-caption">SAVED PARCELS · SELECTED BUYERS</div>
      <h3>Review before owner research</h3>
      <p>
        Parcels with more distinct buyer matches appear first. Verify listing
        status before owner research.
      </p>
      <form
        key={query}
        className="parcel-filter"
        onSubmit={(e) => {
          e.preventDefault();
          const value = String(
            new FormData(e.currentTarget).get("q") ?? "",
          ).trim();
          void run((signal) => load(signal, filter, 0, value));
        }}
      >
        <label>
          Search saved parcels
          <input
            name="q"
            placeholder="Parcel ID, ZIP, street, town or unit"
            autoComplete="off"
            defaultValue={query}
            maxLength={150}
          />
        </label>
        <button disabled={busy}>Filter</button>
        {query && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run((signal) => load(signal, filter, 0, ""))}
          >
            Clear
          </button>
        )}
      </form>
      <div className="parcel-groups">
        <button disabled={busy} aria-pressed={filter === "All"}
          onClick={() => void run(signal => load(signal, "All", 0))}>All records</button>
        {Object.entries(queue.counts).map(([key, n]) => (
          <button
            key={key}
            disabled={busy}
            aria-pressed={filter === key}
            onClick={() => void run((signal) => load(signal, key, 0))}
          >
            {key}
            <b>{number(n)}</b>
          </button>
        ))}
      </div>
      {!queue.rows.length && <p>No saved parcels in this group.</p>}
      {queue.rows.map((row) => (
        <article key={row.id}>
          <div className="parcel-top">
            <div>
              <div className="parcel-caption">
                {[row.town, row.state, row.zip].filter(Boolean).join(" · ")}
              </div>
              <h4>{row.address || row.apn}</h4>
              {row.address && <small>{row.apn}</small>}
            </div>
            <div className="parcel-size">
              {row.acres
                ? Number(row.acres.toFixed(4)) + " ac"
                : "Size unknown"}
              <small>{row.section}</small>
            </div>
          </div>
          <p>
            {row.fits
              ? row.fits +
                " buyer" +
                (row.fits === 1 ? "" : "s") +
                (row.fits === 1 ? " fits" : " fit") +
                " the recorded parcel criteria"
              : row.status}
          </p>
          <details>
            <summary>Buyer rules and evidence</summary>
            {!row.checks.length && <p>No buyer criteria in this market. Add or confirm a buyer first.</p>}
            {row.checks.map((x) => (
              <div className="parcel-check" key={x.buyer + "-" + x.index}>
                <b>
                  {x.name} · row {x.index + 1}
                </b>
                <p>{x.reasons.join(" · ")}</p>
                {x.budget && (
                  <p>
                    Buyer ceiling {x.strict ? "below" : "up to"} $
                    {number(x.budget)} · no offer recorded
                  </p>
                )}
                {x.notes && (
                  <strong>Additional buyer conditions require review</strong>
                )}
                <strong>{[...x.reject, ...x.needs].join(" · ")}</strong>
              </div>
            ))}
            {row.other > 0 && (
              <p>
                {row.other} more criteria. Select a single buyer to narrow the
                list.
              </p>
            )}
            <ParcelQualificationReview
              id={row.id}
              onUnauthorized={onUnauthorized}
              onReviewListing={row.fits > 0 ? () => {
                const target = document.getElementById("parcel-listing-" + row.id) as HTMLDetailsElement | null;
                if (target) { target.open = true; target.scrollIntoView({ block: "start", behavior: "smooth" }); }
              } : undefined}
            />
          </details>
          {row.state === "IN" && (!row.acres || !row.zip) && row.checks[0] && (
            <button type="button" disabled={busy} onClick={() => void run(async (signal) => {
              const check = row.checks[0];
              const result = await call("indianaArea", { id: row.id, buyer: check.buyer, index: check.index }, signal);
              await load(signal, filter, page);
              setMessage(result.status);
            })}>Refresh Indiana parcel details</button>
          )}
          {row.listedAt && row.checks[0] && (
            <div>
              <p>
                Marked publicly listed on {row.listedAt.slice(0, 10)}. Returning
                it to review clears the flag and leaves its status unknown.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => changeListing(row)}
              >
                Return to review
              </button>
            </div>
          )}
          {row.fits > 0 && (
            <details id={"parcel-listing-" + row.id}>
              <summary>Record listing check</summary>
              <button
                type="button"
                disabled={busy}
                onClick={() => changeListing(row)}
              >
                Mark as publicly listed
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget),
                    check = row.checks[Number(data.get("criteria"))];
                  void run(async (signal) => {
                    await call(
                      "research",
                      {
                        id: row.id,
                        buyer: check.buyer,
                        index: check.index,
                        revision: check.revision,
                        source: data.get("source"),
                        listingOn: data.get("listingOn"),
                        listingStatus: data.get("listingStatus"),
                        listingCrossSource: data.get("listingCrossSource"),
                        offMarket: data.has("offMarket"),
                        conditionsReviewed: data.has("conditionsReviewed"),
                        conditionEvidence: data.get("conditionEvidence"),
                        ...(row.state === "IN" ? { ownerReview: {
                          record: data.get("ownerRecord"), crossRecord: data.get("ownerCrossRecord"),
                          source: data.get("ownerSource"), crossSource: data.get("ownerCrossSource"),
                          on: data.get("ownerOn"), confirmed: data.has("ownerConfirmed"),
                        } } : {}),
                      },
                      signal,
                    );
                    if (!signal.aborted) await onCreated(row, check);
                  });
                }}
              >
                <label>
                  Buyer criteria
                  <select name="criteria" value={selectedChecks[row.id] ?? row.checks.findIndex(x => x.status === "Check listing")}
                    onChange={e => setSelectedChecks(prev => ({ ...prev, [row.id]: Number(e.target.value) }))}>
                    {row.checks.map(
                      (x, i) =>
                        x.status === "Check listing" && (
                          <option key={i} value={i}>
                            {x.name} · row {x.index + 1}
                          </option>
                        ),
                    )}
                  </select>
                </label>
                {(() => {
                  const chosen = row.checks[selectedChecks[row.id] ?? row.checks.findIndex(x => x.status === "Check listing")];
                  return chosen?.notes ? <fieldset key={chosen.buyer + ":" + chosen.index}>
                    <legend>Additional buyer restrictions</legend>
                    <p>{chosen.conditions}</p>
                    <label>Parcel-specific evidence or review reference
                      <input name="conditionEvidence" required maxLength={1000}/></label>
                    <label><input type="checkbox" name="conditionsReviewed" required/>
                      I verified this parcel satisfies these additional restrictions.</label>
                  </fieldset> : null;
                })()}
                <label>
                  Listing source and date checked
                  <input
                    name="source"
                    required
                    autoComplete="off"
                    maxLength={1000}
                  />
                </label>
                <ListingCheck />
                <label>
                  Checked on
                  <input name="listingOn" type="date" required />
                </label>
                <label>
                  <input type="checkbox" name="offMarket" required /> I checked
                  this parcel and verified it is off market.
                </label>
                {row.state === "IN" && <fieldset>
                  <legend>Indiana ownership records</legend>
                  <p>Enter the owner shown on each independently reviewed record for this exact parcel.</p>
                  <label>Owner on first record <input name="ownerRecord" required maxLength={150} /></label>
                  <label>First record URL <input name="ownerSource" type="url" required maxLength={1000} /></label>
                  <label>Owner on second record <input name="ownerCrossRecord" required maxLength={150} /></label>
                  <label>Second record URL <input name="ownerCrossSource" type="url" required maxLength={1000} /></label>
                  <label>Reviewed on <input name="ownerOn" type="date" required /></label>
                  <label><input name="ownerConfirmed" type="checkbox" required /> Both records identify this parcel and the same current owner.</label>
                </fieldset>}
                <button disabled={busy}>
                  {row.state === "IN" ? "Open reviewed seller record" : "Research owner and open seller record"}
                </button>
              </form>
            </details>
          )}
        </article>
      ))}
      <div className="parcel-toolbar">
        {page > 0 && (
          <button
            disabled={busy}
            onClick={() => void run((signal) => load(signal, filter, page - 1))}
          >
            Previous parcels
          </button>
        )}
        {queue.total > 12 && (
          <span>
            Page {page + 1} of {Math.ceil(queue.total / 12)}
          </span>
        )}
        {queue.total > (page + 1) * 12 && (
          <button
            disabled={busy}
            onClick={() => void run((signal) => load(signal, filter, page + 1))}
          >
            Next parcels
          </button>
        )}
      </div>
    </section>
  );
}
