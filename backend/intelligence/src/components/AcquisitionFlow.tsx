import { Opportunity, SellerEvidence } from "./Opportunity";
import { BuyerReview } from "./BuyerReview";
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
          <input
            name={k}
            pattern={
              ["ask", "sellerPrice", "costs", "buyerOffer", "deposit"].includes(
                k,
              )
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
              ].includes(k)
                ? "date"
                : k === "email"
                  ? "email"
                  : "text"
            }
            required={required.includes(k)}
          />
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
}: {
  onUnauthorized: () => void;
  close: () => void;
}) {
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
    ids: [] as string[],
    all: true,
    filter: "Priority",
    page: 0,
  });
  const [parcelMode, setParcelMode] = useState(false);
  const pending = useRef(false);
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
  useEffect(() => {
    void run(() => load());
    const hide = () => {
      if (document.hidden) close();
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  async function open(row: Pair) {
    const d = await call("detail", {
      seller: row.seller,
      buyer: row.buyer,
      index: row.index,
    });
    setDetail(d);
    select(row);
    setRefresh((x) => x + 1);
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
      await open(pair);
      msg(result.status || result.envelope || "Saved and rechecked");
    });
  }
  const d = detail,
    deal = d?.result.deal ?? {},
    facts = d?.facts ?? {};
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
          setDetail((prev: any) => ({ ...prev, jobs: update.jobs }));
        });
    }, 30000);
    return () => clearInterval(timer);
  }, [pair, detail]);
  return (
    <section className="port-console acq">
      <header>
        <small>ACQUISITIONS</small>
        <h2>{pair ? pair.name : "Buyer to seller"}</h2>
        <button
          disabled={busy}
          onClick={() => (pair ? void run(() => load()) : close())}
        >
          {pair ? "Back to results" : "Close"}
        </button>
        <p role="status">{busy ? "Checking records…" : message}</p>
      </header>
      <fieldset disabled={busy}>
        {!pair && board && (
          <>
            <details open={!board.buyers.length}>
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
                        await load({
                          ids: r.ids,
                          all: false,
                          filter: "Priority",
                          page: 0,
                        });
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
                  {provider.auth} · ${dollars(provider.reservedCents)} of $
                  {dollars(provider.limitCents)}
                  reserved ·{" "}
                  {provider.sources.join(", ") || "No approved sources"}
                </p>
              )}
            </details>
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
                  void run(() =>
                    load({
                      ...scope,
                      all: id === "all",
                      ids: id === "all" ? [] : [id],
                      page: 0,
                    }),
                  );
                }}
              >
                <option value="all">All active buyers</option>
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
            <BuyerReview
              rows={board.confirmations ?? []}
              save={(values) =>
                void run(async () => {
                  await call("reviewDemand", values);
                  await load({ ...scope, page: 0 });
                  msg(
                    "Buyer rules updated. Parcel and seller matches rechecked.",
                  );
                })
              }
            />
            <nav aria-label="Acquisition views" className="parcel-switch">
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
              <ParcelWorkbench
                key={JSON.stringify([
                  scope.ids,
                  scope.all,
                  board.confirmations?.map((x: any) => x.revision),
                ])}
                call={call}
                scope={scope}
                onUnauthorized={onUnauthorized}
                onCreated={async (row, check) => {
                  const seller = row.id,
                    buyer = check.buyer,
                    index = check.index;
                  const data = await call("detail", { seller, buyer, index });
                  setDetail(data);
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
              />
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
          </>
        )}
        {pair && d && (
          <div key={refresh}>
            <p>
              {pair.buyerName} · {pair.property}
            </p>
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
            <Opportunity item={d.result.opportunity} />
            <Reasons item={d.result} />
            <SellerEvidence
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
            {!d.result.reviewed && (
              <p>
                Before owner lookup or contract preparation, record your
                diligence for this buyer in step 1.
              </p>
            )}
            <details open={!facts.source || !d.result.reviewed}>
              <summary>1 · Parcel and ownership</summary>
              <form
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
                      ask: cents(f.ask),
                      costs: cents(f.costs),
                      offMarket: !!f.offMarket,
                      owner: !!f.owner,
                    },
                  });
                }}
              >
                <Fields
                  labels={{
                    state: "State code",
                    flCounty: "Florida DOR county code",
                    town: "Town",
                    zip: "ZIP",
                    section: "Section",
                    apn: "Parcel ID",
                    acres: "Acres",
                    ask: "Seller price USD",
                    costs: "Costs USD",
                    source: "Parcel source and date",
                    listingSource:
                      "Listing search or direct confirmation reference",
                    listingOn: "Off-market check date (7 days)",
                    ownerRecord: "Recorded owner name",
                    ownerSource: "First ownership record",
                    ownerCrossRecord: "Name on independent record",
                    ownerCrossSource: "Second ownership record",
                    ownerOn: "Ownership cross-check date (30 days)",
                  }}
                  defaults={{
                    ...facts,
                    ask: dollars(facts.ask),
                    costs: dollars(facts.costs),
                  }}
                  required={["state", "apn", "acres", "source"]}
                />
                <label>
                  Latest direct seller response
                  <select
                    name="position"
                    defaultValue={facts.intent?.position ?? ""}
                  >
                    <option value="">Unknown</option>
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
                  Only use a direct response for this parcel and any quoted
                  price. Leave the price blank if the owner has not quoted one.
                  Record opt-outs in Contact research.
                </p>
                <label>
                  <input
                    name="owner"
                    type="checkbox"
                    defaultChecked={facts.owner}
                  />{" "}
                  Ownership verified
                </label>
                <label>
                  <input
                    name="offMarket"
                    type="checkbox"
                    defaultChecked={facts.offMarket}
                  />{" "}
                  Off-market verified
                </label>
                <button>Save facts</button>
              </form>
              <form
                onSubmit={(e) => {
                  const f = form(e);
                  execute("qualify", {
                    evidence: f.evidence,
                    confirmed: !!f.confirmed,
                  });
                }}
              >
                <Fields
                  labels={{ evidence: "Qualification evidence" }}
                  required={["evidence"]}
                />
                <label>
                  <input required type="checkbox" name="confirmed" /> Checked
                  buyer restrictions, buildability, access, hazards, valuation
                  and seller eligibility
                </label>
                <button>Record qualification</button>
              </form>
            </details>
            <details>
              <summary>2 · Contact research</summary>
              {d.jobs.map((j: any) => (
                <article key={j.id}>
                  {j.source} · {j.status} ·{" "}
                  {j.numbers
                    .map((n: string) => "••• " + n.slice(-4))
                    .join(", ")}
                  {!j.clean && (
                    <button onClick={() => execute("poll", { id: j.id })}>
                      Check results and clean up
                    </button>
                  )}
                  {j.numbers.length > 0 && (
                    <details>
                      <summary>Review unverified candidates</summary>
                      {j.numbers.join(", ")}
                    </details>
                  )}
                </article>
              ))}
              <form
                onSubmit={(e) => {
                  const { authorized, source, ...owner } = form(e);
                  execute("lookup", {
                    owner,
                    source,
                    authorized: !!authorized,
                  });
                }}
              >
                <Fields
                  labels={{
                    firstName: "First name",
                    lastName: "Last name",
                    city: "Mailing city",
                    state: "Mailing state",
                  }}
                  required={["firstName", "lastName", "city", "state"]}
                />
                <select name="source">
                  {d.sources.map((x: string) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <label>
                  <input required name="authorized" type="checkbox" /> Verified
                  owner identity and permitted commercial use
                </label>
                <button disabled={!d.sources.length}>
                  Run lookup · reserve $0.05
                </button>
              </form>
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
            <details>
              <summary>3 · Verify economics and closing</summary>
              <form
                onSubmit={(e) => {
                  const f = form(e);
                  execute("economics", {
                    ...f,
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
                  }}
                  defaults={{
                    ...deal,
                    sellerPrice: dollars(deal.sellerPrice ?? facts.ask),
                    buyerOffer: dollars(deal.buyerOffer),
                    costs: dollars(deal.costs ?? facts.costs),
                  }}
                />
                <button>Check net and save for review</button>
              </form>
            </details>
            <details>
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
          </div>
        )}
      </fieldset>
    </section>
  );
}
