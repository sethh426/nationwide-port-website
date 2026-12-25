import {
  dateValid,
  demandState,
  today,
  type Proof,
} from "./evidence-policy.js";
import { validateBuyer } from "./buyer-intelligence.js";
import { Hold } from "./lookup.js";
export const columns =
  "name,email,phone,source,state,town,minAcres,maxAcres,budget,demandConfirmed,doNotContact,notes,zip,section,excludedSections,strictBudget,expires,flCounty,confirmedOn";
const lower = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export function parseBuyers(csv: string) {
  if (typeof csv !== "string" || !csv.trim() || csv.length > 30000)
    throw new Hold("Choose a CSV under 30 KB");
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false,
    closed = false;
  csv = csv.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (quoted) {
      if (c === '"') {
        if (csv[i + 1] === '"') {
          field += c;
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else field += c;
      continue;
    }
    if (c === "," || c === "\n") {
      row.push(field.trim());
      field = "";
      closed = false;
      if (c === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
      continue;
    }
    if (closed || (c === '"' && field)) throw new Hold("Invalid CSV quoting");
    if (c === '"') quoted = true;
    else field += c;
  }
  const h = rows.shift() ?? [];
  if (
    quoted ||
    !rows.length ||
    rows.length > 100 ||
    h.length !== new Set(h).size ||
    h.some((k) => !columns.split(",").includes(k)) ||
    !["name", "state", "source"].every((k) => h.includes(k))
  )
    throw new Hold("Use the template headers and 1–100 complete rows");
  return rows.map((r, i) => {
    try {
      if (r.length !== h.length) throw Error();
      const v: Record<string, string> = Object.fromEntries(
        columns.split(",").map((k) => [k, r[h.indexOf(k)] ?? ""]),
      );
      const flag = (k: string) => {
        if (!/^(true|false)?$/i.test(v[k])) throw Error();
        return v[k].toLowerCase() === "true";
      };
      const num = (k: string) => {
        if (!v[k]) return null;
        if (!/^\d+(\.\d{1,5})?$/.test(v[k])) throw Error();
        return Number(v[k]);
      };
      if (
        (v.confirmedOn &&
          (!dateValid(v.confirmedOn) ||
            v.confirmedOn > today() ||
            !flag("demandConfirmed"))) ||
        (v.zip && !/^\d{5}$/.test(v.zip)) ||
        (v.expires &&
          (!/^\d{4}-\d\d-\d\d$/.test(v.expires) ||
            new Date(v.expires).toISOString().slice(0, 10) !== v.expires)) ||
        (v.flCounty &&
          (v.state.toUpperCase() !== "FL" ||
            !/^(1[1-9]|[2-6]\d|7[0-7])$/.test(v.flCounty))) ||
        [v.section, v.excludedSections].some(
          (list) => list && list.split("|").some((token) => !token.trim()),
        ) ||
        v.section.length > 120 ||
        v.excludedSections.length > 500 ||
        (v.budget && !/^\d+(\.\d{1,2})?$/.test(v.budget))
      )
        throw Error();
      const b = validateBuyer({
        ...v,
        minAcres: num("minAcres"),
        maxAcres: num("maxAcres"),
        budget: num("budget"),
        demandConfirmed: flag("demandConfirmed"),
        doNotContact: flag("doNotContact"),
      });
      return {
        ...b,
        zip: v.zip,
        section: v.section,
        excludedSections: v.excludedSections,
        strictBudget: flag("strictBudget"),
        expires: v.expires,
        ...(v.confirmedOn ? { confirmedOn: v.confirmedOn } : {}),
        ...(v.flCounty ? { flCounty: v.flCounty } : {}),
      };
    } catch {
      throw new Hold("Check buyer row " + (i + 2));
    }
  });
}
export type Buyer = ReturnType<typeof parseBuyers>[number];
export type Facts = Proof & {
  mailing?: import("./owner-identity.js").Mailing;
  intent?: import("./opportunities.js").Intent;
  state: string;
  town: string;
  flCounty?: string;
  section: string;
  zip: string;
  acres: number | null;
  apn: string;
  offMarket: boolean;
  owner: boolean;
  source: string;
  checked: string;
  parcelOn?: string;
  county?: string;
  target?: number;
  reserve?: number;
  costOn?: string;
  costSource?: string;
  ask?: number;
  costs?: number;
};
// A numeric unit is often recorded as "10", "Unit 10" or "Unit #010".
// Do not equate other identifiers (e.g. "Block 10") or use substrings.
function sectionKey(label: string) {
  const key = lower(label);
  return /^(?:unit\s*#?\s*)?0*(\d+)$/.exec(key)?.[1] ?? key;
}

export function screenPhysical(b: Buyer, p: Facts) {
  const reasons: string[] = [],
    needs: string[] = [],
    reject: string[] = [];
  const check = (key: string, want: string, actual: string) => {
    if (want) {
      if (!actual) needs.push("Verify " + key);
      else if (lower(want) !== lower(actual))
        reject.push(key + " " + actual + " outside " + want);
      else reasons.push(key + " " + actual);
    }
  };
  const state = demandState(b);
  if (state === "Suppressed") reject.push("Suppressed buyer");
  if (state === "Expired") reject.push("Expired criteria");
  if (state === "Paused" || state === "Reconfirm")
    needs.push("Reconfirm buyer criteria within 30 days");
  check("State", b.state, p.state);
  check("FL DOR county", b.flCounty ?? "", p.flCounty ?? "");
  check("Town", b.town, p.town);
  check("ZIP", b.zip, p.zip);
  if (b.section) {
    if (!p.section) needs.push("Verify section");
    else if (
      !b.section.split("|").map(sectionKey).includes(sectionKey(p.section))
    )
      reject.push("Section " + p.section + " outside " + b.section);
    else reasons.push("Section " + p.section);
  }
  if (b.excludedSections) {
    if (!p.section) needs.push("Check section exclusions");
    else if (
      b.excludedSections
        .split("|")
        .map(sectionKey)
        .includes(sectionKey(p.section))
    )
      reject.push("Excluded section " + p.section);
    else reasons.push("Outside excluded sections");
  }
  if (!p.apn) needs.push("Verify parcel ID");
  if (!p.acres || !Number.isFinite(p.acres) || p.acres <= 0)
    needs.push("Verify acreage");
  else if (
    (b.minAcres != null && p.acres < b.minAcres) ||
    (b.maxAcres != null && p.acres > b.maxAcres)
  )
    reject.push(Number(p.acres.toFixed(5)) + " acres outside range");
  else
    reasons.push(
      Number(p.acres.toFixed(5)) +
        " acres · " +
        (b.minAcres ?? "no minimum") +
        " to " +
        (b.maxAcres ?? "no maximum"),
    );
  return { reasons, needs, reject };
}

export function match(
  b: Buyer,
  p: Facts,
  d?: {
    sellerPrice: number | null;
    costs: number | null;
    buyerOffer: number | null;
    potentialNet: number | null;
    stage: string;
  },
) {
  const { reasons, needs, reject } = screenPhysical(b, p);
  if (!p.offMarket) needs.push("Verify off-market status");
  else reasons.push("Off-market check recorded");
  if (!p.owner) needs.push("Verify ownership");
  if (
    !p.source ||
    !Number.isFinite(Date.parse(p.checked)) ||
    Date.now() - Date.parse(p.checked) > 30 * 86400000 ||
    Date.parse(p.checked) > Date.now()
  )
    needs.push("Refresh parcel evidence");
  if (!b.budget) needs.push("Obtain buyer ceiling");
  const cap = b.budget ? Math.round(b.budget * 100) : 0;
  const price = d?.sellerPrice ?? p.ask,
    expenses = d?.costs ?? p.costs;
  if (!price || expenses == null) needs.push("Record seller price and costs");
  else if (cap) {
    const basis = price + expenses;
    if (basis >= cap - (b.strictBudget ? 1 : 0))
      reject.push("No positive spread below ceiling");
    else
      reasons.push(
        "$" +
          basis / 100 +
          " basis below " +
          (b.strictBudget ? "exclusive " : "") +
          "$" +
          b.budget +
          " ceiling",
      );
  }
  if (d?.buyerOffer != null) {
    if (cap && (d.buyerOffer > cap || (b.strictBudget && d.buyerOffer === cap)))
      reject.push("Offer conflicts with ceiling");
    if (d.sellerPrice != null && d.costs != null) {
      const net = d.buyerOffer - d.sellerPrice - d.costs;
      if (net <= 0) reject.push("Nonpositive net");
      else
        reasons.push(
          "Recorded offer less price and costs leaves $" + net / 100,
        );
    }
  } else reasons.push("Budget screen only · no buyer offer");
  if (
    d &&
    [
      "cancelled",
      "closed",
      "under_contract",
      "title_review",
      "closing_scheduled",
    ].includes(d.stage)
  )
    reject.push("Transaction already " + d.stage);
  if (b.notes) needs.push("Review additional buyer notes");
  return {
    reasons,
    needs,
    reject,
    status: reject.length ? "Excluded" : needs.length ? "Review" : "Matched",
  };
}
