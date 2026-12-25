import React from "react";
import type { demandCard } from "../../server/buyer-review";
type Card = ReturnType<typeof demandCard>;
const labels: Record<string, string> = {
  state: "State",
  flCounty: "Florida DOR county",
  town: "Town",
  zip: "ZIP",
  section: "Allowed units (|)",
  excludedSections: "Excluded units (|)",
  minAcres: "Minimum acres",
  maxAcres: "Maximum acres",
  budget: "Ceiling in USD",
  strictBudget: "Strict ceiling",
  expires: "Expires on",
  notes: "Other restrictions",
};
export function BuyerReview({
  rows,
  save,
}: {
  rows: Card[];
  save: (data: object) => void;
}) {
  const due = rows.filter((x) => x.status !== "Current");
  if (!rows.length) return null;
  return (
    <details>
      <summary>
        Buyer reconfirmation · {due.length} of {rows.length} need review
      </summary>
      <p>
        Reconfirm each area every 30 days. Pause a row as soon as the buyer
        changes requirements. Record the new terms only after direct
        confirmation.
      </p>
      {rows.map((x) => {
        const key = { buyer: x.buyer, index: x.index, revision: x.revision };
        return (
          <details key={x.buyer + "-" + x.index + "-" + x.revision}>
            <summary>
              {x.name} · {x.rules.town} {x.rules.state} {x.rules.zip} ·{" "}
              {x.status}
            </summary>
            <p>
              Last confirmation {x.confirmedOn || "unknown"} · criteria{" "}
              {x.index + 1}
            </p>
            {x.status !== "Paused" && (
              <button
                type="button"
                onClick={() => save({ ...key, pause: true })}
              >
                Pause these criteria
              </button>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const { source, confirmedOn, confirmed, ...rules } =
                  Object.fromEntries(new FormData(e.currentTarget));
                save({
                  ...key,
                  source,
                  confirmedOn,
                  confirmed: !!confirmed,
                  rules,
                });
              }}
            >
              <div className="acq-fields">
                {Object.entries(x.rules).map(([key, value]) => (
                  <label key={key}>
                    {labels[key]}
                    {key === "strictBudget" ? (
                      <select name={key} defaultValue={String(value || false)}>
                        <option value="false">Up to</option>
                        <option value="true">Below</option>
                      </select>
                    ) : (
                      <input
                        autoComplete="off"
                        name={key}
                        type={key === "expires" ? "date" : "text"}
                        defaultValue={String(value)}
                        required={key === "state"}
                      />
                    )}
                  </label>
                ))}
                <label>
                  Confirmed on
                  <input name="confirmedOn" type="date" required />
                </label>
                <label>
                  Buyer communication reference
                  <input
                    name="source"
                    autoComplete="off"
                    required
                    maxLength={1000}
                  />
                </label>
              </div>
              <label>
                <input type="checkbox" name="confirmed" required /> The buyer
                confirmed this entire row.
              </label>
              <button>Save confirmed criteria</button>
            </form>
          </details>
        );
      })}
    </details>
  );
}
