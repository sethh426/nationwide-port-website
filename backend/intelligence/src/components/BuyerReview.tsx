import { BuyerMarketSummary } from "./BuyerMarketSummary";
import React, {useState} from "react";
import type { demandCard } from "../../server/buyer-review";
type Card = ReturnType<typeof demandCard>;
const labels: Record<string, string> = {
  state: "State",
  flCounty: "Florida DOR county",
  town: "Town",
  zip: "ZIP",
  section: "Allowed units (|)",
  excludedSections: "Excluded units (|)",
  minAcres: "Minimum acres",
  maxAcres: "Maximum acres",
  budget: "Ceiling in USD",
  strictBudget: "Strict ceiling",
  expires: "Expires on",
  notes: "Other restrictions",
};
export function BuyerReview({
  rows,
  save,
  embedded = false,
  onFind,
}: {
  rows: Card[];
  save: (data: object) => void;
  embedded?: boolean;
  onFind?: (id: string, index: number, revision: string) => void;
}) {
  const due = rows.filter((x) => x.status !== "Current");
  if (!rows.length) return null;
  return (
    <details className="buyer-review-details" open={embedded || undefined}>
      <summary>
        {embedded ? "Area criteria · " + rows.length + " areas" : "Buyer reconfirmation · " + due.length + " of " + rows.length + " need review"}
      </summary>
      <p>
        Reconfirm each area every 30 days. Pause a row as soon as the buyer
        changes requirements. Record the new terms only after direct
        confirmation.
      </p>
      {rows.map((x) => {
        const key = { buyer: x.buyer, index: x.index, revision: x.revision };
        return (
          <details key={x.buyer + "-" + x.index + "-" + x.revision}>
            <summary>
              {x.name} · {x.rules.town} {x.rules.state} {x.rules.zip} ·{" "}
              {x.status}
            </summary>
            <p>
              Last confirmation {x.confirmedOn || "unknown"} · criteria{" "}
              {x.index + 1}
            </p>
            {x.blockers?.length ? <p>Next · {x.blockers.join(" · ")}</p> : null}
            {x.status === "Current" && onFind && <button type="button"
              onClick={() => onFind(x.buyer, x.index, x.revision)}>Find parcels for this area</button>}
            {["Suppressed", "Inactive"].includes(x.status) && <p>This buyer is unavailable for matching.</p>}
            {!["Suppressed", "Inactive"].includes(x.status) && <>
            {x.status !== "Paused" && (
              <button
                type="button"
                onClick={() => save({ ...key, pause: true })}
              >
                Pause these criteria
              </button>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const { source, confirmedOn, confirmed, ...rules } =
                  Object.fromEntries(new FormData(e.currentTarget));
                save({
                  ...key,
                  source,
                  confirmedOn,
                  confirmed: !!confirmed,
                  rules,
                });
              }}
            >
              <div className="acq-fields">
                {Object.entries(x.rules).map(([key, value]) => (
                  <label key={key}>
                    {labels[key]}
                    {key === "strictBudget" ? (
                      <select name={key} defaultValue={String(value || false)}>
                        <option value="false">Up to</option>
                        <option value="true">Below</option>
                      </select>
                    ) : (
                      <input
                        autoComplete="off"
                        name={key}
                        type={key === "expires" ? "date" : "text"}
                        defaultValue={String(value)}
                        required={key === "state"}
                      />
                    )}
                  </label>
                ))}
                <label>
                  Confirmed on
                  <input name="confirmedOn" type="date" required />
                </label>
                <label>
                  Buyer communication reference
                  <input
                    name="source"
                    autoComplete="off"
                    required
                    maxLength={1000}
                  />
                </label>
              </div>
              <label>
                <input type="checkbox" name="confirmed" required /> The buyer
                confirmed this entire row.
              </label>
              <button>Save confirmed criteria</button>
            </form>
            </>}
          </details>
        );
      })}
    </details>
  );
}


export function BuyerDirectory({ rows, selected, onSelect, onFind, onFindAll, save, busy }: {
  rows: Card[]; selected: string | null; onSelect: (id: string | null) => void;
  onFind: (id: string, index: number, revision: string) => void; onFindAll: () => void; save: (data: object) => void; busy: boolean;
}) {
  const [search, setSearch] = useState("");
  const [needsOnly, setNeedsOnly] = useState(false);
  const groups = new Map<string, Card[]>();
  for (const row of rows) groups.set(row.buyer, [...(groups.get(row.buyer) ?? []), row]);
  const current = rows.filter(r => r.status === "Current").length;
  const due = rows.length - current;
  if (!groups.size) return <div className="buyer-empty">
    <h3>No buyer criteria yet</h3>
    <p>Add a buyer’s requirements to start building a demand list.</p>
  </div>;
  return <section className="buyer-directory" aria-label="Buyer directory">
    <BuyerMarketSummary rows={rows}/>
    <div className="buyer-stats">
      <div><strong>{groups.size}</strong><span>Buyers</span></div>
      <div><strong>{current}</strong><span>Current criteria</span></div>
      <div><strong>{due}</strong><span>Need review</span></div>
    </div>
    <div className="buyer-list-heading"><h3>Buyer directory</h3><p>Select a buyer to see their areas and restrictions.</p></div>
    {current > 0 && <button type="button" className="buyer-primary" disabled={busy} onClick={onFindAll}>
      Find parcels for all current buyers
    </button>}
    <div className="buyer-directory-filters">
      <label>Search buyers<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name or area"/></label>
      <button type="button" aria-pressed={needsOnly} onClick={()=>setNeedsOnly(v=>!v)}>Needs review only</button>
    </div>
    {[...groups.entries()].filter(([, items]) => {
      const query = search.trim().toLowerCase();
      return (!needsOnly || items.some(r=>r.status !== "Current")) &&
        (!query || items.some(r=>[r.name,r.rules.town,r.rules.state,r.rules.zip].join(" ").toLowerCase().includes(query)));
    }).map(([id, items]) => {
      const count = items.filter(r => r.status === "Current").length;
      const active = selected === id;
      return <article className="buyer-card" key={id}>
        <div className="buyer-card-top">
          <div><h4>{items[0].name}</h4><p>{items.length} {items.length === 1 ? "area" : "areas"} · {count} current</p></div>
          <span className={"buyer-badge " + (count === items.length ? "current" : "review")}>
            {count === items.length ? "Current" : count ? "Partly current" : "Needs review"}
          </span>
        </div>
        <div className="buyer-card-actions">
          <button type="button" disabled={busy} aria-expanded={active} onClick={() => onSelect(active ? null : id)}>
            {active ? "Close details" : count < items.length ? "Review criteria" : "View criteria"}
          </button>
          {count > 0 && <button type="button" className={count === items.length ? "buyer-primary" : ""} disabled={busy}
            onClick={() => {
              const current = items.find(r => r.status === "Current")!;
              onFind(id, current.index, current.revision);
            }}>Find matching parcels →</button>}
        </div>
        {active && <BuyerReview rows={items} save={save} onFind={onFind} embedded/>}
      </article>;
    })}
    {![...groups.values()].some(items => {
      const query = search.trim().toLowerCase();
      return (!needsOnly || items.some(r=>r.status !== "Current")) &&
        (!query || items.some(r=>[r.name,r.rules.town,r.rules.state,r.rules.zip].join(" ").toLowerCase().includes(query)));
    }) && <p>No buyers match these filters.</p>}
  </section>;
}
