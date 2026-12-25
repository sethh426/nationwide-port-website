// Calendar days in PORT's operating time zone. Editing a record must not reset its evidence date.
const eastern = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export function today(now = new Date()) {
  return eastern.format(now);
}
export function dateValid(v: unknown): v is string {
  return (
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  );
}
export function recent(v: unknown, days: number, asOf = today()) {
  return (
    dateValid(v) &&
    v <= asOf &&
    Date.parse(asOf) - Date.parse(v) < days * 86400000
  );
}
export function normalize(v: unknown) {
  return typeof v === "string"
    ? v
        .normalize("NFKC")
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()
    : "";
}
export function reference(v: unknown): v is string {
  return (
    typeof v === "string" &&
    v.length <= 1000 &&
    normalize(v).length >= 3 &&
    !/^(unknown|n a|none|tbd|yes|no|pending|unverified)$/.test(normalize(v))
  );
}
function separate(a: unknown, b: unknown) {
  if (!reference(a) || !reference(b) || normalize(a) === normalize(b))
    return false;
  // Two links to the same host aren't independent corroboration.
  const host = (v: string) => {
    try {
      return new URL(v).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return "";
    }
  };
  return !host(a) || host(a) !== host(b);
}
export function demandState(
  b: {
    demandConfirmed: boolean;
    confirmedOn?: string;
    expires?: string;
    doNotContact: boolean;
  },
  asOf = today(),
) {
  if (b.doNotContact) return "Suppressed";
  if (b.expires && (!dateValid(b.expires) || b.expires < asOf))
    return "Expired";
  if (!b.demandConfirmed) return "Paused";
  if (!recent(b.confirmedOn, 30, asOf)) return "Reconfirm";
  return "Current";
}
export type Proof = {
  listingSource?: string;
  listingStatus?: string;
  listingCrossSource?: string;
  listingOn?: string;
  ownerSource?: string;
  ownerCrossSource?: string;
  ownerOn?: string;
  ownerRecord?: string;
  ownerCrossRecord?: string;
};
export function ownerChecked(f: Proof, recorded: string) {
  const name = normalize(recorded);
  return (
    !!name &&
    normalize(f.ownerRecord) === name &&
    normalize(f.ownerCrossRecord) === name &&
    separate(f.ownerSource, f.ownerCrossSource) &&
    recent(f.ownerOn, 30)
  );
}
export function listingChecked(f: Proof) {
  return (
    f.listingStatus === "clear" &&
    recent(f.listingOn, 7) &&
    separate(f.listingSource, f.listingCrossSource)
  );
}
export type ContactProof = {
  source?: string;
  crossSource?: string;
  verifiedOn?: string;
  verified?: boolean;
  doNotContact?: boolean;
  email?: string;
  phone?: string;
  crossEmail?: string;
  crossPhone?: string;
};
export function contactChecked(c?: ContactProof) {
  const digits = (v: string) =>
    v.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  if (
    !c?.verified ||
    c.doNotContact ||
    !recent(c.verifiedOn, 30) ||
    !separate(c.source, c.crossSource) ||
    (!c.phone && !c.email)
  )
    return false;
  if (
    c.phone &&
    (typeof c.crossPhone !== "string" ||
      !/^\+?[0-9 ().-]{7,32}$/.test(c.crossPhone) ||
      digits(c.phone) !== digits(c.crossPhone))
  )
    return false;
  if (
    c.email &&
    (typeof c.crossEmail !== "string" ||
      c.crossEmail.length > 254 ||
      c.email.trim().toLowerCase() !== c.crossEmail.trim().toLowerCase())
  )
    return false;
  return true;
}
