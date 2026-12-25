// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { today } from "./evidence-policy.js";
import {
  anchorFor,
  assessRows,
  nextResearch,
  resolveIdentity,
  type Observation,
} from "./owner-identity.js";
import { manualRecord, researchView, reviewRecord } from "./identity-review.js";
import { scorecard } from "./scorecard.js";
import { inputFor } from "./apify.js";
vi.mock("../db/index.js", () => ({ pool: {} }));
afterEach(() => vi.unstubAllEnvs());

const on = today();
const mailing = {
  firstName: "Test",
  lastName: "Owner",
  street: "17 North Park Road Apt 5",
  city: "Testville",
  state: "FL",
  zip: "33101",
};
const facts = {
  owner: true,
  ownerOn: on,
  ownerSource: "County record",
  ownerCrossSource: "Deed record",
  ownerRecord: "Owner, Test M",
  ownerCrossRecord: "OWNER TEST M",
  mailing,
  apn: "test",
  state: "FL",
  town: "Test",
  section: "",
  zip: "",
  acres: 1,
  offMarket: true,
  source: "Assessor",
  checked: on,
};
const anchor = anchorFor(facts, facts.ownerRecord, "parcel")!;
const phone = "2025550101",
  email = "sample@example.invalid";
const profile = {
  fullName: "Test M Owner",
  currentAddress: "17 N Park Rd #5, Testville, FL, 33101-1234",
  phones: [{ number: "+1 (202) 555-0101" }],
  emails: [email.toUpperCase()],
};
const blocked = { dnc: new Set<string>(), addresses: new Set<string>() };
const make = (source: string, patch = {}): Observation => ({
  source,
  on,
  origin: source + ".invalid",
  finding: assessRows(anchor, [{ ...profile, ...patch }]),
});
const a = make("first"),
  b = make("second");
const other = "2025550102";

it("binds a query to both current records and excludes non-individual and partial names", () => {
  expect(anchor.fullName).toBe("test m owner");
  expect(inputFor("AnyWho", anchor.owner)).toEqual({
    queries: [
      { firstName: "Test", lastName: "Owner", city: "Testville", state: "FL" },
    ],
    maxItems: 2,
    maxPages: 1,
  });
  for (const patch of [
    { ownerOn: "2000-01-01" },
    { ownerCrossRecord: "Someone Else" },
    { ownerCrossSource: facts.ownerSource },
    { mailing: undefined },
    { mailing: { ...mailing, lastName: "M" } },
  ])
    expect(
      anchorFor({ ...facts, ...patch }, facts.ownerRecord, "parcel"),
    ).toBeNull();
  for (const name of [
    "Test & Owner",
    "Test LLC Owner",
    "Test Trust Owner",
    "Test and Owner",
    "Test M Other Owner",
  ]) {
    expect(
      anchorFor(
        { ...facts, ownerRecord: name, ownerCrossRecord: name },
        name,
        "parcel",
      ),
    ).toBeNull();
  }
});

it("matches structured current addresses without merging phones, relatives or private details", () => {
  expect(a.finding).toMatchObject({
    grade: "Exact",
    emails: [email],
    phones: [phone],
  });
  for (const address of [
    { fullAddress: profile.currentAddress },
    {
      streetAddress: mailing.street,
      addressLocality: mailing.city,
      addressRegion: "FL",
      postalCode: "33101",
    },
    { street: mailing.street, city: mailing.city, state: "FL", zip: "33101" },
  ]) {
    const finding = assessRows(anchor, [
      {
        ...profile,
        fullName: "Other Person",
        phone: other,
        phones: [],
        emails: [],
      },
      {
        ...profile,
        currentAddress: address,
        relatives: [{ phone: other }],
        age: 77,
      },
    ]);
    expect(finding.phones).toEqual([phone]);
    expect(JSON.stringify(finding)).not.toMatch(
      /2025550102|Person|relatives|77/,
    );
  }
});

it("withholds household channels, ambiguous profiles and mismatched evidence", () => {
  const shared = assessRows(anchor, [
    profile,
    { ...profile, fullName: "Other Person" },
  ]);
  expect(shared.phones).toEqual([]);
  expect(shared.emails).toEqual([]);
  expect(assessRows(anchor, [profile, profile]).grade).toBe("Low");
  for (const patch of [
    { currentAddress: profile.currentAddress.replace("#5", "#6") },
    { currentAddress: profile.currentAddress.replace("33101", "33102") },
    { currentAddress: undefined, pastAddresses: [profile.currentAddress] },
    { currentAddress: "XXX Main St" },
    { deceased: true },
    { contactsSource: "secondary" },
    { fullName: "Test M Owner Jr" },
    { fullName: "Test A Owner" },
    { fullName: "Tess M Owner" },
  ]) {
    const finding = assessRows(anchor, [{ ...profile, ...patch }]);
    expect(finding.phones).toEqual([]);
    expect(finding.emails).toEqual([]);
  }
  expect(
    make("x", {
      primaryPhone: phone,
      phones: ["202555XXXX", { number: phone, lastReported: "2001-01-02" }],
      emails: ["m***@example.invalid", "tXXX@example.invalid"],
    }).finding,
  ).toMatchObject({ phones: [], emails: [] });
});

