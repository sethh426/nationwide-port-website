import React, { useState } from "react";
const next: Record<string, string> = {
  research: "offer_discussion",
  contract_review: "under_contract",
  under_contract: "title_review",
  title_review: "closing_scheduled",
  closing_scheduled: "closed",
};
const labels: Record<string, Record<string, string>> = {
  under_contract: {
    signedContract: "Signed purchase agreement reference",
    assignmentProof: "Executed assignment rights reference",
    diligenceDue: "Diligence deadline",
  },
  title_review: { titleProof: "Title file and review reference" },
  closing_scheduled: {
    placementProof: "Executed buyer placement and assignment reference",
    clearance: "Title clearance and funding reference",
  },
  closed: {
    settlementRef: "Final settlement statement reference",
    disbursementRef: "Unique escrow disbursement reference",
    costRef: "Actual cost records",
    statementFee: "Gross assignment fee USD",
    withheld: "Costs withheld at settlement USD",
    receivedCents: "Actual funds received USD",
    actualCosts: "All actual costs including partner payment and withholding USD",
    partnerPaidCents: "Actual partner payment USD (0 if none)",
  },
};
const money = ["statementFee", "withheld", "receivedCents", "actualCosts", "partnerPaidCents"];
export function TransactionEditor({
  deal,
  onUnauthorized,
  onSaved,
}: {
  deal: any;
  onUnauthorized: () => void;
  onSaved: () => void;
}) {
  const available = deal.policy
    ? next[deal.stage]
    : deal.stage === "research"
      ? next.research
      : undefined;
  const [choice, setStage] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const stage = choice === "cancelled" ? "cancelled" : (available ?? "");
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (
      stage === "closed" &&
      !window.confirm("Lock this closing and record the reconciled payment?")
    )
      return;
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    const data: any = {
      ...d,
      stage,
      buyerId: deal.buyerId,
      sellerId: deal.sellerId,
      confirmed: !!d.confirmed,
      receivedCents: null,
    };
    if (stage === "closed")
      for (const k of money) data[k] = Math.round(Number(d[k]) * 100);
    setBusy(true);
    try {
      const r = await fetch("/api/admin/transactions", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (r.status === 401) {
        onUnauthorized();
        return;
      }
      if (!r.ok) throw Error((await r.json()).error || "Review the evidence");
      setMessage("Transaction saved.");
      setStage("");
      onSaved();
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Review the milestone evidence.",
      );
    } finally {
      setBusy(false);
    }
  }
  const locked = ["closed", "cancelled"].includes(deal.stage);
  return (
    <details className="port-manager">
      <summary>Transaction · {deal.stage}</summary>
      {locked ? (
        <p>
          {deal.transactionEvidence}{" "}
          {deal.stage === "closed" &&
            (deal.reconciled
              ? "Payment reconciled"
              : "Historical payment requires review")}
        </p>
      ) : (
        <form onSubmit={save} key={deal.stage}>
          {!available && (
            <p>
              Complete qualification and written offer review in Acquisitions.
              An unapproved worksheet cannot advance to contract.
            </p>
          )}
          <label>
            Milestone
            <select
              value={stage}
              required
              onChange={(e) => setStage(e.target.value)}
            >
              {available ? (
                <option value={available}>
                  {available.replace(/_/g, " ")}
                </option>
              ) : (
                <option value="">Select a milestone</option>
              )}
              <option value="cancelled">Cancel transaction</option>
            </select>
          </label>
          <label>
            Title company
            <input
              name="titleCompany"
              maxLength={200}
              defaultValue={deal.titleCompany ?? ""}
            />
          </label>
          <label>
            {stage === "closed" ? "Actual closing date" : "Closing date"}
            <input
              name="closingDate"
              type="date"
              defaultValue={deal.closingDate ?? ""}
            />
          </label>
          {Object.entries(labels[stage] ?? {}).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                name={key}
                type={
                  key === "diligenceDue"
                    ? "date"
                    : money.includes(key)
                      ? "number"
                      : "text"
                }
                min={money.includes(key) ? 0 : undefined}
                step={money.includes(key) ? ".01" : undefined}
                maxLength={1000}
                required
              />
            </label>
          ))}
          <label>
            Milestone evidence
            <textarea name="evidence" required maxLength={2000} />
          </label>
          <label>
            <input required type="checkbox" name="confirmed" /> I verified this
            milestone and its source documents
            {stage === "closed"
              ? ", including the closing statement and actual escrow credit"
              : ""}
            .
          </label>
          <button disabled={busy}>Save milestone</button>
        </form>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
