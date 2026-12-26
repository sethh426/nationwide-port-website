import { FLORIDA_SOURCE } from "../florida-source.js";
import type { DiscoveryPropertyV1 } from "./property-data-adapter.js";
import { cadastralArea } from "./parcel-area.js";
import type { Geometry } from "./hazard-screen.js";
import type { LandSale, Subject } from "./valuation.js";

const slots = [1, 2];
const fields = [
  "PARCEL_ID",
  "CO_NO",
  "DOR_UC",
  "ASMNT_YR",
  "NBRHD_CD",
  "LND_SQFOOT",
  "NO_BULDNG",
  ...slots.flatMap((i) =>
    [
      "QUAL_CD",
      "VI_CD",
      "M_PAR_SAL",
      "SALE_YR",
      "SALE_MO",
      "SALE_PRC",
      "CLERK_NO",
      "OR_BOOK",
      "OR_PAGE",
      "S_CHNG_CD",
    ].map((k) => k + i),
  ),
];
type Row = {
  attributes: Record<string, unknown>;
  geometry: { rings: [number, number][][] };
};
const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const quote = (v: string) => "'" + v.replaceAll("'", "''") + "'";
async function query(
  where: string,
  limit: number,
  fetcher: typeof fetch,
  center?: number[],
  identityFields = false,
) {
  const url = new URL(FLORIDA_SOURCE.endpoint + "/query");
  url.search = new URLSearchParams({
    f: "json",
    where,
    outFields: (identityFields ? [...fields, "PHY_ADDR1", "PHY_CITY", "PHY_ZIPCD", "S_LEGAL", "JV"] : fields).join(","),
    returnGeometry: "true",
    outSR: "4326",
    resultRecordCount: String(limit),
  }).toString();
  if (center) {
    const [x, y] = center;
    for (const [k, v] of Object.entries({
      geometry: [x - 0.02, y - 0.017, x + 0.02, y + 0.017].join(","),
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
      spatialRel: "esriSpatialRelIntersects",
    }))
      url.searchParams.set(k, v);
  }
  const response = await fetcher(url, {
    signal: AbortSignal.timeout(55000),
    redirect: "error",
  });
  if (!response.ok || !response.body) throw Error("Florida source offline");
  const reader = response.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.length) > 4000000) throw Error("Oversize");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const data = JSON.parse(Buffer.concat(chunks).toString());
  if (
    data.error ||
    data.exceededTransferLimit ||
    data.spatialReference?.wkid !== 4326 ||
    !Array.isArray(data.features) ||
    data.features.length > limit
  )
    throw Error("Incomplete Florida response");
  return {
    rows: data.features as Row[],
    sourceUrl: url.href,
    retrievedAt: new Date().toISOString(),
  };
}
// Identity and mapped area are independent of vacant-land eligibility.
function parcelShape(row: Row, county: number) {
  const a = row.attributes, ft = a.LND_SQFOOT;
  if (
    a.CO_NO !== county || !clean(a.PARCEL_ID) ||
    !/^\d{3}$/.test(clean(a.DOR_UC)) ||
    !Number.isSafeInteger(a.NO_BULDNG) || Number(a.NO_BULDNG) < 0 ||
    typeof ft !== "number" || !Number.isFinite(ft) || !(ft > 0) ||
    !row.geometry || !Array.isArray(row.geometry.rings)
  ) throw Error("Incomplete parcel identity or classification");
  const geometry: Geometry = { kind: "parcel", rings: row.geometry.rings };
  const area = cadastralArea(geometry);
  if (!area || Math.abs(area.squareFeet / ft - 1) > 0.1)
    throw Error("Roll and mapped area disagree");
  const points = geometry.rings.flat();
  const center = [0, 1].map((i) => {
    const values = points.map((p) => p[i]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  });
  if (center[0] < -88 || center[0] > -79 || center[1] < 24 || center[1] > 31.1)
    throw Error("Outside Florida");
  return { a, geometry, center, ft, neighborhood: clean(a.NBRHD_CD),
    landUseCode: clean(a.DOR_UC), structureCount: Number(a.NO_BULDNG),
    landOnly: a.DOR_UC === "000" && a.NO_BULDNG === 0 };
}
function lot(row: Row, county: number) {
  const parcel = parcelShape(row, county);
  if (!parcel.landOnly) throw Error("Not an unimproved vacant lot");
  return parcel;
}
export async function floridaParcel(
  p: DiscoveryPropertyV1,
  fetcher: typeof fetch,
) {
  const county = Number(p.jurisdictionId);
  if (
    p.state !== "FL" ||
    p.jurisdictionCodeSystem !== "FL_DOR" ||
    !/^\d{2}$/.test(p.jurisdictionId) ||
    county < 11 ||
    county > 77 ||
    !p.assessmentId.trim() ||
    p.assessmentId.length > 30
  )
    throw Error("Invalid identity");
  const where = "CO_NO=" + county;
  const data = await query(
    where + " AND PARCEL_ID=" + quote(p.assessmentId),
    2,
    fetcher,
    undefined,
    true,
  );
  if (
    data.rows.length !== 1 ||
    data.rows[0].attributes.PARCEL_ID !== p.assessmentId
  )
    throw Error("Ambiguous parcel");
  const parcel = parcelShape(data.rows[0], county);
  const vintage = parcel.a.ASMNT_YR;
  if (
    typeof vintage !== "number" ||
    !Number.isInteger(vintage) ||
    vintage < 2000 ||
    vintage > new Date().getUTCFullYear()
  )
    throw Error("Invalid assessment year");
  return {
    ...parcel,
    county,
    where,
    vintage,
    sourceUrl: data.sourceUrl,
    retrievedAt: data.retrievedAt,
  };
}
type Parcel = Awaited<ReturnType<typeof floridaParcel>>;
export async function floridaSales(
  p: DiscoveryPropertyV1,
  s: Parcel,
  fetcher: typeof fetch,
) {
  const year = new Date().getUTCFullYear();
  if (
    !s.landOnly ||
    !s.neighborhood ||
    /^(0+|UNKNOWN|N\/A|NONE)$/i.test(s.neighborhood) ||
    s.vintage < year - 1 ||
    s.ft > 43560
  )
    throw Error("Unsupported lot");
  const where =
    s.where + " AND DOR_UC='000'" +
    " AND NBRHD_CD=" +
    quote(s.neighborhood) +
    " AND SALE_YR1>=" +
    (year - 1);
  const { rows, sourceUrl, retrievedAt } = await query(
    where,
    1000,
    fetcher,
    s.center,
  );
  const subject: Subject = {
    parcelId: p.candidateId,
    marketId: "FL:" + s.county + ":" + s.neighborhood,
    useClass: "000",
    acres: s.ft / 43560,
    asOf: retrievedAt,
    basis: "similar_lot",
  };
  const sales: LandSale[] = [];
  const excluded: Record<string, number> = {};
  const skip = (why: string) => {
    excluded[why] = (excluded[why] ?? 0) + 1;
  };
  const seen = new Set<string>();
  for (const row of rows) {
    const a = row.attributes,
      id = clean(a.PARCEL_ID);
    if (
      !id ||
      seen.has(id) ||
      a.CO_NO !== s.county ||
      a.ASMNT_YR !== s.vintage ||
      clean(a.NBRHD_CD) !== s.neighborhood ||
      a.DOR_UC !== "000"
    )
      throw Error("Inconsistent sale cohort");
    seen.add(id);
    if (id === p.assessmentId.trim()) {
      skip("subject");
      continue;
    }
    let c;
    try {
      c = lot(row, s.county);
    } catch {
      skip("unverified lot or geometry");
      continue;
    }
    if (Math.abs(c.ft / s.ft - 1) > 0.15) {
      skip("size");
      continue;
    }
    const [x, y] = s.center;
    const distanceMiles =
      ((3958.76 * Math.PI) / 180) *
      Math.hypot(
        (x - c.center[0]) * Math.cos(((y + c.center[1]) * Math.PI) / 360),
        y - c.center[1],
      );
    if (distanceMiles > 1) {
      skip("distance");
      continue;
    }
    for (const i of slots) {
      const yr = a["SALE_YR" + i],
        mo = clean(a["SALE_MO" + i]),
        price = a["SALE_PRC" + i];
      if (!yr) continue;
      const multi = a["M_PAR_SAL" + i],
        code = a["QUAL_CD" + i];
      if (
        (code !== "01" && code !== "02") ||
        a["VI_CD" + i] !== "V" ||
        typeof multi !== "string" ||
        multi.trim() ||
        a["S_CHNG_CD" + i] !== 0
      ) {
        skip("sale classification");
        continue;
      }
      const clerk = clean(a["CLERK_NO" + i]),
        book = clean(a["OR_BOOK" + i]),
        page = clean(a["OR_PAGE" + i]);
      const deed =
        clerk && !/^0+$/.test(clerk)
          ? "instrument:" + clerk
          : book && page && !/^0+$/.test(book) && !/^0+$/.test(page)
            ? "book:" + book + ":" + page
            : null;
      if (
        !deed ||
        typeof price !== "number" ||
        !Number.isSafeInteger(price) ||
        price <= 0 ||
        typeof yr !== "number" ||
        !Number.isInteger(yr) ||
        yr < 2025 ||
        yr > year ||
        !/^(0[1-9]|1[0-2])$/.test(mo)
      ) {
        skip("deed, date or price");
        continue;
      }
      const soldAt = yr + "-" + mo;
      if (Date.UTC(yr, Number(mo), 1) > Date.parse(retrievedAt)) {
        skip("incomplete month");
        continue;
      }
      sales.push({
        parcelId: id,
        marketId: subject.marketId,
        useClass: subject.useClass,
        transactionId: "FL:" + s.county + ":" + deed,
        soldAt,
        priceCents: price * 100,
        acres: c.ft / 43560,
        distanceMiles,
        saleType: "closed",
        armsLength: true,
        vacant: true,
        singleParcel: true,
        sourceUrl,
        retrievedAt,
        qualificationCode: code,
      });
    }
  }
  return {
    subject,
    sales,
    audit: {
      sourceUrl,
      retrievedAt,
      neighborhood: s.neighborhood,
      rows: rows.length,
      excluded,
    },
  };
}