it("counts separate current origins for each field and withholds suppressed or wrong values", () => {
  for (const second of [
    a,
    { ...b, origin: a.origin },
    { ...b, origin: "www.first.invalid" },
    { ...b, origin: null },
    { ...b, on: "2001-01-01" },
    { ...b, on: "2099-01-01" },
  ])
    expect(resolveIdentity([a, second], [], blocked).grade).toBe("Moderate");
  const r = resolveIdentity([a, make("second", { emails: [] })], [], blocked);
  expect(r.phone.candidates[0].grade).toBe("High");
  expect(r.email.candidates[0].grade).toBe("Moderate");
  expect(nextResearch(r, 1)).toBeTruthy();
  const hidden = resolveIdentity(
    [a, b],
    [{ field: "phone", value: phone, outcome: "wrong", on }],
    { dnc: new Set(), addresses: new Set([email]) },
  );
  expect(hidden.withheld).toBe(true);
  expect(JSON.stringify(hidden)).not.toMatch(/2025550101|sample@example/);
  expect(nextResearch(hidden, 1)).toBeTruthy();
});

it("limits a third paid check to unresolved conflict and never treats voting as confirmation", () => {
  const third = make("third", { phones: [other] });
  expect(nextResearch(resolveIdentity([a], [], blocked), 2)).toBeTruthy();
  const conflict = resolveIdentity([a, third], [], blocked);
  expect(conflict.phone.conflict).toBe(true);
  expect(conflict.email.conflict).toBe(false);
  expect(nextResearch(conflict, 2)).toBeNull();
  const vote = resolveIdentity([a, b, third], [], blocked);
  expect(vote.grade).toBe("Review");
  expect(nextResearch(vote, 3)).toBeTruthy();
  const direct = resolveIdentity(
    [a, b],
    [{ field: "email", value: email, outcome: "confirmed", on }],
    blocked,
  );
  expect(direct.email.candidates[0].grade).toBe("Confirmed");
  expect(direct.phone.candidates[0].grade).toBe("High");
});

it("compares existing records without a provider or automatic CRM write", () => {
  const s = { name: facts.ownerRecord, facts, history: [] };
  const view = researchView(s, "parcel", blocked)!;
  const values = {
    authorized: true,
    name: profile.fullName,
    address: profile.currentAddress,
    on,
    reference: "Operator record",
    origin: "original.invalid",
    phone,
    email,
  };
  const saved = manualRecord(view, values, blocked);
  const history = [{ ...saved, action: "identity_record" }];
  const next = researchView({ ...s, history }, "parcel", blocked)!;
  expect(next.resolution.grade).toBe("Moderate");
  expect(next.attempts).toBe(0);
  expect(() => manualRecord(next, values, blocked)).toThrow(/already/);
  expect(() =>
    manualRecord(view, { ...values, authorized: false }, blocked),
  ).toThrow();
  expect(() =>
    manualRecord(view, { ...values, phone: "***" }, blocked),
  ).toThrow();
  expect(() =>
    reviewRecord(next, {
      ...values,
      outcome: "confirmed",
      field: "phone",
      value: other,
    }),
  ).toThrow();
  expect(
    researchView({ ...s, history }, "otherParcel", blocked)?.resolution.records,
  ).toEqual([]);
  const verdict = reviewRecord(next, {
    ...values,
    outcome: "confirmed",
    field: "phone",
    value: phone,
  });
  expect(
    researchView(
      {
        ...s,
        history: [...history, { ...verdict, action: "identity_review" }],
      },
      "parcel",
      blocked,
    )?.resolution.phone.candidates[0].grade,
  ).toBe("Confirmed");
});

it("uses stored provenance, excludes masked-only searches, and refuses stale or unfinished jobs", () => {
  vi.stubEnv("PORT_APIFY_APPROVED", "AnyWho,ThatsThem,USPhoneBook,Whitepages");
  vi.stubEnv(
    "PORT_APIFY_ORIGINS",
    "AnyWho=first.invalid,USPhoneBook=first.invalid,Whitepages=third.invalid",
  );
  const job = {
    action: "apify_lookup",
    source: "AnyWho",
    anchor,
    on,
    origin: a.origin,
    at: new Date(),
    status: "SUCCEEDED",
    clean: true,
    finding: a.finding,
  };
  const s = { name: facts.ownerRecord, facts, history: [job] };
  expect(researchView(s, "parcel", blocked)?.sources).toEqual(["Whitepages"]);
  vi.stubEnv("PORT_APIFY_ORIGINS", "");
  const unmapped = researchView(s, "parcel", blocked)!;
  expect(unmapped.sources).toEqual([]);
  expect(unmapped.hold).toMatch(/unknown/i);
  for (const patch of [
    { clean: false },
    { anchor: undefined },
    { status: "FAILED" },
  ]) {
    const r = researchView(
      { ...s, history: [{ ...job, ...patch }] },
      "parcel",
      blocked,
    )!;
    expect(r.sources).toEqual([]);
    expect(r.resolution.phone.candidates).toEqual([]);
  }
});

it("counts reviewed outcomes once, separates confidence bands and hides costs for unknown charges", () => {
  const row = (action: string, data: object, time: number) => ({
    seller: "seller",
    source: "research" as const,
    action,
    data,
    time,
  });
  const common = {
    key: "parcel",
    field: "phone",
    value: phone,
    reference: "direct reply",
    grade: "High",
  };
  const rows = [
    row("apify_lookup", { actualMicros: 1500 }, 1),
    row("identity_review", { ...common, outcome: "confirmed" }, 2),
    row("identity_review", { ...common, outcome: "confirmed" }, 3),
    row(
      "identity_review",
      { ...common, value: other, grade: "Moderate", outcome: "wrong" },
      4,
    ),
  ];
  expect(scorecard(rows).identity).toMatchObject({
    confirmedPaid: 1,
    costMicros: 1500,
    high: { p: 0 },
    moderate: { p: 1 },
    wrong: { p: 0.5 },
  });
  expect(
    scorecard([...rows, row("apify_lookup", {}, 5)]).identity.costMicros,
  ).toBeNull();
  expect(scorecard([]).identity.wrong.p).toBeNull();
});
