import { reported } from "./parcel-evidence.js";

const text = (v: unknown) =>
  typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
// The statewide roll has a SHORT legal description. Narrow recognition avoids
// treating a block, lot or a different subdivision's unit as a Port LaBelle unit.
export function portLabelleUnit(legal: unknown) {
  const value = text(legal);
  const match = /^PORT LA ?BELLE UNIT (\d{1,3}) BLK\b/i.exec(value);
  return match &&
    Number(match[1]) > 0 &&
    !/\bUNITS?\b/i.test(value.slice(match[0].length))
    ? "Unit " + Number(match[1])
    : "";
}
export function floridaFields(
  a: Record<string, unknown>,
  url: string,
  at: string,
) {
  const field = (value: string | number | null) =>
    value ? reported(value, url, at) : { status: "unknown" as const };
  const ft = a.LND_SQFOOT;
  return {
    siteAddress: field(text(a.PHY_ADDR1)),
    municipality: field(text(a.PHY_CITY)),
    zip: field(/^\d{5}$/.test(String(a.PHY_ZIPCD)) ? String(a.PHY_ZIPCD) : ""),
    acreage: field(
      typeof ft === "number" && Number.isFinite(ft) && ft > 0
        ? ft / 43560
        : null,
    ),
    section: field(portLabelleUnit(a.S_LEGAL)),
    shortLegal: field(text(a.S_LEGAL)),
  };
}
