import type { PairKey } from "../lib/workspace-navigation";
import { allBuyers, type BuyerScope } from "../lib/buyer-scope";
import { BuyerResearchReview } from "./BuyerResearchReview";
import { BuyerTextEntry } from "./BuyerTextEntry";
import { UnconfiguredBuyers, type UnconfiguredBuyer } from "./UnconfiguredBuyers";
import { TransactionEditor } from "./TransactionEditor";
import type { buildProductionGuide, GuideSection } from "../../server/production-guide";
import { SiteEvidence } from "./SiteEvidence";
import { IdentityReview } from "./IdentityReview";
import {
  ListingCheck,
  Screening,
  PriceImport,
  Decision,
} from "./StrategyReview";
import { Opportunity, SellerEvidence } from "./Opportunity";
import { BuyerDirectory } from "./BuyerReview";
import { ParcelWorkbench } from "./ParcelWorkbench";
import React, { useState, useEffect, useRef } from "react";
import "./acquisition.css";

type Pair = {
  seller: string;
  buyer: string;
  index: number;
  name: string;
  buyerName: string;
  property: string;
  opportunity?: React.ComponentProps<typeof Opportunity>["item"];
  reasons: string[];
  needs: string[];
  reject: string[];
  status: string;
  guide?: ReturnType<typeof buildProductionGuide>;
};
function Fields({
  labels,
  defaults = {},
  required = [],
}: {
  labels: Record<string, string>;
  defaults?: any;
  required?: string[];
}) {
  return (
    <div className="acq-fields">
      {Object.entries(labels).map(([k, title]) => (
        <label key={k}>
          {title}
          {k === "partnerShareBasis" ? <select name={k} required={required.includes(k)} defaultValue={defaults[k] ?? ""}>
            <option value="">Choose basis</option>
            <option value="gross_fee">Gross assignment fee</option>
            <option value="after_costs">After deal costs</option>
          </select> : <input
            name={k}
            pattern={
              [
                "ask",
                "sellerPrice",
                "costs",
                "buyerOffer",
                "deposit",
                "target",
                "reserve",
                "funds",
                "upfront",
                "partnerPercent",
              ].includes(k)
                ? "[0-9]+([.][0-9]{1,2})?"
                : undefined
            }
            autoComplete="off"
            defaultValue={defaults[k] ?? ""}
            type={
              [
                "closingDate",
                "ownerOn",
                "listingOn",
                "verifiedOn",
                "intentOn",
                "parcelOn",
                "costOn",
                "permissionOn",
                "offerOn",
                "offerExpires",
                "partnerShareOn",
              ].includes(k)
                ? "date"
                : k === "email"
                  ? "email"
                  : "text"
            }
            required={required.includes(k)}
          />}
        </label>
      ))}
    </div>
  );
}
const cents = (v: string) => {
  if (!v) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(v))
    throw Error("Enter dollars with at most two decimals");
  return Math.round(Number(v) * 100);
};
const dollars = (v: number) => (v == null ? "" : (v / 100).toFixed(2));
const form = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
};
function jumpTo(section: GuideSection | "buyer" | "parcels" | "parcel" | "listing" | "interest" | "math" | "owner") {
  const target = document.getElementById("acq-guide-" + section);
  if (!target) return;
  let el: HTMLElement | null = target;
  while (el) {
    if (el instanceof HTMLDetailsElement) el.open = true;
    el = el.parentElement;
  }
  target.scrollIntoView?.({ behavior: "smooth", block: "start" });
  const focus = target.querySelector<HTMLElement>("summary, input, textarea, button, select");
  focus?.focus({ preventScroll: true });
}
function PairGuide({ guide, onJump, onReview }: {
  guide?: ReturnType<typeof buildProductionGuide>;
  onJump: (section: GuideSection) => void;
  onReview?: () => void;
}) {
  if (!guide) return null;
  return <section className="acq-guide" aria-label="Acquisition guidance">
    <small>PRODUCTION GUIDE · {guide.completed} OF {guide.total} CHECKS</small>
    {guide.next ? <>
      <h3>{guide.next.title}</h3>
      <p>{guide.next.instruction}</p>
      <button type="button" className="port-action-primary" onClick={() => {
        if (guide.next?.section === "diligence" && onReview) onReview();
        else onJump(guide.next!.section);
      }}>{guide.next.section === "diligence" && onReview ? "Run property review →" : guide.next.title + " →"}</button>
      {guide.note && <p>{guide.note}</p>}
      <details><summary>All checks</summary>
        <ol>{guide.steps.map(step => <li key={step.id}>{step.complete ? "Recorded" : "Pending"} · {step.title}</li>)}</ol>
      </details>
    </> : <>
      <h3>{guide.state === "closed" ? "Closing reconciled" : "Opportunity on hold"}</h3>
      {guide.blockers.map((b, i) => <p key={i}>{b}</p>)}
    </>}
  </section>;
}
const moneyOrUnknown = (n: number | null | undefined) =>
  n == null ? "Unknown" : (n / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
function ProductionBrief({ brief }: { brief: any }) {
  if (!brief) return null;
  const { parcel: p, listing: l, seller: s, market: m, economics: e, ownership: o, contact: c } = brief;
  const rows = [
    ["Parcel", [p.id, p.state, p.county, p.acres == null ? null : p.acres + " acres"].filter(Boolean).join(" · ") || "Unknown"],
    ["Off-market", l.clear ? "Checked clear · " + l.checkedOn : "Unverified"],
    ["Seller price", moneyOrUnknown(s.ask)],
    ["Seller interest", s.signal === "direct" ? "Direct response · " + s.checkedOn : s.signal === "request" ? "Request only · " + s.checkedOn : "Unconfirmed"],
    ["Closed sales", m.range ? m.count + " · " + moneyOrUnknown(m.range.lowCents) + "–" + moneyOrUnknown(m.range.highCents) : "Insufficient current evidence"],
    ["Buyer ceiling", moneyOrUnknown(e.buyerCeiling)],
    ["Costs / reserve", moneyOrUnknown(e.costs) + " / " + moneyOrUnknown(e.reserve)],
    ["Partner share", e.partnerShareBps == null ? "Unknown" : (e.partnerShareBps / 100) + "% · " + (e.partnerShareBasis ?? "basis unknown")],
    ["Target PORT net", moneyOrUnknown(e.target)],
    ["Screened maximum seller price", moneyOrUnknown(e.maxSeller)],
    ["Downside net", moneyOrUnknown(e.downsideNet)],
    ["Written buyer offer", moneyOrUnknown(e.writtenOffer)],
    ["Owner", o.verified ? "Corroborated · " + o.checkedOn : "Unverified"],
    ["Verified contact", c.verified ? [c.email, c.phone, c.checkedOn].filter(Boolean).join(" · ") : "Unverified"],
    ["Transaction", brief.transaction ?? "Not recorded"],
  ];
  return <details className="acq-brief">
    <summary>Evidence and numbers</summary>
    <p>Screened values are estimates. Only a documented buyer offer is an offer.</p>
    <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <details><summary>Source references</summary>
      <dl>{[
        ["Parcel", p.source], ["Listing", l.source], ["Listing cross-check", l.crossSource],
        ["Seller response", s.source], ["Closed sales", m.source], ["Costs", e.costSource], ["Partner split", e.partnerShareSource],
        ["Ownership", o.source], ["Ownership cross-check", o.crossSource],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not recorded"}</dd></div>)}</dl>
    </details>
  </details>;
}
function Reasons({
  item,
}: {
  item: Pick<Pair, "reasons" | "needs" | "reject">;
}) {
  return (
    <>
      <div>{item.reasons.join(" · ")}</div>
      <strong>{[...item.reject, ...item.needs].join(" · ")}</strong>
    </>
  );
}
export function AcquisitionFlow({
  onUnauthorized,
  close,
  openRequest,
  parcelRequest,
  onSelectionChange,
  buyerScope: suppliedScope,
  onBuyerScopeChange,
  onFindLand,
}: {
  onUnauthorized: () => void;
  close: () => void;
  openRequest?: { key: number; pair: PairKey } | null;
  parcelRequest?: { key: number; assessmentId: string } | null;
  onSelectionChange?: (pair: PairKey | null) => void;
  buyerScope?: BuyerScope;
  onBuyerScopeChange?: (scope: BuyerScope) => void;
  onFindLand?: () => void;
}) {
  const [localBuyerScope, setLocalBuyerScope] = useState<BuyerScope>(allBuyers);
  const buyerScope = suppliedScope ?? localBuyerScope;
  function updateBuyerScope(next: BuyerScope) {
    setLocalBuyerScope(next);
    onBuyerScopeChange?.(next);
  }
  const [board, setBoard] = useState<any>(),
    [file, setFile] = useState(""),
    [preview, setPreview] = useState<any>(),
    [provider, setProvider] = useState<any>(),
    [message, msg] = useState(""),
    [busy, setBusy] = useState(false),
    [pair, select] = useState<Pair>(),
    [detail, setDetail] = useState<any>(),
    [refresh, setRefresh] = useState(0);
  const [scope, setScope] = useState({
    ids: buyerScope.ids,
    all: buyerScope.all,
    filter: "Priority",
    page: 0,
  });
  const [parcelMode, setParcelMode] = useState(false);
  const [workspace, setWorkspace] = useState<"buyers" | "entry" | "matches" | "tools">("buyers");
  const [directory, setDirectory] = useState<any[]>([]);
  const [unconfigured, setUnconfigured] = useState<UnconfiguredBuyer[]>([]);
  const [directoryReady, setDirectoryReady] = useState(false);
  const [selectedBuyer, setSelectedBuyer] = useState<string | null>(null);
  const pending = useRef(false);
  const handledRequest = useRef<number | null>(null);
  const pendingJump = useRef<"buyer-review" | "parcels" | null>(null);
  const [pairReview, setPairReview] = useState<any>();
  async function call(action: string, values: any = {}, signal?: AbortSignal) {
    const r = await fetch("/api/admin/pipeline", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...values }),
      signal,
    });
    if (r.status === 401) {
      onUnauthorized();
      throw Error("Sign in again");
    }
    if (r.status === 413) throw Error("Split your CSV into smaller files");
    const data = await r.json();
    if (!r.ok) throw Error(data.error || "Review failed");
    return data;
  }
  async function run(fn: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    msg("");
    try {
      await fn();
    } catch (e) {
      msg(e instanceof Error ? e.message : "Request unavailable");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function load(next = scope) {
    const data = await call("board", next);
    setScope(next);
    setBoard(data);
    if (!data.sellerCount && data.buyers.length) setParcelMode(true);
    select(undefined);
    setDetail(undefined);
  }
  async function loadDirectory() {
    const data = await call("buyerDirectory");
    setDirectory(data.confirmations ?? []);
    setUnconfigured(data.unconfigured ?? []);
    setDirectoryReady(true);
  }
  function chooseScope(next: BuyerScope) {
    updateBuyerScope(next);
    const result = { ids: next.ids, all: next.all, filter: "Priority", page: 0 };
    setScope(result);
    return result;
  }
  const scopeSignature = JSON.stringify([buyerScope.all, buyerScope.ids]);
  useEffect(() => {
    if (scope.all === buyerScope.all && JSON.stringify(scope.ids) === JSON.stringify(buyerScope.ids)) return;
    const next = { ids: buyerScope.ids, all: buyerScope.all, filter: "Priority", page: 0 };
    setScope(next); setBoard(undefined);
    if (workspace === "matches" || workspace === "tools") void run(() => load(next));
  }, [scopeSignature]);
  useEffect(() => {
    void run(loadDirectory);

  }, []);
  useEffect(() => {
    if (!pair && directoryReady && pendingJump.current) {
      const target = pendingJump.current;
      pendingJump.current = null;
      jumpTo(target);
    }
  }, [pair, directoryReady, parcelMode]);
  function guideJump(section: GuideSection) {
    if (section === "buyer-review") {
      onSelectionChange?.(null);
      setSelectedBuyer(pair?.buyer ?? null);
      setWorkspace("buyers");
      select(undefined);
      setDetail(undefined);
      pendingJump.current = "buyer-review";
      void run(loadDirectory);
    } else if (section === "facts" && ["parcel", "listing", "interest", "math", "owner"].includes(detail?.guide?.next?.id)) {
      jumpTo(detail.guide.next.id);
    } else jumpTo(section);
  }
  async function open(row: Pair | PairKey, keepResearch = false) {
    setPairReview(undefined);
    const d = await call("detail", {
      seller: row.seller,
      buyer: row.buyer,
      index: row.index,
    });
    setDetail({ ...d, keepResearch });
    setPairReview(d.savedReview ?? undefined);
    select({ ...d.result, ...row, name: d.name, property: d.property,
      buyerName: ("buyerName" in row ? row.buyerName : undefined) ??
        board?.buyers?.find((b: any) => b.id === row.buyer)?.name ?? "Selected buyer" });
    onSelectionChange?.({ seller: row.seller, buyer: row.buyer, index: row.index });
    setRefresh((x) => x + 1);
  }
  useEffect(() => {
    if (!openRequest || handledRequest.current === openRequest.key || busy || pending.current) return;
    handledRequest.current = openRequest.key;
    void run(async () => {
      if (!board) await load();
      setWorkspace("matches");
      setParcelMode(false);
      await open(openRequest.pair);
    });
  }, [openRequest, busy]);
  useEffect(() => {
    if (!parcelRequest) return;
    setScope({ ids: [], all: true, filter: "Priority", page: 0 });
    setWorkspace("matches");
    setParcelMode(true);
    select(undefined);
    setDetail(undefined);
    onSelectionChange?.(null);
    if (!board) void run(async () => { await load(); });
  }, [parcelRequest]);
  function reviewPair() {
    if (!pair) return;
    jumpTo("diligence");
    void run(async () => {
      const response = await call("diligence", {
        seller: pair.seller, buyer: pair.buyer, index: pair.index,
      });
      await open(pair);
      setPairReview(response.report);
      setTimeout(() => jumpTo("diligence"), 0);
    });
  }
  function execute(action: string, values: any = {}) {
    void run(async () => {
      if (!pair) return;
      const result = await call(action, {
        seller: pair.seller,
        buyer: pair.buyer,
        index: pair.index,
        ...values,
      });
      if (values.doNotContact) {
        await load();
        msg("Contact suppressed");
        return;
      }
      await open(
        pair,
        ["lookup", "poll", "identityRecord", "identityReview"].includes(action),
      );
      msg(result.status || result.envelope || "Saved and rechecked");
    });
  }
  const d = detail,
    deal = d?.result.deal ?? {},
    facts = d?.facts ?? {};
  const fieldDefaults = {
    ...facts, target: dollars(facts.target), reserve: dollars(facts.reserve),
    ask: dollars(facts.ask), costs: dollars(facts.costs),
    partnerPercent: facts.partnerShareBps == null ? "" : String(facts.partnerShareBps / 100),
  };
  useEffect(() => {
    if (!pair || !detail?.jobs?.some((x: any) => x.status === "Running"))
      return;
    const timer = setInterval(() => {
      if (!pending.current)
        void run(async () => {
          const update = await call("detail", {
            buyer: pair.buyer,
            seller: pair.seller,
            index: pair.index,
          });
          setDetail((prev: any) => ({
            ...prev,
            jobs: update.jobs,
            resolution: update.resolution,
            sources: update.sources,
            attempts: update.attempts,
            canEnrich:
              update.canEnrich &&
              prev.result.revision === update.result.revision,
            researchHold: update.researchHold,
          }));
        });
    }, 30000);
    return () => clearInterval(timer);
  }, [pair, detail]);
  return (
    <section className="port-console acq">
      {pair && <header>
        <small>OPPORTUNITY REVIEW</small>
        <h2>{pair.name}</h2>
        <button
          disabled={busy}
          onClick={() => {
            onSelectionChange?.(null);
            if (pair) void run(() => load());
            else close();
          }}
        >
          {pair ? "Back to results" : "Close"}
        </button>
        <p role="status">{busy ? "Checking records…" : message}</p>
      </header>}
      {!pair && <>
        <div className="buyer-workspace-heading">
          <div><small>BUYER WORKSPACE</small><h2>Buyers &amp; matches</h2>
            <p>Manage demand, review criteria and find the next parcel.</p></div>
          {workspace !== "entry" && <button type="button" className="buyer-primary" onClick={() => setWorkspace("entry")}>+ Add buyer criteria</button>}
        </div>
        <p className="buyer-workspace-status" role="status">{busy ? "Checking records…" : message}</p>
        <nav className="buyer-workspace-nav" aria-label="Buyer workspace views">
          {([["buyers","Buyer directory"],["matches","Parcel matches"],["tools","Tools"]] as const).map(([key,label]) =>
            <button type="button" key={key} aria-pressed={workspace === key} onClick={() => {
              setWorkspace(key);
              if (key === "matches" || key === "tools") {
                const next = { ...scope, all: buyerScope.all, ids: buyerScope.ids, page: 0 };
                void run(() => load(next));
              }
            }}>{label}</button>)}
        </nav>
        {workspace === "entry" && <button type="button" onClick={() => setWorkspace("buyers")}>← Back to directory</button>}
        <div style={workspace === "entry" ? undefined : {display:"none"}}>
          <BuyerResearchReview onUnauthorized={onUnauthorized} onSaved={() => {
            setSelectedBuyer(null); setWorkspace("buyers");
            void run(async () => { await loadDirectory(); setBoard(undefined); msg("Buyer directory refreshed."); });
          }}/>
          <BuyerTextEntry onUnauthorized={onUnauthorized} onSaved={() => {
            setSelectedBuyer(null); setWorkspace("buyers");
            void run(async () => {
              await loadDirectory();
              setBoard(undefined);
              msg("Buyer directory refreshed.");
            });
          }}/>
        </div>
        {workspace === "buyers" && <div id="acq-guide-buyer-review">
          {!directoryReady ? <p role="status">{busy ? "Loading buyers…" : message || "Buyer status unavailable."} {!busy && <button onClick={() => void run(loadDirectory)}>Retry</button>}</p> :
            <>
            <BuyerDirectory rows={directory} selected={selectedBuyer} busy={busy} onSelect={setSelectedBuyer}
              onFind={(id, index, revision) => {
                void run(async () => {
                  const next = chooseScope({ all:false, ids:[id], market: { buyer:id, index, revision } });
                  if (onFindLand) { onFindLand(); return; }
                  await load(next);
                  setParcelMode(true); setWorkspace("matches");
                });
              }}
              onFindAll={() => void run(async () => {
                const next = chooseScope(allBuyers());
                if (onFindLand) { onFindLand(); return; }
                await load(next); setParcelMode(true); setWorkspace("matches");
              })}
              save={values => void run(async () => {
                await call("reviewDemand", values);
                await loadDirectory();
                setBoard(undefined);
                msg("Buyer criteria updated.");
              })}/>
            <UnconfiguredBuyers rows={unconfigured} busy={busy} save={values => void run(async () => {
              await call("initializeBuyer", values); await loadDirectory(); setBoard(undefined);
              msg("Confirmed criteria saved to the existing buyer.");
            })}/>
            </>
          }
        </div>}
      </>}
      <fieldset disabled={busy}>
        {!pair && board && (
          <>
            <div style={workspace === "tools" ? undefined : {display:"none"}}>
            <details>
              <summary>Import buyer criteria</summary>
              <p>
                CSV · up to 100 rows · USD · one area per row. Use true or false
                for flags. Use | between allowed or excluded units. For Florida
                discovery include zip and flCounty (two-digit DOR code). Leave
                unknown amounts blank. Record direct confirmations in
                confirmedOn (YYYY-MM-DD). Undated demand stays on hold.
              </p>
              <a
                download="PORT-buyers.csv"
                href={
                  "data:text/csv;charset=utf-8," +
                  encodeURIComponent(board.columns + "\r\n")
                }
              >
                Download CSV headers
              </a>
              <input
                aria-label="Buyer CSV"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  setPreview(undefined);
                  setFile("");
                  if (f)
                    void run(async () => {
                      if (f.size > 30000) throw Error("Split file below 30 KB");
                      const csv = await f.text();
                      setPreview(await call("preview", { csv }));
                      setFile(csv);
                    });
                }}
              />
              {preview && (
                <>
                  <p>
                    {preview.rows} rows · {preview.added} new buyers
                  </p>
                  <p>{preview.names.join(" / ")}</p>
                  <p>{preview.issues.join(" · ")}</p>
                  <button
                    onClick={() =>
                      void run(async () => {
                        const r = await call("import", { csv: file });
                        setPreview(undefined);
                        setFile("");
                        if (!r.ids.length) { await loadDirectory(); msg("No new buyers to match."); return; }
                        const next = chooseScope({ ids: r.ids, all: false });
                        await loadDirectory();
                        await load(next);
                        setWorkspace("matches");
                        msg(
                          r.added +
                            " saved · " +
                            r.ids.length +
                            " active buyers. " +
                            r.issues.join(" · "),
                        );
                      })
                    }
                  >
                    Import and match
                  </button>
                </>
              )}
            </details>
            <details>
              <summary>Apify connection</summary>
              <button
                onClick={() =>
                  void run(async () => setProvider(await call("provider")))
                }
              >
                Test connection without a lookup
              </button>
              {provider && (
                <p>
                  {provider.auth} · Rolling 31 days · $
                  {dollars(provider.reservedCents)} of $
                  {dollars(provider.limitCents)} reserved · $
                  {(provider.knownMicros / 1e6).toFixed(4)} reported
                  <br />
                  {provider.sources.join(", ") || "No approved sources"}
                  <br />
                  All history · {provider.missing} unknown charges ·{" "}
                  {provider.open} unresolved runs · {provider.over} over limit
                  <br />
                  <strong>
                    {provider.hold ||
                      provider.availableStarts + " possible starts remaining"}
                  </strong>
                  <br />
                  PORT activity only. Check the provider billing cycle and
                  account limit separately.
                </p>
              )}
            </details>
            </div>
            <div style={workspace === "matches" ? undefined : {display:"none"}}>
            <label>
              Buyer list
              <select
                value={
                  scope.all
                    ? "all"
                    : scope.ids.length === 1
                      ? scope.ids[0]
                      : "batch"
                }
                onChange={(e) => {
                  const id = e.target.value;
                  if (id === "batch") return;
                  const next = chooseScope(id === "all" ? allBuyers() : { all: false, ids: [id] });
                  void run(() => load(next));
                }}
              >
                <option value="all">All buyers · current criteria only</option>
                {!scope.all && scope.ids.length !== 1 && (
                  <option disabled value="batch">
                    Imported list
                  </option>
                )}
                {board.buyers.map((b: any) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <nav id="acq-view-switch" tabIndex={-1} aria-label="Acquisition views" className="parcel-switch">
              <button
                aria-pressed={parcelMode}
                onClick={() => setParcelMode(true)}
              >
                Find parcels
              </button>
              <button
                aria-pressed={!parcelMode}
                onClick={() => setParcelMode(false)}
              >
                Seller records ({board.sellerCount})
              </button>
            </nav>
            {parcelMode ? (
              <div id="acq-guide-parcels"><ParcelWorkbench
                key={JSON.stringify([
                  scope.ids,
                  scope.all,
                  parcelRequest?.key,
                  board.confirmations?.map((x: any) => x.revision),
                ])}
                call={call}
                initialQuery={parcelRequest?.assessmentId ?? ""}
                scope={buyerScope}
                onMarketChange={market => updateBuyerScope({ ...buyerScope, market })}
                onUnauthorized={onUnauthorized}
                onCreated={async (row, check) => {
                  const seller = row.id,
                    buyer = check.buyer,
                    index = check.index;
                  const data = await call("detail", { seller, buyer, index });
                  setDetail(data);
                  onSelectionChange?.({ seller, buyer, index });
                  select({
                    buyer,
                    seller,
                    index,
                    name: data.name,
                    property: data.property,
                    buyerName: check.name,
                    ...data.result,
                  });
                  setRefresh((x) => x + 1);
                  setParcelMode(false);
                  setScope((previous) => ({
                    ...previous,
                    filter: "Review",
                    page: 0,
                  }));
                  msg(
                    "Owner research saved. Verify title and seller interest.",
                  );
                }}
              /></div>
            ) : (
              <>
                <p>
                  {board.sellerCount} seller records · counts are buyer and
                  seller pairs. Priority shows recent seller interest across
                  Review and Matched. Check the evidence before acting.
                </p>
                {board.signals && (
                  <details>
                    <summary>Where are willing sellers coming from?</summary>
                    <p>
                      All active, unsuppressed seller records. Each record
                      counts once, even if multiple buyers fit. The last count
                      uses the selected buyers and current evidence.
                    </p>
                    {board.signals.map((r: any) => (
                      <div key={r.source} className="acq-signal">
                        <small>
                          {r.source} · {r.records} records
                        </small>
                        <div>
                          {r.interested} direct positive responses · {r.priced}{" "}
                          with price and costs · {r.discounted} below the lower
                          quartile with a buyer match
                        </div>
                      </div>
                    ))}
                  </details>
                )}
                {board.warning && <p role="alert">{board.warning}</p>}
                <div className="acq-tabs">
                  {Object.entries(board.counts).map(([k, n]) => (
                    <button
                      key={k}
                      aria-pressed={scope.filter === k}
                      onClick={() =>
                        void run(() => load({ ...scope, filter: k, page: 0 }))
                      }
                    >
                      {k} ({String(n)})
                    </button>
                  ))}
                </div>
                {!board.matches.length && (
                  <p>
                    No results in this group. Open Review for missing evidence
                    or choose Find parcels.
                  </p>
                )}
                {board.matches.map((x: Pair) => (
                  <article key={x.buyer + x.index + x.seller}>
                    <small>
                      {x.buyerName} · criteria {x.index + 1}
                    </small>
                    <h3>{x.name}</h3>
                    <p>{x.property}</p>
                    <Opportunity item={x.opportunity} />
                    <Reasons item={x} />
                    {x.guide?.next && <p>Next · {x.guide.next.title}</p>}
                    <button onClick={() => void run(() => open(x))}>
                      Open record
                    </button>
                  </article>
                ))}
                {scope.page > 0 && (
                  <button
                    onClick={() =>
                      void run(() => load({ ...scope, page: scope.page - 1 }))
                    }
                  >
                    Previous
                  </button>
                )}
                {board.total > (scope.page + 1) * 30 && (
                  <button
                    onClick={() =>
                      void run(() => load({ ...scope, page: scope.page + 1 }))
                    }
                  >
                    Next
                  </button>
                )}
              </>
            )}
            </div>
          </>
        )}
        {pair && d && (
          <div key={refresh}>
            <p>
              {pair.buyerName} · {pair.property}
            </p>
            <PairGuide guide={d.guide} onJump={guideJump}
              onReview={d.diligenceEnabled && d.result.gate.pass && !d.savedReview ? reviewPair : undefined} />
            <details className="acq-buyer-context"><summary>Buyer criteria for this review</summary>
            <p>
              {d.criteria.state}{" "}
              {d.criteria.flCounty && "DOR " + d.criteria.flCounty}{" "}
              {d.criteria.town} {d.criteria.zip} {d.criteria.section} ·{" "}
              {d.criteria.minAcres ?? "?"}–{d.criteria.maxAcres ?? "?"} acres ·{" "}
              {d.criteria.strictBudget ? "below" : "up to"} $
              {d.criteria.budget ?? "?"} · {d.criteria.source}
            </p>
            <p>
              {d.criteria.notes}{" "}
              {d.criteria.excludedSections &&
                "Exclude " + d.criteria.excludedSections}
            </p>
            </details>
            <ProductionBrief brief={d.brief} />
            <details className="acq-review-reasoning"><summary>Screening details</summary>
              <Opportunity item={d.result.opportunity} />
              <Reasons item={d.result} />
              <Screening gate={d.result.gate} reviewed={d.result.reviewed} />
            </details>
            <details id="acq-guide-diligence">
              <summary>Property and buyer diligence</summary>
              <p>Review the saved parcel with this buyer’s recorded criteria, sales and costs. Public hazard sources are checked when enabled. Missing evidence remains on hold.</p>
              {d.parcelId && <details>
                <summary>Record structured site evidence</summary>
                <SiteEvidence key={String(d.siteEvent?.id ?? "new") + ":" + d.result.revision}
                  record={d.siteEvent?.record} eventId={d.siteEvent?.id ?? null}
                  revision={d.result.revision} save={v => execute("siteEvidence", v)} />
              </details>}
              <button disabled={busy || !d.diligenceEnabled} onClick={reviewPair}>Review this pair</button>
              {!d.diligenceEnabled && <p>Automated property review is unavailable until a supported parcel and review service are connected.</p>}
              {pairReview && <section aria-live="polite">
                <p>{pairReview.status === "professional_review" ? "Ready for professional review" : "Research required"}</p>
                {pairReview.valuation?.range && <p>Comparable range {dollars(pairReview.valuation.range.lowCents)}–{dollars(pairReview.valuation.range.highCents)} USD</p>}
                <p>Parcel geometry · {pairReview.geometryStatus}</p>
                {pairReview.site && <p>Site screening · {pairReview.site.status}
                  {pairReview.site.envelopeSqFt != null && " · estimated envelope " + Math.round(pairReview.site.envelopeSqFt) + " sq ft"}
                </p>}
                {pairReview.hazards?.qualification?.missing?.length > 0 &&
                  <p>Missing property evidence · {pairReview.hazards.qualification.missing.join(", ")}</p>}
                <details>
                  <summary>Property review sources and findings</summary>
                  <p>Checked {pairReview.retrievedAt?.slice(0, 10) ?? "unknown"}</p>
                  {pairReview.geometrySourceUrl && <p>Geometry source · {pairReview.geometrySourceUrl} {pairReview.geometryVintage}</p>}
                  {pairReview.countyContext && <section>
                    <h4>Hernando County evidence</h4>
                    <p>MLS · {pairReview.countyContext.listing.status.replaceAll("_", " ")} · one feed only</p>
                    <p>{pairReview.countyContext.listing.sourceUrl}</p>
                    <p>Zoning · {pairReview.countyContext.zoning.district ?? "Unavailable"} · confirm county conditions</p>
                    <p>{pairReview.countyContext.zoning.sourceUrl}</p>
                    <p>Nearby recorded sales · unreviewed candidates, not a valuation</p>
                    {pairReview.countyContext.sales.rows.map((sale: any) => <p key={sale.parcelId}>
                      {sale.parcelId} · {sale.soldOn} · {dollars(sale.priceCents)} USD · {sale.squareFeet} sq ft · {sale.miles} mi
                      {" · "}OR {sale.book}/{sale.page} · {sale.sourceUrl}
                    </p>)}
                    <p>{pairReview.countyContext.limitations}</p>
                  </section>}
                  {pairReview.site?.findings && <ul>{Object.entries(pairReview.site.findings).map(([key, value]) =>
                    <li key={key}>{key} · {String(value)}</li>)}</ul>}
                  {pairReview.hazards?.observations?.map((o: any) => <p key={o.source + o.scope + o.status}>
                    {o.source} · {o.status} · {o.scope} · {o.sourceUrl} · {o.retrievedAt?.slice(0, 10)}
                  </p>)}
                  {pairReview.hazards?.qualification?.concerns?.length > 0 &&
                    <p>Concerns · {pairReview.hazards.qualification.concerns.join(", ")}</p>}
                </details>
                {pairReview.reasons?.length > 0 && <ul>{pairReview.reasons.map((r: string, i: number) => <li key={i}>{r}</li>)}</ul>}
                <p>Review only. No contract or outreach is authorized.</p>
              </section>}
            </details>
            <details id="acq-guide-sales"><summary>Comparable sales</summary><SellerEvidence
              inquiry={d.inquiry}
              market={d.market}
              available={d.comparisonEnabled && facts.state === "FL"}
              compare={() =>
                execute("compare", {
                  revision: d.revision,
                  searchConsent: true,
                })
              }
            />
            <PriceImport
              save={(dataset) =>
                execute("importSales", { dataset, revision: d.revision })
              }
            /></details>
            {!d.result.reviewed && (
              <p>
                Save parcel and listing facts first. Check closed sales before
                confirming the economics or paying for contact research.
              </p>
            )}
            <details id="acq-guide-facts">
              <summary>1 · Parcel, owner evidence and costs</summary>
              <form
                onInvalidCapture={e => {
                  let el = e.target as HTMLElement;
                  while (el) { if (el instanceof HTMLDetailsElement) el.open = true; el = el.parentElement!; }
                }}
                onSubmit={(e) => {
                  const f = form(e);
                  execute("facts", {
                    revision: d.revision,
                    facts: {
                      intent: f.position
                        ? {
                            position: f.position,
                            source: f.intentSource,
                            on: f.intentOn,
                          }
                        : undefined,
                      ...f,
                      acres: Number(f.acres),
                      target: cents(f.target),
                      reserve: cents(f.reserve),
                      ask: cents(f.ask),
                      costs: cents(f.costs),
                      partnerShareBps: cents(f.partnerPercent),
                      offMarket: !!f.offMarket,
                      owner: !!f.owner,
                      mailing: [
                        f.ownerFirst,
                        f.ownerLast,
                        f.mailStreet,
                        f.mailCity,
                        f.mailState,
                        f.mailZip,
                      ].some(Boolean)
                        ? {
                            firstName: f.ownerFirst,
                            lastName: f.ownerLast,
                            street: f.mailStreet,
                            city: f.mailCity,
                            state: f.mailState,
                            zip: f.mailZip,
                          }
                        : undefined,
                    },
                  });
                }}
              >
                <details id="acq-guide-parcel"><summary>Parcel identity</summary>
                  <Fields labels={{ state: "State code", flCounty: "Florida DOR county code",
                    county: "County or jurisdiction outside Florida", town: "Town", zip: "ZIP",
                    section: "Section", apn: "Parcel ID", acres: "Acres", source: "Parcel source",
                    parcelOn: "Parcel check date (30 days)" }}
                    defaults={fieldDefaults} required={["state", "apn", "acres", "source"]}/>
                </details>
                <details id="acq-guide-math"><summary>Price, costs and partner split</summary>
                  <Fields labels={{ ask: "Seller price USD", costs: "Total expected deal costs USD",
                    target: "Required profit USD", reserve: "Risk reserve USD", costSource: "Cost estimate reference",
                    costOn: "Costs checked on", partnerPercent: "Partner share percent (0 if none)",
                    partnerShareBasis: "Share basis", partnerShareSource: "Split agreement reference",
                    partnerShareOn: "Split checked on" }} defaults={fieldDefaults}/>
                </details>
                <details id="acq-guide-listing"><summary>Off-market evidence</summary>
                  <Fields labels={{ listingSource: "Listing search or direct confirmation reference",
                    listingOn: "Off-market check date (7 days)" }} defaults={fieldDefaults}/>
                  <ListingCheck required={false} status={facts.listingStatus} cross={facts.listingCrossSource}/>
                  <label><input name="offMarket" type="checkbox" defaultChecked={facts.offMarket}/> Off-market verified</label>
                </details>
                <details id="acq-guide-owner"><summary>Ownership evidence</summary>
                  <Fields labels={{ ownerRecord: "Recorded owner name", ownerSource: "County ownership and mailing record",
                    ownerCrossRecord: "Name on independent record", ownerCrossSource: "Independent deed or title record",
                    ownerOn: "Ownership cross-check date (30 days)" }} defaults={fieldDefaults}/>
                  <label><input name="owner" type="checkbox" defaultChecked={facts.owner}/> Ownership verified</label>
                <details open={!!facts.mailing}>
                  <summary>Individual owner · recorded mailing address</summary>
                  <p>
                    Use the mailing record, including any apartment number. Only
                    the name, city and state go into a paid query. Leave blank
                    for manual ownership review.
                  </p>
                  <Fields
                    labels={{
                      ownerFirst: "Owner first name",
                      ownerLast: "Owner last name",
                      mailStreet: "Mailing street and unit",
                      mailCity: "Mailing city",
                      mailState: "Mailing state code",
                      mailZip: "Mailing ZIP",
                    }}
                    defaults={{
                      ownerFirst: facts.mailing?.firstName,
                      ownerLast: facts.mailing?.lastName,
                      mailStreet: facts.mailing?.street,
                      mailCity: facts.mailing?.city,
                      mailState: facts.mailing?.state,
                      mailZip: facts.mailing?.zip,
                    }}
                  />
                </details>
                </details>
                <details id="acq-guide-interest"><summary>Seller response</summary>
                <label>
                  Latest seller evidence
                  <select
                    name="position"
                    defaultValue={facts.intent?.position ?? ""}
                  >
                    <option value="">Unknown</option>
                    <option value="request">
                      Dated owner request for offers · reply unconfirmed
                    </option>
                    <option value="open">Open to discussion</option>
                    <option value="ready">Ready for an offer</option>
                    <option value="declined">Declined</option>
                  </select>
                </label>
                <Fields
                  labels={{
                    intentOn: "Owner response date",
                    intentSource: "Direct response and price reference",
                  }}
                  defaults={{
                    intentOn: facts.intent?.on,
                    intentSource: facts.intent?.source,
                  }}
                />
                <p>
                  A dated request needs an owner-supplied price. Never infer a
                  price or willingness from an expired listing, a county record
                  or a buyer ceiling. Record opt-outs in Contact research.
                </p>
                </details>
                <button>Save facts</button>
              </form>
              <form
                onSubmit={(e) => {
                  const f = form(e);
                  execute("qualify", {
                    ...f,
                    revision: d.result.revision,
                    permitted: !!f.permitted,
                    confirmed: !!f.confirmed,
                  });
                }}
              >
                <Fields
                  labels={{
                    evidence: "Buyer restrictions and qualification evidence",
                    siteEvidence: "Site diligence and hazard references",
                    complianceEvidence: "Source rights and channel clearance",
                    permissionOn: "Compliance review date",
                  }}
                  required={["evidence"]}
                />
                <label>
                  <input required type="checkbox" name="confirmed" /> Checked
                  buyer restrictions, buildability, access, hazards, valuation
                  and seller eligibility
                </label>
                <label>
                  <input type="checkbox" required name="permitted" /> I reviewed
                  source rights, jurisdiction, permitted channel, suppression
                  and applicable contact restrictions.
                </label>
                <button>Record qualification</button>
              </form>
            </details>
            <details id="acq-guide-contact" open={d.keepResearch}>
              <summary>2 · Contact research</summary>
              {!d.canEnrich && !d.researchHold && d.billingReviewed && (
                <p>
                  Paid research is held while evidence is incomplete, a contact
                  already exists or outreach was recorded.
                </p>
              )}
              <details>
                <summary>Record a sourcing expense</summary>
                <form
                  onSubmit={(e) => {
                    const f = form(e);
                    execute("sourcingCost", {
                      cents: cents(f.expense),
                      receipt: f.receipt,
                    });
                  }}
                >
                  <p>
                    Exclude automatic lookup charges and any deal costs already
                    recorded. Each receipt can be used once.
                  </p>
                  <Fields
                    labels={{
                      expense: "Other sourcing expense USD",
                      receipt: "Unique receipt reference",
                    }}
                    required={["expense", "receipt"]}
                  />
                  <button>Record expense</button>
                </form>
              </details>
              <IdentityReview
                resolution={d.resolution}
                execute={execute}
                revision={d.result.revision}
                canResearch={d.canManualResearch ?? d.canResearch}
              />
              {d.jobs.map((j: any) => (
                <article key={j.id}>
                  {j.source} · {j.status} · {j.date?.slice(0, 10)} ·{" "}
                  {j.actualMicros == null
                    ? "Cost pending"
                    : "$" + (j.actualMicros / 1e6).toFixed(5)}
                  {!j.clean && (
                    <button onClick={() => execute("poll", { id: j.id })}>
                      Check results and clean up
                    </button>
                  )}
                </article>
              ))}
              {d.researchHold && <p>{d.researchHold}</p>}
              {!d.billingReviewed && (
                <p>Paid lookups paused pending billing review.</p>
              )}
              {d.canEnrich && !d.sources.length && (
                <p>No additional approved source.</p>
              )}
              {d.canEnrich && d.sources.length > 0 && (
                <form
                  key={d.attempts}
                  onSubmit={(e) => {
                    const { authorized, source } = form(e);
                    execute("lookup", {
                      source,
                      attempts: d.attempts,
                      revision: d.result.revision,
                      authorized: !!authorized,
                    });
                  }}
                >
                  <label>
                    {d.attempts === 0
                      ? "First source"
                      : d.attempts === 1
                        ? "Cross-check with another source"
                        : "Third source for conflicting records"}
                    <select name="source" required>
                      {d.sources.map((x: string) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <input required name="authorized" type="checkbox" /> I
                    checked the owner, permitted use and pricing for this single
                    search
                  </label>
                  <button>Run one lookup · reserve $0.05</button>
                </form>
              )}
              <form
                onSubmit={(e) => {
                  const f = form(e);
                  execute("contact", {
                    ...f,
                    verified: !!f.verified,
                    doNotContact: !!f.doNotContact,
                  });
                }}
              >
                <Fields
                  labels={{
                    phone: "Phone",
                    email: "Seller email",
                    source: "First contact source",
                    crossSource: "Second independent contact source",
                    crossEmail: "Email on second source",
                    crossPhone: "Phone on second source",
                    verifiedOn: "Contact cross-check date (30 days)",
                  }}
                  defaults={d.contact}
                />
                <label>
                  <input type="checkbox" name="verified" /> Independently
                  verified
                </label>
                <label>
                  <input type="checkbox" name="doNotContact" /> Do not contact
                </label>
                <button>Save contact</button>
              </form>
            </details>
            <details id="acq-guide-economics">
              <summary>3 · Verify economics and closing</summary>
              <Decision
                status={d.decision}
                save={(values) =>
                  execute("decision", {
                    ...values,
                    revision: d.result.revision,
                  })
                }
              />
              <form
                onSubmit={(e) => {
                  const f = form(e);
                  execute("economics", {
                    ...f,
                    revision: d.result.revision,
                    operatorApproved: !!f.operatorApproved,
                    funds: cents(f.funds),
                    upfront: cents(f.upfront),
                    sellerPrice: cents(f.sellerPrice),
                    buyerOffer: cents(f.buyerOffer),
                    costs: cents(f.costs),
                  });
                }}
              >
                <Fields
                  labels={{
                    sellerPrice: "Seller price USD",
                    buyerOffer: "Written buyer offer USD",
                    costs: "Total costs USD",
                    titleCompany: "Title company",
                    closingDate: "Closing",
                    evidence: "Evidence of offer, price and costs",
                    offerRef: "Parcel-specific written offer",
                    offerOn: "Offer date",
                    offerExpires: "Offer expires",
                    assignmentRef: "Assignment permission evidence",
                    legalRef: "Jurisdiction and disclosure review",
                    proofOfFunds: "Funding evidence",
                    funds: "Cash available at signing USD",
                    upfront: "Deal costs payable upfront USD",
                  }}
                  defaults={{
                    ...deal,
                    funds: dollars(deal.funds),
                    upfront: dollars(deal.upfront),
                    sellerPrice: dollars(deal.sellerPrice ?? facts.ask),
                    buyerOffer: dollars(deal.buyerOffer),
                    costs: dollars(deal.costs ?? facts.costs),
                  }}
                />
                <label>
                  <input type="checkbox" required name="operatorApproved" /> I
                  reviewed the written offer, seller authority, applicable law,
                  disclosures, assignment terms and cash exposure.
                </label>
                <button>Check net and save for review</button>
              </form>
            </details>
            <details id="acq-guide-contract">
              <summary>4 · Seller contract</summary>
              <p>
                {d.delivery || d.draft || "No draft"} ·{" "}
                {d.canSend ? "Delivery configured" : "Sending disabled"}
              </p>
              {d.delivery ? (
                <button onClick={() => execute("delivery")}>
                  Check envelope status
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    const f = form(e);
                    const sending =
                      (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                        "value",
                      ) === "send";
                    execute(sending ? "send" : "draft", {
                      ...f,
                      assignmentApproved: !!f.assignmentApproved,
                      confirmed: !!f.confirmed,
                    });
                  }}
                >
                  <Fields
                    labels={{
                      deposit: "Earnest money USD",
                      inspection: "Diligence days",
                      assignment: "Agreed assignment language",
                      evidence:
                        "Seller interest, authority, disclosures, funding, title and legal review evidence",
                    }}
                    defaults={{ ...d.terms, evidence: d.evidence }}
                    required={[
                      "deposit",
                      "inspection",
                      "assignment",
                      "evidence",
                    ]}
                  />
                  <label>
                    <input type="checkbox" required name="confirmed" /> Verified
                    seller agreement to receive this contract, lawful contact,
                    applicable disclosures and all terms
                  </label>
                  <label>
                    <input name="assignmentApproved" type="checkbox" required />{" "}
                    Verified approved assignment language and deposit funding
                    against this exact draft.
                  </label>
                  <button value="draft">Create unsent DocuSign draft</button>
                  {d.draft && (
                    <>
                      <p>
                        Review the full document in DocuSign. Seller{" "}
                        {d.terms.name} · {d.terms.email} · ${d.terms.price} ·
                        parcel {d.terms.parcel}
                      </p>
                      <Fields
                        labels={{
                          approve: "Enter reviewed envelope ID",
                          recipient: "Confirm exact recipient email",
                        }}
                      />
                      <button disabled={!d.canSend} value="send">
                        Send reviewed contract to seller
                      </button>
                    </>
                  )}
                </form>
              )}
            </details>
            {deal?.stage && <details id="acq-guide-transaction"><summary>Transaction milestones</summary>
              <TransactionEditor deal={deal} onUnauthorized={onUnauthorized} onSaved={() => {
                if (pair) void run(async () => { await open(pair); msg("Transaction rechecked"); });
              }}/>
            </details>}
          </div>
        )}
      </fieldset>
    </section>
  );
}


