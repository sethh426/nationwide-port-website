import React, { useState } from "react";

export type UnconfiguredBuyer = { buyer: string; name: string; revision: string; available: boolean };
const fields = [
  ["state", "State code"], ["town", "Town"], ["zip", "ZIP"], ["flCounty", "Florida DOR county code"],
  ["section", "Allowed units (|)"], ["excludedSections", "Excluded units (|)"],
  ["minAcres", "Minimum acres"], ["maxAcres", "Maximum acres"], ["budget", "Price ceiling USD"],
  ["expires", "Expiration date"], ["notes", "Other restrictions"],
] as const;
export function UnconfiguredBuyers({ rows, save, busy }: {
  rows: UnconfiguredBuyer[]; save: (data: object) => void; busy: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  if (!rows.length) return null;
  return <section aria-label="Buyers without criteria" className="buyer-directory">
    <h3>Buyers without criteria</h3>
    {rows.map(row => <article className="buyer-card" key={row.buyer}>
      <h4>{row.name}</h4>
      {!row.available ? <p>Inactive or contact restricted</p> :
        <button type="button" disabled={busy} onClick={() => setSelected(selected === row.buyer ? null : row.buyer)}>
          {selected === row.buyer ? "Close criteria form" : "Record confirmed criteria"}
        </button>}
      {row.available && selected === row.buyer && <form onSubmit={e => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        const { source, confirmedOn, confirmed, ...rules } = f;
        save({ buyer: row.buyer, revision: row.revision, source, confirmedOn, confirmed: !!confirmed, rules });
      }}>
        <div className="acq-fields">
          {fields.map(([key, label]) => <label key={key}>{label}
            <input name={key} required={["state", "budget"].includes(key)} type={key === "expires" ? "date" : "text"}/>
          </label>)}
          <label>Price limit<select name="strictBudget"><option value="false">Up to</option><option value="true">Below</option></select></label>
          <label>Buyer communication reference<input name="source" required maxLength={1000}/></label>
          <label>Confirmed on<input name="confirmedOn" type="date" required/></label>
        </div>
        <label><input name="confirmed" type="checkbox" required/> The buyer directly confirmed these criteria.</label>
        <button disabled={busy}>Save confirmed criteria to this buyer</button>
      </form>}
    </article>)}
  </section>;
}
