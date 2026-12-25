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
  section: string; excludedSections: string; notes: string; issues: string[]; blocked: boolean;
};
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
    const charlotte = /\bcharlotte\b/i.test(text), sarasota = /\bsarasota\b/i.test(text);
    if (charlotte === sarasota)
      throw new BuyerTextError("Specify Charlotte or Sarasota County for Englewood.");
    countyCode = sarasota ? "68" : "18";
  }
  const prices = [...text.matchAll(/\$\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?\b/gi)]
    .map(m => ({ value: Number(m[1].replaceAll(",", "")) * (m[2] ? 1000 : 1), index: m.index! }));
  const unique = [...new Set(prices.map(p => p.value))];
  let budget = "", strictBudget = false;
  if (unique.length === 1 && unique[0] > 0 && unique[0] <= 1e9) {
    const before = text.slice(Math.max(0, prices[0].index - 45), prices[0].index);
    if (/\b(?:under|below|less than|up to|at most|max(?:imum)?(?: price)?|budget|ceiling|cap)\s*(?:of|is|:|=)?\s*$/i.test(before)) {
      budget = String(unique[0]);
      strictBudget = /\b(?:under|below|less than)\s*$/i.test(before);
    } else issues.push("Confirm whether the price is the buyer's ceiling.");
  } else if (unique.length > 1) {
    issues.push("Multiple prices or tiers. Split the criteria into separate boxes before confirming.");
  } else issues.push("No explicit dollar ceiling found.");

  let minAcres = "", maxAcres = "";
  const range = /\b(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*acres?\b/i.exec(text);
  const minimum = /\b(?:minimum(?:\s+lot(?:\s+size)?)?|at least)\s*(\d+(?:\.\d+)?)\s*acres?\b/i.exec(text)
    ?? /\b(\d+(?:\.\d+)?)\s*\+\s*acres?\b/i.exec(text);
  const sqft = /\b(?:minimum(?:\s+lot(?:\s+size)?)?|at least)\s*(\d[\d,]*)\s*(?:sq\.?\s*ft|square feet)\b/i.exec(text);
  if (range) { minAcres = range[1]; maxAcres = range[2]; }
  else if (minimum) minAcres = minimum[1];
  else if (sqft) minAcres = String(Number(sqft[1].replaceAll(",", "")) / 43560);
  else if (/\b\d+(?:\.\d+)?\s*acres?\b|\b[\d,]+\s*(?:sq\.?\s*ft|square feet)\b/i.test(text))
    issues.push("Confirm the lot-size limits.");
  if (minAcres && (!Number.isFinite(+minAcres) || +minAcres <= 0 || +minAcres > 1000) ||
      maxAcres && (+maxAcres < +minAcres || +maxAcres > 1000))
    issues.push("Check the acreage range.");

  const zips = [...new Set(text.match(/\b\d{5}\b/g) ?? [])];
  // Dollar and square-foot amounts must not be mistaken for ZIP codes.
  const postal = [...text.matchAll(/\b(?:zip(?:\s+codes?)?\s*[:=]?\s*)(\d{5})(?:\s*,\s*(\d{5}))?/gi)]
    .flatMap(m => [m[1], m[2]].filter(Boolean));
  const zip = postal.length === 1 ? postal[0] : "";
  if (postal.length > 1) issues.push("Split ZIP-specific rules or review the ZIP list.");
  if (zips.length && !postal.length && /\b(?:zip|postal)\b/i.test(text))
    issues.push("Check the ZIP codes.");
  if (/\b(?:only|except|excluding|section|unit|north of|south of|east of|west of|hoa|wetlands|species|canal|seawall|paved|septic|utility|utilities|off.market|certain)\b/i.test(text))
    issues.push("Verify the geographic and property restrictions in the original text.");
  if (/\b(?:maybe|unsure|uncertain|not sure|tbd|approximately)\b/i.test(text))
    issues.push("The source contains uncertainty.");
  const otherState = /,\s*(AL|AZ|AR|CA|CO|CT|DE|GA|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/.test(text);
  if (otherState) throw new BuyerTextError("This entry names a non-Florida state. Use the buyer CSV workflow.");
  const blocked = !budget || issues.some(x => /Multiple prices|lot-size|acreage|ZIP|uncertainty/.test(x));
  return { area: area.label, town: area.town, state: "FL", flCounty: countyCode, zip,
    minAcres, maxAcres, budget, strictBudget, section: "", excludedSections: "", notes: text, issues, blocked };
}
export function previewBuyerText(input: unknown) {
  if (typeof input !== "string" || !input.trim() || Buffer.byteLength(input, "utf8") > BUYER_TEXT_BYTES)
    throw new BuyerTextError("Paste buyer criteria under 12 KB.");
  const text = input.trim();
  const tokenCount = countBuyerTokens(text);
  if (tokenCount > BUYER_TOKEN_LIMIT)
    throw new BuyerTextError("Text exceeds the 1,024-token limit. Split it into smaller entries.");
  const groups: { text: string; area: Area }[] = [];
  let prefix = "";
  for (const line of text.split(/\r?\n/).map(x => x.trim()).filter(Boolean)) {
    const found = detect(line);
    if (found.length > 1) throw new BuyerTextError("Put each area on its own line.");
    if (hasAmbiguousArea(line)) throw new BuyerTextError("Specify Hendry or Glades, or Cape Coral north or south.");
    if (found.length) groups.push({ text: (prefix ? prefix + "\n" : "") + line, area: found[0] });
    else if (groups.length) groups[groups.length - 1].text += "\n" + line;
    else prefix += (prefix ? "\n" : "") + line;
    if (groups.length > 20) throw new BuyerTextError("Use at most 20 area entries.");
  }
  if (!groups.length) throw new BuyerTextError("No supported Florida area found. Use the CSV workflow for other areas.");
  if (groups.some(g => detect(g.text).length !== 1 || hasAmbiguousArea(g.text)))
    throw new BuyerTextError("Keep each area and its restrictions in a separate entry.");
  return { tokenCount, tokenLimit: BUYER_TOKEN_LIMIT, tokenizer: "Qwen2.5-0.5B-Instruct",
    revision: TOKENIZER_REVISION, drafts: groups.map(g => extract(g.text, g.area)) };
}
