import { BUYER_TEXT_BYTES, BUYER_TOKEN_LIMIT, countBuyerTokens, TOKENIZER_REVISION } from "./buyer-tokenizer.js";

export class BuyerTextError extends Error {}
type Area = { label: string; town: string; county: string; code: string; pattern: RegExp; qualifier?: RegExp };
// Florida DOR CO_NO values, 2024 NAL/SDF/NAP guide, field 1.
const areas: Area[] = [
  { label: "Crystal Manor", town: "Crystal River", county: "Citrus", code: "19", pattern: /\bcrystal manor\b/i },
  { label: "Pine Ridge", town: "Pine Ridge", county: "Citrus", code: "19", pattern: /\bpine ridge\b/i },
  { label: "Port LaBelle · Hendry", town: "Port LaBelle", county: "Hendry", code: "36", pattern: /\bport\s+la\s*bell?e\b/i, qualifier: /\bhendry\b/i },
  { label: "Port LaBelle · Glades", town: "Port LaBelle", county: "Glades", code: "32", pattern: /\bport\s+la\s*bell?e\b/i, qualifier: /\bglades\b/i },
  { label: "Spring Hill", town: "Spring Hill", county: "Hernando", code: "37", pattern: /\bspring hill\b/i },
  { label: "Royal Highlands", town: "Royal Highlands", county: "Hernando", code: "37", pattern: /\broyal highlands\b/i },
  { label: "Port St. Lucie", town: "Port St. Lucie", county: "Saint Lucie", code: "66", pattern: /\bport\s+(?:st\.?|saint)\s+lucie\b/i },
  { label: "Palm Coast", town: "Palm Coast", county: "Flagler", code: "28", pattern: /\bpalm coast\b/i },
  { label: "Cape Coral north", town: "Cape Coral", county: "Lee", code: "46", pattern: /\bcape coral\b/i, qualifier: /\bnorth(?:\s+of)?\b/i },
  { label: "Cape Coral south", town: "Cape Coral", county: "Lee", code: "46", pattern: /\bcape coral\b/i, qualifier: /\bsouth(?:\s+of)?\b/i },
  { label: "Lehigh Acres", town: "Lehigh Acres", county: "Lee", code: "46", pattern: /\blehigh acres\b/i },
  { label: "Port Charlotte", town: "Port Charlotte", county: "Charlotte", code: "18", pattern: /\bport charlotte\b/i },
  { label: "Englewood", town: "Englewood", county: "Charlotte", code: "18", pattern: /\benglewood\b/i },
  { label: "Gulf Cove", town: "Gulf Cove", county: "Charlotte", code: "18", pattern: /\bgulf cove\b/i },
];
function detect(text: string) {
  return areas.filter(a => a.pattern.test(text) && (!a.qualifier || a.qualifier.test(text)));
}
function hasAmbiguousArea(text: string) {
  return (/\bport\s+la\s*bell?e\b/i.test(text) && !/\b(?:hendry|glades)\b/i.test(text)) ||
    (/\bcape coral\b/i.test(text) && !/\b(?:north|south)\b/i.test(text));
}
export type BuyerTextDraft = {
  area: string; town: string; state: string; flCounty: string; zip: string;
  minAcres: string; maxAcres: string; budget: string; strictBudget: boolean;
  section: string; excludedSections: string; notes: string; issues: string[]; blocked: boolean; tierLabel?: string;
};
const pricePattern = /\$\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?\b/gi;
function pricesIn(text: string) {
  return [...text.matchAll(pricePattern)].map(m => ({
    value: Number(m[1].replaceAll(",", "")) * (m[2] ? 1000 : 1),
    index: m.index!, end: m.index! + m[0].length,
  }));
}
function ceiling(text: string, price: ReturnType<typeof pricesIn>[number]) {
  const before = text.slice(Math.max(0, price.index - 50), price.index);
  const explicit = /(?:\b(?:under|below|less than|up to|at most|max(?:imum)?(?: price)?|budget|ceiling|cap)\s*(?:of|is|:|=)?\s*|[<≤]\s*)$/i.test(before);
  return { explicit, strict: /(?:\b(?:under|below|less than)\s*|<\s*)$/i.test(before) };
}
function allowedUnits(text: string) {
  const match = /\bunits?\s*#?\s*(\d+(?:\s*,\s*\d+)*(?:\s*,?\s*(?:and|&)\s*\d+)?)/i.exec(text);
  if (!match) return "";
  const before = text.slice(Math.max(0, match.index - 45), match.index);
  const after = text.slice(match.index + match[0].length, match.index + match[0].length + 20);
  if (!/\bonly\b/i.test(before) && !/^\s*(?:only|are the only)\b/i.test(after)) return "";
  return [...match[1].matchAll(/\d+/g)].map(m => m[0]).join("|");
}
function extract(text: string, area: Area): BuyerTextDraft {
  const issues: string[] = [];
  if (Buffer.byteLength(text, "utf8") > 2000 || text.length > 2000)
    throw new BuyerTextError("Split each area into under 2,000 characters.");
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))
    throw new BuyerTextError("Remove control characters from the text.");
  if (/\b(?:do not contact|don.t contact|stop contacting|unsubscribe|opt[ -]?out)\b/i.test(text))
    throw new BuyerTextError("Record this opt-out in contact management before importing criteria.");
  if (/\b(?:Tennessee|Indiana|Georgia|Texas|Ohio|Michigan|Alabama|California|Arizona|Virginia|Carolina|New York|New Jersey|Pennsylvania|Mississippi|Louisiana|Arkansas|Kentucky|Illinois|Missouri|Wisconsin|Minnesota|Iowa|Kansas|Oklahoma|Colorado|Nevada|Utah|Oregon|Washington|Idaho|Montana|Wyoming|Nebraska|Dakota|Maine|Vermont|Massachusetts|Connecticut|Delaware|Maryland|Hawaii|Alaska|New Mexico)\b/i.test(text))
    throw new BuyerTextError("This entry names a non-Florida state. Use the buyer CSV workflow.");
  let countyCode = area.code;
  if (area.label === "Englewood") {
    const charlotte = /\bcharlotte(?: county)?\b/i.test(text), sarasota = /\bsarasota\b/i.test(text);
    if (charlotte === sarasota)
      throw new BuyerTextError("Specify Charlotte or Sarasota County for Englewood.");
    countyCode = sarasota ? "68" : "18";
  }
  const prices = pricesIn(text);
  const unique = [...new Set(prices.map(p => p.value))];
  let budget = "", strictBudget = false;
  if (unique.length === 1 && unique[0] > 0 && unique[0] <= 1e9) {
    const cap = ceiling(text, prices[0]);
    if (cap.explicit) { budget = String(unique[0]); strictBudget = cap.strict; }
    else issues.push("Confirm whether the price is the buyer's ceiling.");
  } else if (unique.length > 1) {
    issues.push("Multiple prices or tiers. Separate the price conditions before confirming.");
  } else issues.push("No explicit dollar ceiling found.");

  let minAcres = "", maxAcres = "";
  const range = /\b(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*acres?\b/i.exec(text);
  const minimum = /(?:\b(?:minimum(?:\s+lot(?:\s+size)?)?|at least)|≥|>=)\s*(\d+(?:\.\d+)?)\s*acres?\b/i.exec(text)
    ?? /\b(\d+(?:\.\d+)?)\s*\+\s*acres?\b/i.exec(text);
  const sqft = /(?:\b(?:minimum(?:\s+lot(?:\s+size)?)?|at least)|≥|>=)\s*(\d[\d,]*)\s*(?:sq\.?\s*ft|square feet)\b/i.exec(text);
  if (range) { minAcres = range[1]; maxAcres = range[2]; }
  else if (minimum) minAcres = minimum[1];
  else if (/\b(\d+(?:\.\d+)?)\s*[-–]\s*acre(?:s)?\b/i.test(text)) {
    const exact = /\b(\d+(?:\.\d+)?)\s*[-–]\s*acre(?:s)?\b/i.exec(text)!;
    minAcres = exact[1]; maxAcres = exact[1];
    issues.push("Verify whether the stated lot size is exact or a minimum.");
  }
  else if (sqft) {
    // Round minimum acreage upward to the import precision so the minimum is never weakened.
    minAcres = String(Math.ceil(Number(sqft[1].replaceAll(",", "")) / 43560 * 100000) / 100000);
  }
  else if (/\b\d+(?:\.\d+)?\s*acres?\b|\b[\d,]+\s*(?:sq\.?\s*ft|square feet)\b/i.test(text))
    issues.push("Confirm the lot-size limits.");
  if (minAcres && (!Number.isFinite(+minAcres) || +minAcres <= 0 || +minAcres > 1000) ||
      maxAcres && (+maxAcres < +minAcres || +maxAcres > 1000))
    issues.push("Check the acreage range.");

  const zips = [...new Set([...text.matchAll(/\b(?:32|33|34)\d{3}\b/g)]
    .filter(m => !prices.some(p => m.index! >= p.index && m.index! < p.end) &&
      !/^\s*(?:sq\.?\s*ft|square feet)\b/i.test(text.slice(m.index! + 5)))
    .map(m => m[0]))];
  const zip = zips.length === 1 ? zips[0] : "";
  if (zips.length > 1) issues.push("Review ZIP-specific boundaries.");
  if (!zips.length && /\b(?:zip|postal)\b/i.test(text)) issues.push("Check the ZIP codes.");
  const section = allowedUnits(text);
  if (/\b(?:only|except|excluding|section|unit|north of|south of|east of|west of|hoa|wetlands|species|canal|seawall|paved|septic|utility|utilities|off.market|certain|single lots?|rectangular|rectangle|parcel id|city limits|deed restrictions?)\b/i.test(text))
    issues.push("Verify the geographic and property restrictions in the original text.");
  if (/\b(?:maybe|unsure|uncertain|not sure|tbd|approximately)\b/i.test(text))
    issues.push("The source contains uncertainty.");
  const otherState = /,\s*(AL|AZ|AR|CA|CO|CT|DE|GA|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/.test(text);
  if (otherState) throw new BuyerTextError("This entry names a non-Florida state. Use the buyer CSV workflow.");
  const blocked = !budget || issues.some(x => /Multiple prices|lot-size|acreage|ZIP|uncertainty/.test(x));
  return { area: area.label, town: area.town, state: "FL", flCounty: countyCode, zip,
    minAcres, maxAcres, budget, strictBudget, section, excludedSections: "", notes: text, issues, blocked };
}
// Split only explicit, individually priced conditions. Unrecognized tiers remain on hold.
function expandTiers(text: string, area: Area, base: BuyerTextDraft): BuyerTextDraft[] {
  const prices = pricesIn(text);
  if (new Set(prices.map(p => p.value)).size < 2) return [base];
  const clauses = text.split(/;|\s+\/\s+|\s+or\s+(?=\$|(?:un)?paved\b|(?:city|well|north)\b|\d+(?:\.\d+)?\s*(?:\+|acres?\b))/i)
    .filter(c => pricesIn(c).length);
  if (clauses.length !== prices.length || clauses.some(c => pricesIn(c).length !== 1)) return [base];
  const parsed = clauses.map(clause => {
    const price = pricesIn(clause)[0], cap = ceiling(clause, price);
    const range = /\b(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*acres?\b/i.exec(clause);
    const plus = /\b(\d+(?:\.\d+)?)\s*(?:\+\s*acres?|acres?\s+or more|or more\s+acres?)\b/i.exec(clause);
    const condition = /\b(unpaved|paved|well (?:and|&) septic|north 1 west|city water (?:and|&) sewer)\b/i.exec(clause);
    if (!cap.explicit || price.value <= 0 || price.value > 1e9 || (!range && !plus && !condition)) return null;
    const min = range?.[1] ?? plus?.[1] ?? base.minAcres;
    const max = range?.[2] ?? (plus ? "" : base.maxAcres);
    if (min && (+min <= 0 || +min > 1000) || max && (+max < +min || +max > 1000)) return null;
    return { budget: String(price.value), strictBudget: cap.strict, minAcres: min, maxAcres: max,
      tierLabel: range ? range[1] + "–" + range[2] + " acres" : plus ? plus[1] + "+ acres" : condition![1] };
  });
  if (parsed.some(x => !x) || new Set(parsed.map(x => x?.tierLabel.toLowerCase())).size !== parsed.length) return [base];
  return parsed.map(tier => ({ ...base, ...tier!,
    blocked: base.issues.some(x => /lot-size|acreage|uncertainty|Check the ZIP/.test(x)),
    issues: [...base.issues.filter(x => !x.startsWith("Multiple prices")), "Verify this tier's conditions and all restrictions."],
    notes: ("Selected tier: " + tier!.tierLabel + "\nSource: " + text),
  }));
}
export function previewBuyerText(input: unknown) {
  if (typeof input !== "string" || !input.trim() || Buffer.byteLength(input, "utf8") > BUYER_TEXT_BYTES)
    throw new BuyerTextError("Paste buyer criteria under 12 KB.");
  const text = input.trim(), tokenCount = countBuyerTokens(text);
  if (/\b(?:do not contact|don.t contact|stop contacting|unsubscribe|opt[ -]?out)\b/i.test(text))
    throw new BuyerTextError("Record this opt-out in contact management before importing criteria.");
  if (tokenCount > BUYER_TOKEN_LIMIT) throw new BuyerTextError("Text exceeds the 4,096-token limit. Split it into smaller entries.");
  // Accept pasted bullets and numbered lists, including bullets on the same line.
  const normalized = text.replace(/(?:^|\s)[•●▪‣]\s+(?=\S)/g, "\n")
    .replace(/^\s*·\s+/gm, "")
    .replace(/\s+·\s+(?=(?:crystal manor|pine ridge|port la\s*bell?e|spring hill|royal highlands|port (?:st|saint|charlotte)|palm coast|cape coral|lehigh acres|englewood|gulf cove)\b)/gi, "\n")
    .replace(/^\s*(?:[-*]|\d+[.)])\s+/gm, "");
  const groups: { text: string; area: Area; combined?: boolean; original?: string }[] = [];
  const shared: string[] = [];
  let sharedSection = false;
  for (const line of normalized.split(/\r?\n/).map(x => x.trim()).filter(Boolean)) {
    if (/^(?:general notes|general requirements|global requirements|all areas)\s*[:–—-]?/i.test(line)) {
      sharedSection = true; shared.push(line); continue;
    }
    if (sharedSection) { shared.push(line); continue; }
    const found = detect(line);
    if (found.length > 1 && found.every(a => ["Port Charlotte", "Englewood", "Gulf Cove"].includes(a.label)) &&
        line.includes(":") && /\bcharlotte county\b/i.test(line) && !/\bsarasota county\b/i.test(line)) {
      const body = line.slice(line.indexOf(":") + 1).trim();
      for (const area of found) groups.push({ text: area.label + ", Charlotte County: " + body, area, combined: true, original: line });
      continue;
    }
    if (found.length > 1 || hasAmbiguousArea(line)) {
      if (!groups.length && /^(?:official|area.specific|hendry.side note)/i.test(line)) { shared.push(line); continue; }
      throw new BuyerTextError("Specify one area per bullet, including Hendry/Glades or Cape Coral north/south.");
    }
    if (found.length) groups.push({ text: line, area: found[0] });
    else if (groups.length) groups[groups.length - 1].text += "\n" + line;
    else if (!/^(?:official buyer criteria|area.specific requirements)\b/i.test(line)) shared.push(line);
    if (groups.length > 20) throw new BuyerTextError("Use at most 20 area entries.");
  }
  if (!groups.length) throw new BuyerTextError("No supported Florida area found. Use the buyer CSV workflow for other areas.");
  const drafts = groups.flatMap(g => {
    if (detect(g.text).length !== 1 || hasAmbiguousArea(g.text))
      throw new BuyerTextError("Keep each area and its restrictions in a separate entry.");
    const applicable = shared.filter(line => !/^hendry.side note/i.test(line) || g.area.county === "Hendry");
    const source = [g.text, ...applicable].join("\n");
    // Extract numeric values from this area's text only. Shared rules stay visible for review.
    const base = extract(g.text, g.area);
    if (!base.section && g.area.county === "Hendry") {
      base.section = allowedUnits(applicable.join(" "));
    }
    let rows = expandTiers(g.text, g.area, base);
    const zipList = [...new Set([...g.text.matchAll(/\b(?:32|33|34)\d{3}\b/g)]
      .filter(m => !pricesIn(g.text).some(p => m.index! >= p.index && m.index! < p.end)).map(m => m[0]))];
    if (g.combined) {
      rows = rows.map(row => ({ ...row, zip: "", blocked: true,
        issues: [...row.issues, "Confirm the ZIPs and boundaries for this town from the combined source."] }));
    } else if (zipList.length > 1 && rows.length === 1 && !/\b(?:north|south|east|west)(?:ern)?\s+(?:of|half|portion|part)\b/i.test(g.text)) {
      rows = zipList.map(zip => ({ ...base, zip, issues: base.issues.filter(x => x !== "Review ZIP-specific boundaries.") }));
    } else if (zipList.length > 1) {
      rows = rows.map(row => ({ ...row, blocked: true, issues: [...row.issues, "Separate ZIP-specific boundaries before confirming."] }));
    }
    return rows.map(row => {
      const notes = g.combined ? [row.tierLabel ? "Selected tier: " + row.tierLabel : "", "Town: " + g.area.label, "Source: " + g.original, ...applicable].filter(Boolean).join("\n")
        : row.tierLabel ? [row.notes, ...applicable].join("\n") : source;
      if (notes.length > 2000) throw new BuyerTextError("An area and its shared notes exceed 2,000 characters. Split the entry.");
      return { ...row, notes, issues: applicable.length ? [...row.issues, "Review shared notes for this area."] : row.issues };
    });
  });
  if (drafts.length > 30) throw new BuyerTextError("This paste expands beyond 30 rows. Split it into two batches.");
  return { tokenCount, tokenLimit: BUYER_TOKEN_LIMIT, tokenizer: "Qwen2.5-0.5B-Instruct",
    revision: TOKENIZER_REVISION, drafts };
}

