import React, { useState } from "react";
import { checks, siteKeys } from "../../shared/site-fields.js";

type Row = {
  key: string; value: string; sourceUrl: string; checkedOn: string; note: string;
  status: string; outcome: string; reviewed: boolean;
};
const options = [
  ...siteKeys.map(k => "site:" + k),
  ...checks.map(k => "check:" + k),
];
const blank = (): Row => ({
  key: "", value: "", sourceUrl: "", checkedOn: "", note: "",
  status: "reported", outcome: "concern", reviewed: false,
});
function label(key: string) {
  return key.replace("site:", "Site · ").replace("check:", "Finding · ")
    .replace(/([a-z])([A-Z])/g, "$1 $2");
}
function initial(record: any): Row[] {
  return (record?.rows ?? []).map((r: any) => ({
    ...blank(), ...r,
    value: typeof r.value === "string" ? r.value : r.value === undefined ? "" : JSON.stringify(r.value),
  }));
}
function valueFor(row: Row) {
  const key = row.key.slice(5);
  if (["water", "sewer"].includes(key)) return row.value;
  try { return JSON.parse(row.value); }
  catch { throw Error("Enter a valid value for " + label(row.key)); }
}
function hint(key: string) {
  const k = key.slice(5);
  if (k === "allowedUses") return '["residential"]';
  if (k === "setbacksFt") return '{"front":20,"rear":20,"left":10,"right":10}';
  if (["water", "sewer"].includes(k)) return "available or unavailable";
  if (["rectangularLot", "legalAccess", "physicalAccess", "septicApproval", "environmentalRestriction"].includes(k)) return "true or false";
  return "Number in square feet or feet";
}
export function SiteEvidence({ record, eventId, revision, save }: {
  record: any; eventId: string | null; revision: string; save: (v: any) => void;
}) {
  const [rows, setRows] = useState<Row[]>(() => initial(record));
  const [use, setUse] = useState(record?.proposedUse ?? "");
  const [apn, setApn] = useState(record?.apn ?? "");
  const [county, setCounty] = useState(record?.county ?? "");
  const [error, setError] = useState("");
  function resetReviews() {
    setRows(old => old.map(r => ({ ...r, reviewed: false })));
  }
  function update(i: number, patch: Partial<Row>) {
    setRows(old => old.map((r, n) => n === i ? { ...r, ...patch, reviewed: patch.reviewed ?? false } : r));
  }
  return <form onSubmit={e => {
    e.preventDefault();
    try {
      const evidence = rows.map(r => r.key.startsWith("site:")
        ? { key: r.key, value: valueFor(r), sourceUrl: r.sourceUrl, checkedOn: r.checkedOn, note: r.note, reviewed: r.reviewed }
        : { key: r.key, status: r.status, outcome: r.outcome, sourceUrl: r.sourceUrl, checkedOn: r.checkedOn, note: r.note, reviewed: r.reviewed });
      setError("");
      save({ revision, expected: eventId, record: { proposedUse: use, apn, county, rows: evidence } });
    } catch (e) { setError(e instanceof Error ? e.message : "Check evidence values"); }
  }}>
    <p>Record only findings supported by documents for this parcel. Verified means you reviewed the underlying evidence. Missing findings stay on hold.</p>
    <div className="acq-fields">
      <label>Proposed use<input required value={use} onChange={e => { setUse(e.target.value); resetReviews(); }} placeholder="residential" /></label>
      <label>Documented APN<input value={apn} onChange={e => { setApn(e.target.value); resetReviews(); }} /></label>
      <label>Documented county<input value={county} onChange={e => { setCounty(e.target.value); resetReviews(); }} /></label>
    </div>
    {rows.map((r, i) => <fieldset key={i}>
      <legend>Evidence {i + 1}</legend>
      <div className="acq-fields">
        <label>Field<select required value={r.key} onChange={e => update(i, { ...blank(), key: e.target.value })}>
          <option value="">Choose field</option>
          {options.map(k => <option key={k} value={k} disabled={k !== r.key && rows.some(x => x.key === k)}>{label(k)}</option>)}
        </select></label>
        {r.key.startsWith("site:") ? <label>Value<input required value={r.value} placeholder={hint(r.key)} onChange={e => update(i, { value: e.target.value })} /><small>{hint(r.key)}</small></label> :
          r.key.startsWith("check:") && <>
            <label>Evidence level<select value={r.status} onChange={e => update(i, { status: e.target.value })}>
              <option value="reported">Reported</option><option value="preliminary">Preliminary</option><option value="verified">Verified from source</option>
            </select></label>
            <label>Outcome<select value={r.outcome} onChange={e => update(i, { outcome: e.target.value })}>
              <option value="concern">Concern</option><option value="fail">Fail</option><option value="pass">Pass</option>
            </select></label>
          </>}
        <label>HTTPS document or source URL<input required type="url" value={r.sourceUrl} onChange={e => update(i, { sourceUrl: e.target.value })} /></label>
        <label>Date checked<input required type="date" value={r.checkedOn} onChange={e => update(i, { checkedOn: e.target.value })} /></label>
        <label>Finding and document reference<input required value={r.note} maxLength={1000} onChange={e => update(i, { note: e.target.value })} /></label>
      </div>
      <label><input type="checkbox" required checked={r.reviewed} onChange={e => update(i, { reviewed: e.target.checked })} /> I checked this source for this parcel</label>
      <button type="button" onClick={() => setRows(old => old.filter((_, n) => n !== i))}>Remove finding</button>
    </fieldset>)}
    <button type="button" disabled={rows.length >= options.length} onClick={() => setRows(old => [...old, blank()])}>Add evidence</button>
    <button disabled={!rows.length}>Save site evidence</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}
