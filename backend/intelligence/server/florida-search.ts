import { reference, demandState } from "./evidence-policy.js";
import { floridaFields } from "./florida-fields.js";
import { FLORIDA_SOURCE } from "./florida-source.js";
import { reported } from "./parcel-evidence.js";
import { Hold } from "./lookup.js";
import { screenPhysical, type Buyer } from "./matching.js";
import { parcelFacts } from "./prospects.js";

const fields =
  "OBJECTID,PARCEL_ID,CO_NO,DOR_UC,ASMNT_YR,PHY_ADDR1,PHY_CITY,PHY_ZIPCD,LND_SQFOOT,NO_BULDNG,S_LEGAL";
const windowSize = 3000;
const limit = 200;

async function query(params: Record<string, string>, fetcher: typeof fetch) {
  const url = new URL(FLORIDA_SOURCE.endpoint + "/query");
  url.search = new URLSearchParams({ f: "json", ...params }).toString();
  try {
    const response = await fetcher(url, {
      redirect: "error",
      signal: AbortSignal.timeout(14500),
    });
    if (!response.ok || !response.body) throw Error();
    const reader = response.body.getReader(),
      chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if ((size += value.byteLength) > 1000000) throw Error();
        chunks.push(value);
      }
    } finally {
      await reader.cancel();
    }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (data.error || !Array.isArray(data.features)) throw Error();
    return { data, sourceUrl: url.href, retrievedAt: new Date().toISOString() };
  } catch {
    throw new Hold(
      "Florida records unavailable. Retry this batch. No parcels were saved.",
    );
  }
}

export function searchable(b: Buyer) {
  return (
    b.state === "FL" &&
    demandState(b) === "Current" &&
    reference(b.source) &&
    !!b.budget &&
    /^\d{5}$/.test(b.zip) &&
    /^(1[1-9]|[2-6]\d|7[0-7])$/.test(b.flCounty ?? "")
  );
}

function county(b: Buyer) {
  if (!searchable(b))
    throw new Hold(
      "Select confirmed, current Florida criteria with ZIP and DOR county code",
    );
  return Number(b.flCounty);
}

// Resolve bounds separately so each call fits the private gateway's request deadline.
// The county check is repeated for every row. A cursor is only a paging hint.
export async function floridaBounds(b: Buyer, fetcher: typeof fetch = fetch) {
  const { data } = await query(
    {
      where: "CO_NO = " + county(b),
      outStatistics: JSON.stringify(
        ["min", "max"].map((statisticType) => ({
          statisticType,
          onStatisticField: "OBJECTID",
          outStatisticFieldName: statisticType + "Id",
        })),
      ),
    },
    fetcher,
  );
  const { minId, maxId } = data.features[0]?.attributes ?? {};
  if (
    data.exceededTransferLimit ||
    data.features.length !== 1 ||
    !Number.isSafeInteger(minId) ||
    minId < 1 ||
    !Number.isSafeInteger(maxId) ||
    maxId < minId
  )
    throw new Hold("Florida county range could not be verified");
  return { start: minId, end: maxId };
}

export async function searchFlorida(
  b: Buyer,
  cursor: { start: number; end: number },
  fetcher: typeof fetch = fetch,
) {
  const co = county(b);
  if (
    !cursor ||
    !Number.isSafeInteger(cursor.start) ||
    !Number.isSafeInteger(cursor.end) ||
    cursor.start < 1 ||
    cursor.end < cursor.start ||
    cursor.end > 2147483647
  )
    throw new Hold("Invalid search window");
  const last = Math.min(cursor.end, cursor.start + windowSize - 1);
  const where = [
    "CO_NO = " + co,
    "OBJECTID BETWEEN " + cursor.start + " AND " + last,
    "DOR_UC = '000'",
    "PHY_ZIPCD = " + Number(b.zip),
    "NO_BULDNG = 0",
    "LND_SQFOOT > 0",
  ].join(" AND ");
  const { data, sourceUrl, retrievedAt } = await query(
    {
      where,
      outFields: fields,
      returnGeometry: "false",
      resultRecordCount: String(limit),
      orderByFields: "OBJECTID",
    },
    fetcher,
  );
  const partial =
    data.exceededTransferLimit === true || data.features.length === limit;
  if (data.features.length > limit || (partial && !data.features.length))
    throw new Hold("Incomplete Florida page");
  const seen = new Set<string>();
  let previous = cursor.start - 1;
  const candidates = [];
  const skipped = new Map<string, number>();
  for (const feature of data.features) {
    const a = feature?.attributes,
      id = a?.OBJECTID,
      apn = a?.PARCEL_ID;
    if (
      !Number.isSafeInteger(id) ||
      id <= previous ||
      id > last ||
      a.CO_NO !== co ||
      a.DOR_UC !== "000" ||
      String(a.PHY_ZIPCD) !== b.zip ||
      a.NO_BULDNG !== 0 ||
      !Number.isFinite(a.LND_SQFOOT) ||
      a.LND_SQFOOT <= 0 ||
      typeof apn !== "string" ||
      !apn.trim() ||
      apn.length > 30 ||
      seen.has(apn.trim())
    )
      throw new Hold(
        "Florida returned inconsistent parcel evidence. No parcels were saved.",
      );
    seen.add(apn.trim());
    previous = id;
    const evidence = {
      origin: "buyer_search",
      jurisdiction: { countyCode: String(co), codeSystem: "FL_DOR" },
      record: {
        assessorPropertyId: reported(apn, sourceUrl, retrievedAt),
        useCode: reported(a.DOR_UC, sourceUrl, retrievedAt),
        assessmentFiscalYear:
          Number.isInteger(a.ASMNT_YR) && a.ASMNT_YR > 0
            ? reported(a.ASMNT_YR, sourceUrl, retrievedAt)
            : { status: "unknown" },
        ...floridaFields(a, sourceUrl, retrievedAt),
      },
      ownershipVerified: false,
      availabilityVerified: false,
      buildabilityVerified: false,
    };
    const candidate = {
      state: "FL",
      jurisdiction_id: String(co),
      assessment_id: apn,
      evidence,
    };
    const facts = parcelFacts(candidate);
    const { reject, needs } = screenPhysical(b, facts);
    if (reject.length || needs.length) {
      const reason = reject[0] ?? needs[0];
      const group = reason.includes("acres outside")
        ? "Acreage outside range"
        : reason;
      skipped.set(group, (skipped.get(group) ?? 0) + 1);
    } else candidates.push(candidate);
  }
  const next = (partial ? previous : last) + 1;
  return {
    candidates,
    scanned: seen.size,
    skipped: Array.from(skipped, ([reason, count]) => ({ reason, count })),
    next: next <= cursor.end ? { start: next, end: cursor.end } : null,
  };
}
