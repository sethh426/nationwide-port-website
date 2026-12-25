import {
  normalize,
  ownerChecked,
  recent,
  today,
  type Proof,
} from "./evidence-policy.js";
import type { Owner, Source } from "./apify.js";

// Only a current individual owner with a recorded mailing address is eligible.
// Never substitute the situs address, listing ZIP, or an old directory address.
export type Mailing = Owner & { street: string; zip: string };
export type Anchor = {
  key: string;
  owner: Owner;
  fullName: string;
  address: string;
};
const entity =
  /\b(llc|l l c|ltd|inc|corp|corporation|company|co|trust|tr|trs|trst|trustee|trustees|revocable|irrevocable|estate|est|heirs|deceased|and|or|et al|et ux|et vir|joint|jt|jtwros|partners|partnership|holdings|properties|investments|enterprises|foundation|bank|llp|lp)\b/;
function personal(value: string) {
  return !!value && !entity.test(normalize(value)) && !/[&/;+\d]/.test(value);
}
const cleanName = (s: string) =>
  normalize(s.normalize("NFC").replace(/['’]/g, ""));
const suffix = /\b(jr|sr|ii|iii|iv|v)$/;
const namePart = (s: unknown): s is string =>
  typeof s === "string" && /^[\p{L}][\p{L} .'-]{0,69}$/u.test(s);
const words: Record<string, string> = {
  street: "st",
  road: "rd",
  drive: "dr",
  boulevard: "blvd",
  avenue: "ave",
  lane: "ln",
  court: "ct",
  circle: "cir",
  terrace: "ter",
  highway: "hwy",
  place: "pl",
  parkway: "pkwy",
  trail: "trl",
  north: "n",
  east: "e",
  south: "s",
  west: "w",
  northeast: "ne",
  northwest: "nw",
  southeast: "se",
  southwest: "sw",
  apartment: "unit",
  apt: "unit",
  suite: "ste",
};
function addressKey(s: string) {
  // Keep apartment numbers, direction, fractions and hyphenated house numbers.
  return normalize(
    s
      .replace(/#\s*/g, " unit ")
      .replace(/-/g, " hyphen ")
      .replace(/\//g, " slash ")
      .replace(/\b(\d{5}) hyphen \d{4}\s*$/, "$1"),
  )
    .split(" ")
    .map((w) => (Object.hasOwn(words, w) ? words[w] : w))
    .join(" ");
}

export function anchorFor(
  f: Proof & { owner?: boolean; mailing?: Mailing },
  recorded: string,
  parcel: string | null,
): Anchor | null {
  const m = f.mailing;
  if (
    !parcel ||
    !f.owner ||
    !m ||
    !ownerChecked(f, recorded) ||
    !personal(recorded) ||
    !personal(f.ownerRecord!) ||
    !personal(f.ownerCrossRecord!)
  )
    return null;
  const { firstName, lastName, street, city, state, zip } = m;
  if (
    !namePart(firstName) ||
    !namePart(lastName) ||
    !namePart(city) ||
    typeof street !== "string" ||
    typeof state !== "string" ||
    typeof zip !== "string" ||
    !/^[A-Z]{2}$/.test(state) ||
    !/^\d{5}(-\d{4})?$/.test(zip) ||
    !/^\d[\p{L}\d .#'/-]{2,119}$/u.test(street) ||
    !/\p{L}/u.test(street)
  )
    return null;
  const first = cleanName(firstName),
    last = cleanName(lastName);
  if (first.length < 2 || last.length < 2 || first === last) return null;
  const full = cleanName(recorded);
  const end = full.match(suffix)?.[0];
  const base = full.replace(suffix, "").trim();
  let middle: string;
  if (
    base.length >= first.length + last.length + 1 &&
    base.startsWith(first + " ") &&
    base.endsWith(" " + last) &&
    !recorded.replace(/,\s*(?:jr|sr|ii|iii|iv|v)\.?$/i, "").includes(",")
  )
    middle = base.slice(first.length, -last.length).trim();
  else if (
    (base.startsWith(last + " " + first + " ") ||
      base === last + " " + first) &&
    (!recorded.includes(",") || cleanName(recorded.split(",")[0]) === last)
  )
    middle = base.slice(last.length + first.length + 1).trim();
  else return null;
  if (middle.includes(" ") || suffix.test(middle)) return null;
  const fullName = [first, middle, last, end].filter(Boolean).join(" ");
  const address = addressKey([street, city, state, zip].join(" "));
  return {
    key: JSON.stringify([parcel, fullName, address]),
    owner: { firstName, lastName, city, state },
    fullName,
    address,
  };
}

function object(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}
function string(v: unknown) {
  return typeof v === "string" && v.length <= 320 ? v.trim() : "";
}
function currentAddress(v: unknown) {
  if (typeof v === "string") return string(v);
  const a = object(v);
  return (
    string(a.fullAddress) ||
    [
      a.street ?? a.streetAddress,
      a.city ?? a.addressLocality,
      a.state ?? a.addressRegion,
      a.zip ?? a.postalCode,
    ]
      .map(string)
      .join(" ")
      .trim()
  );
}
function values(fields: unknown[], kind: "phone" | "email") {
  const out = new Set<string>();
  const excluded = new Set<string>();
  for (const field of fields) {
    for (const item of (Array.isArray(field) ? field : [field]).slice(0, 20)) {
      const o = object(item);
      const report = string(o.lastReported);
      // A bare primaryPhone often duplicates a structured listing. A stale
      // or disconnected flag on either copy must veto all copies.
      const invalid =
        o.inactive ||
        o.disconnected ||
        o.masked ||
        o.isActive === false ||
        (/^\d{4}-\d\d-\d\d/.test(report) && !recent(report.slice(0, 10), 365));
      const target = invalid ? excluded : out;
      if (kind === "phone") {
        const n = string(
          typeof item === "string"
            ? item
            : (o.number ?? o.phoneNumber ?? o.phone),
        )
          .replace(/[ ().-]/g, "")
          .replace(/^\+?1(?=\d{10}$)/, "");
        if (/^[2-9]\d{2}[2-9]\d{6}$/.test(n)) target.add(n);
      } else {
        const e = string(
          typeof item === "string" ? item : (o.email ?? o.address),
        ).toLowerCase();
        if (
          e.length <= 254 &&
          /^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e) &&
          !/xxx|\.{2}|masked|redacted/.test(e)
        )
          target.add(e);
      }
    }
  }
  return [...out].filter((v) => !excluded.has(v));
}

// One edit only flags records for review. It never earns contact evidence.
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return (
    a.slice(i + Number(a.length >= b.length)) ===
    b.slice(i + Number(b.length >= a.length))
  );
}
export type Finding = {
  grade: "Exact" | "Low" | "Rejected";
  reason: string;
  phones: string[];
  emails: string[];
};
function empty(grade: "Low" | "Rejected", reason: string): Finding {
  return { grade, reason, phones: [], emails: [] };
}
export function assessRows(anchor: Anchor, rows: unknown[]): Finding {
  if (!rows.length) return empty("Low", "No result");
  if (rows.length > 2) return empty("Low", "Unexpected result count");
  const people = rows.map((row) => {
    const r = object(row);
    const raw =
      string(r.fullName) ||
      string(r.name) ||
      [
        r.firstName ?? r.givenName,
        r.middleName,
        r.lastName ?? r.familyName,
        r.suffix,
      ]
        .map(string)
        .filter(Boolean)
        .join(" ");
    const name = cleanName(raw);
    const address = currentAddress(r.currentAddress);
    const phones = values(
      [
        r.phoneNumbers,
        r.phones,
        r.phone,
        r.phoneNumber,
        r.mobilePhones,
        r.landlines,
        r.primaryPhone,
      ],
      "phone",
    );
    const emails = values([r.emails, r.email], "email");
    let reason = "";
    let rejected = false;
    if (
      (r.type && r.type !== "person") ||
      r.deceased ||
      r.isDeceased ||
      r.contactsSource === "secondary" ||
      (raw && !personal(raw))
    ) {
      reason = "Excluded profile or secondary data";
      rejected = true;
    } else if (!name || !address || /[*?•]|\bxxx/i.test(address)) {
      reason = "Missing or masked identity evidence";
    } else if (name !== anchor.fullName) {
      rejected =
        !near(name, anchor.fullName) ||
        name.match(suffix)?.[0] !== anchor.fullName.match(suffix)?.[0];
      reason = rejected ? "Different owner name" : "Similar spelling only";
    } else if (addressKey(address) !== anchor.address) {
      reason = "Current address differs from recorded mailing address";
      rejected = true;
    }
    return { reason, rejected, phones, emails };
  });
  const exact = people.filter((p) => !p.reason);
  if (exact.length > 1) return empty("Low", "Multiple matching profiles");
  if (!exact.length) {
    const best = people.find((p) => !p.rejected) ?? people[0];
    return empty(best.rejected ? "Rejected" : "Low", best.reason);
  }
  const p = exact[0];
  const unique = (key: "phones" | "emails") =>
    p[key]
      .filter(
        (v) => !people.some((other) => other !== p && other[key].includes(v)),
      )
      .slice(0, 4);
  const phones = unique("phones"),
    emails = unique("emails");
  return {
    grade: "Exact",
    phones,
    emails,
    reason:
      phones.length || emails.length
        ? "Name and current mailing address match"
        : "No usable, unshared contact on the matching profile",
  };
}

export type Observation = {
  source: string;
  origin: string | null;
  on: string;
  finding: Finding;
};
export type Verdict = {
  field: "phone" | "email";
  value: string;
  outcome: "confirmed" | "wrong";
  on: string;
};
export function wrongParty(
  contact: { phone?: string; email?: string } | undefined,
  review: Pick<Verdict, "field" | "outcome" | "value">,
) {
  if (!contact || review.outcome !== "wrong") return false;
  return review.field === "phone"
    ? contact.phone?.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "") ===
        review.value
    : contact.email?.trim().toLowerCase() === review.value;
}
export type Blocked = { dnc: Set<string>; addresses: Set<string> };

// Direct evidence and provider independence must be reviewed by an operator.
// Two services with unknown upstream data cannot corroborate one another.
export function originDomain(value: unknown) {
  const domain = string(value)
    .toLowerCase()
    .replace(/^www\./, "");
  return /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(domain) ? domain : null;
}
export function sourceOrigin(source: Source) {
  const entries = process.env.PORT_APIFY_ORIGINS?.split(",") ?? [];
  const item = entries.find((e) => e.split("=")[0] === source);
  return originDomain(item?.split("=")[1]);
}
export function related(a: string, b: string) {
  // Conservatively group sibling domains, including ambiguous public suffixes.
  return a.split(".").slice(-2).join(".") === b.split(".").slice(-2).join(".");
}

export function resolveIdentity(
  evidence: Observation[],
  verdicts: Verdict[],
  blocked: Blocked,
  asOf = today(),
) {
  const records = evidence.filter((e) => recent(e.on, 30, asOf));
  let withheld = false;
  const channels = (field: "phone" | "email") => {
    const byValue = new Map<string, Observation[]>();
    for (const record of records) {
      if (record.finding.grade !== "Exact") continue;
      for (const value of field === "phone"
        ? record.finding.phones
        : record.finding.emails) {
        if (
          (field === "phone" ? blocked.dnc : blocked.addresses).has(value) ||
          verdicts.some(
            (v) =>
              v.field === field && v.value === value && v.outcome === "wrong",
          )
        ) {
          withheld = true;
          continue;
        }
        const list = byValue.get(value) ?? [];
        list.push(record);
        byValue.set(value, list);
      }
    }
    const candidates = [...byValue].map(([value, rows]) => {
      const sources = [...new Set(rows.map((r) => r.source))];
      const independent = rows.some(
        (a) =>
          a.origin &&
          rows.some(
            (b) =>
              b.origin &&
              b.source !== a.source &&
              !related(a.origin!, b.origin),
          ),
      );
      const direct = verdicts.some(
        (v) =>
          v.field === field &&
          v.value === value &&
          v.outcome === "confirmed" &&
          recent(v.on, 30, asOf),
      );
      const grade = direct ? "Confirmed" : independent ? "High" : "Moderate";
      return { value, grade, sources, independent };
    });
    const leaders = candidates.filter((v) => v.grade !== "Moderate");
    // A repeat does not erase a conflicting directory record. Only a documented
    // direct disposition can settle disagreement conclusively.
    const conflict =
      candidates.length > 1 &&
      leaders.filter((v) => v.grade === "Confirmed").length !== 1;
    return { candidates, conflict };
  };
  const phone = channels("phone"),
    email = channels("email");
  const all = [...phone.candidates, ...email.candidates];
  const conflict = phone.conflict || email.conflict;
  const strong = all.some((c) => c.grade === "High" || c.grade === "Confirmed");
  const grade =
    withheld || conflict
      ? "Review"
      : all.some((c) => c.grade === "Confirmed")
        ? "Confirmed"
        : strong
          ? "High"
          : all.length
            ? "Moderate"
            : records.length &&
                records.every((e) => e.finding.grade === "Rejected")
              ? "Rejected"
              : "Low";
  return {
    grade,
    conflict,
    withheld,
    phone,
    email,
    records: records.map(({ source, origin, on, finding }) => ({
      source,
      origin,
      on,
      grade: finding.grade,
      reason: finding.reason,
    })),
  };
}

export type Resolution = ReturnType<typeof resolveIdentity>;
export function nextResearch(result: Resolution, starts: number) {
  if (result.withheld)
    return "Suppressed or incorrect contact withheld. Review manually.";
  if (result.grade === "Confirmed" || result.grade === "High")
    return "Review the corroborated channel before saving a contact.";
  if (starts >= 3) return "Three searches used. Review evidence manually.";
  if (starts >= 2 && !result.conflict)
    return "Two searches used. Check original records manually.";
  return null;
}
