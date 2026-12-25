import { assessRows, type Anchor } from "./owner-identity.js";
export const actors = {
  AnyWho: "memo23~anywho-scraper",
  TruePeopleSearch: "memo23~truepeoplesearch-people-search-scraper",
  USPhoneBook: "memo23~usphonebook-scraper",
  Whitepages: "memo23~whitepages-scraper",
  ThatsThem: "jungle_synthesizer~thatsthem-people-search-scraper",
};
export type Source = keyof typeof actors;
export type Owner = {
  firstName: string;
  lastName: string;
  city: string;
  state: string;
};
export function enabled() {
  const allowed = process.env.PORT_APIFY_APPROVED?.split(",") ?? [];
  // Name searches on ThatsThem mask the phone, email and house number.
  // Never buy a result that cannot meet the minimum evidence standard.
  return (Object.keys(actors) as Source[]).filter(
    (s) => s !== "ThatsThem" && allowed.includes(s),
  );
}
const id = (v: unknown) => {
  if (typeof v !== "string" || !/^\w{10,40}$/.test(v))
    throw Error("Invalid provider ID");
  return v;
};
async function api(path: string, method = "GET", body?: object) {
  const token = process.env.APIFY_TOKEN;
  if (!token) throw Error("Missing service token");
  const response = await fetch("https://api.apify.com/v2/" + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (method === "DELETE" && (response.ok || response.status === 404)) return;
  if (!response.ok) throw Error("Apify request failed");
  return response.json();
}
export async function probe() {
  if (!process.env.APIFY_TOKEN) return "Token missing";
  try {
    id((await api("users/me/identity")).data.id);
    return "Authenticated";
  } catch {
    return "Authentication unverified";
  }
}
export function inputFor(s: Source, o: Owner) {
  const { firstName, lastName, city, state } = o;
  if (
    ![firstName, lastName, city].every(
      (v) =>
        typeof v === "string" && /^[\p{L} .'-]{1,70}$/u.test(v) && v.trim(),
    ) ||
    !/^[A-Z]{2}$/.test(state)
  )
    throw Error("Check owner");
  const person = { firstName, lastName, city, state };
  if (s === "AnyWho") return { queries: [person], maxItems: 2, maxPages: 1 };
  if (s === "TruePeopleSearch")
    return {
      names: [firstName + " " + lastName + ", " + city + ", " + state],
      includeEmails: false,
      fillMissingContacts: false,
      maxItems: 2,
    };
  return { ...person, maxItems: 2, maxItemsPerSearch: 2 };
}
export async function start(s: Source, o: Owner) {
  if (!enabled().includes(s)) throw Error("Source not enabled");
  const r = await api(
    "actors/" +
      actors[s] +
      "/runs?maxTotalChargeUsd=0.05&timeout=90&restartOnError=false",
    "POST",
    inputFor(s, o),
  );
  return id(r.data.id);
}
export async function collect(run: string, anchor?: Anchor) {
  const r = (await api("actor-runs/" + id(run))).data;
  if (r.id !== run) throw Error("Wrong run");
  if (!["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(r.status))
    return null;
  // Never import a pooled list or persist the raw provider response. Jobs
  // predating identity binding still reconcile their cost and delete storage.
  let finding;
  if (anchor && r.status === "SUCCEEDED") {
    const fields = [
      "type",
      "name",
      "fullName",
      "currentAddress",
      "deceased",
      "isDeceased",
      "contactsSource",
      "phones",
      "phoneNumbers",
      "phone",
      "phoneNumber",
      "mobilePhones",
      "landlines",
      "primaryPhone",
      "emails",
      "email",
    ];
    const rows = await api(
      "datasets/" +
        id(r.defaultDatasetId) +
        "/items?limit=3&clean=true&fields=" +
        fields.join(","),
    );
    finding = assessRows(anchor, Array.isArray(rows) ? rows : []);
  }
  const actualMicros =
    typeof r.usageTotalUsd === "number" &&
    r.usageTotalUsd >= 0 &&
    r.usageTotalUsd <= 1e6
      ? Math.ceil(r.usageTotalUsd * 1e6)
      : null;
  return { finding, status: String(r.status), actualMicros };
}
export async function purge(run: string) {
  const r = (await api("actor-runs/" + id(run))).data;
  if (
    r.id !== run ||
    !["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(r.status)
  )
    throw Error("Not complete");
  for (const [path, key] of [
    ["datasets", "defaultDatasetId"],
    ["key-value-stores", "defaultKeyValueStoreId"],
    ["request-queues", "defaultRequestQueueId"],
  ]) {
    if (r[key]) await api(path + "/" + id(r[key]), "DELETE");
  }
  await api("actor-runs/" + id(run), "DELETE");
}
