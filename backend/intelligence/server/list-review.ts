import { contactChecked } from "./evidence-policy.js";
import { decryptRecord } from "./encryption.js";

type Row = {
  id: string;
  payload: string;
  management_payload: string | null;
  lead_status: string;
};
type Contact = {
  phone?: string;
  verified?: boolean;
  source?: string;
  doNotContact?: boolean;
};

function normalize(raw?: string) {
  const n = raw?.replace(/[ ().-]/g, "").replace(/^\+?1(?=\d{10}$)/, "");
  return n && /^[2-9]\d\d[2-9]\d{6}$/.test(n) ? n : "";
}

// Review only. Never return full numbers or treat a contact match as calling permission.
type Activity = {
  id: string;
  inquiry_id: string;
  action: string;
  payload: string;
};
export function reviewList(
  rows: Row[],
  history: Activity[] = [],
  cleared?: ReadonlySet<string>,
) {
  const blocked = new Set<string>();
  const heldIds = new Set<string>();
  const pastNumbers = new Map<string, Set<string>>();
  for (const event of history) {
    const data = decryptRecord(event.payload, "activity:" + event.id) as {
      contact?: Contact;
      outcome?: string;
    };
    if (data.contact?.doNotContact || event.action === "outreach_recorded")
      heldIds.add(event.inquiry_id);
    const phone = normalize(data.contact?.phone);
    if (phone) {
      const numbers = pastNumbers.get(event.inquiry_id) ?? new Set<string>();
      numbers.add(phone);
      pastNumbers.set(event.inquiry_id, numbers);
    }
  }
  const seen = new Set<string>();
  const records = rows.map((row) => {
    const management = row.management_payload
      ? (decryptRecord(row.management_payload, "management:" + row.id) as {
          contact?: Contact;
          lastOutreach?: unknown;
        })
      : {};
    const contact = management.contact;
    const phone = normalize(contact?.phone);
    if (contact?.doNotContact || management.lastOutreach) heldIds.add(row.id);
    if (
      phone &&
      (contact?.doNotContact ||
        management.lastOutreach ||
        [
          "converted",
          "archived",
          "contacted",
          "negotiating",
          "disqualified",
        ].includes(row.lead_status))
    )
      blocked.add(phone);
    if (heldIds.has(row.id) && phone) blocked.add(phone);
    return { row, contact, phone, prior: heldIds.has(row.id) };
  });
  for (const id of heldIds)
    for (const phone of pastNumbers.get(id) ?? []) blocked.add(phone);
  const items: {
    name: string;
    property: string;
    ending: string;
    stage: string;
  }[] = [];
  let held = 0,
    duplicates = 0,
    eligible = 0;
  for (const { row, contact, phone, prior } of records) {
    if (!["qualified", "matched"].includes(row.lead_status)) continue;
    if (
      (cleared && !cleared.has(row.id)) ||
      prior ||
      contact?.doNotContact ||
      blocked.has(phone)
    ) {
      held++;
      continue;
    }
    if (phone && seen.has(phone)) {
      duplicates++;
      continue;
    }
    if (phone) seen.add(phone);
    eligible++;
    if (items.length >= 50) continue;
    const data = decryptRecord(row.payload, "inquiry:" + row.id) as {
      name?: string;
      property?: string;
    };
    items.push({
      name: String(data.name || "Name missing"),
      property: String(data.property || "Property missing"),
      ending: phone.slice(-4),
      stage: !phone
        ? "Needs phone research"
        : contactChecked(contact)
          ? "Needs calling review"
          : "Check identity",
    });
  }
  return { items, held, duplicates, eligible };
}
