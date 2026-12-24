import { createHash } from "node:crypto";
import { Hold } from "./lookup.js";
export const fingerprint = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export function deliveryConfig(state: string) {
  const host = process.env.PORT_DS_HOST ?? "";
  const account = process.env.PORT_DS_ACCOUNT ?? "";
  const template = process.env["PORT_DS_TEMPLATE_" + state] ?? "";
  if (
    !/^(demo|[a-z]+[0-9]*)\.docusign\.net$/.test(host) ||
    !process.env.PORT_DS_TOKEN ||
    ![account, template].every((v) => /^[a-f0-9-]{36}$/i.test(v))
  )
    throw new Hold("Configure DocuSign account and approved state template");
  return { host, account, template };
}
async function ds(state: string, path: string, method = "GET", body?: object) {
  const { host, account } = deliveryConfig(state);
  const r = await fetch(
    "https://" +
      host +
      "/restapi/v2.1/accounts/" +
      account +
      "/envelopes" +
      path,
    {
      method,
      headers: {
        Authorization: "Bearer " + process.env.PORT_DS_TOKEN,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    },
  );
  if (!r.ok)
    throw new Hold(
      "DocuSign response uncertain. Check the account before repeating.",
    );
  return r.json();
}
export type Terms = {
  state: string;
  name: string;
  email: string;
  parcel: string;
  property: string;
  price: string;
  title: string;
  closing: string;
  deposit: string;
  inspection: string;
  assignment: string;
};
export async function draft(t: Terms, transactionId: string) {
  const { template } = deliveryConfig(t.state);
  const textTabs = Object.entries(t).map(([tabLabel, value]) => ({
    tabLabel,
    value,
    locked: "true",
  }));
  const r = await ds(t.state, "", "POST", {
    transactionId,
    templateId: template,
    status: "created",
    templateRoles: [
      { roleName: "Seller", name: t.name, email: t.email, tabs: { textTabs } },
    ],
  });
  if (!/^[a-f0-9-]{36}$/i.test(r.envelopeId) || r.status !== "created")
    throw new Hold("Draft creation not verified");
  return r.envelopeId as string;
}
export async function verifyDraft(t: Terms, id: string) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Hold("Invalid draft");
  const [envelope, recipients] = await Promise.all([
    ds(t.state, "/" + id),
    ds(t.state, "/" + id + "/recipients?include_tabs=true"),
  ]);
  const s = recipients.signers?.[0];
  if (
    envelope.status !== "created" ||
    Number(recipients.recipientCount) !== 1 ||
    s?.name !== t.name ||
    s?.email !== t.email ||
    s?.roleName !== "Seller" ||
    !s.tabs?.signHereTabs?.length
  )
    throw new Hold(
      "Check draft status, signature fields and sole seller recipient",
    );
  for (const [label, value] of Object.entries(t)) {
    const tabs = s.tabs.textTabs?.filter((x: any) => x.tabLabel === label);
    if (
      tabs?.length !== 1 ||
      tabs[0].value !== value ||
      String(tabs[0].locked) !== "true"
    )
      throw new Hold("Missing or changed contract field " + label);
  }
  if (!envelope.lastModifiedDateTime)
    throw new Hold("Missing envelope revision");
  return fingerprint([
    id,
    t,
    envelope.lastModifiedDateTime,
    deliveryConfig(t.state),
  ]);
}
export async function send(t: Terms, id: string) {
  if (process.env.PORT_DS_SEND !== "enabled" || !/^[a-f0-9-]{36}$/i.test(id))
    throw new Hold("Delivery disabled");
  await ds(t.state, "/" + id, "PUT", { status: "sent" });
  return deliveryStatus(t.state, id);
}
export async function deliveryStatus(state: string, id: string) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Hold("Invalid envelope");
  const result = await ds(state, "/" + id);
  return String(result.status);
}
