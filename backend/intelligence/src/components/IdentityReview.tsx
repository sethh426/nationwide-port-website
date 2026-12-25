import React from "react";
import type { Resolution } from "../../server/owner-identity";

type Props = {
  resolution?: Resolution;
  revision: string;
  canResearch: boolean;
  execute: (action: string, values: Record<string, unknown>) => void;
};
function evidence(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  const values = Object.fromEntries(new FormData(e.currentTarget));
  return { ...values, authorized: !!values.authorized };
}
function Reference({ direct = false }: { direct?: boolean }) {
  return (
    <>
      <div className="acq-fields">
        <label>
          Evidence date
          <input name="on" type="date" required />
        </label>
        <label>
          Record reference
          <input name="reference" required maxLength={1000} />
        </label>
      </div>
      <label>
        <input name="authorized" type="checkbox" required />{" "}
        {direct
          ? "I checked direct evidence for this specific contact."
          : "I verified permitted use and traced this record to its original source."}
      </label>
    </>
  );
}
export function IdentityReview({
  resolution: r,
  execute,
  revision,
  canResearch,
}: Props) {
  if (!r)
    return (
      <p>
        Check two current ownership records and save the individual’s name and
        mailing address in step 1. Review joint owners, trusts and companies
        manually.
      </p>
    );
  return (
    <>
      <div className="acq-signal">
        <strong>
          Owner contact review ·{" "}
          {r.records.length ? r.grade : "Awaiting evidence"}
        </strong>
        {r.withheld && <p>Suppressed or incorrect contact withheld.</p>}
        {r.conflict && (
          <p>
            Sources disagree or list multiple contacts. Check the original
            records.
          </p>
        )}
        {r.records.map((row, i) => (
          <p key={i}>
            {row.source} · {row.on} · {row.origin || "Origin unverified"}
            <br />
            {row.grade} · {row.reason}
          </p>
        ))}
        <p>
          High requires two independent sources. Only a documented direct
          response confirms a channel. Reporting a wrong party clears that saved
          value. No search saves a CRM contact or sends a message.
        </p>
      </div>
      {(["phone", "email"] as const).map((field) => (
        <div key={field}>
          <small>
            {field === "phone" ? "Phone" : "Email"} ·{" "}
            {r[field].conflict
              ? "Check conflicting values"
              : r[field].candidates.length
                ? "Review"
                : "No match"}
          </small>
          {r[field].candidates.map((c) => (
            <details key={c.value}>
              <summary>
                {c.grade} ·{" "}
                {field === "phone" ? "••• " + c.value.slice(-4) : "•••@•••"}
                {" · "}
                {c.sources.join(", ")}
              </summary>
              <p>{c.value}</p>
              {c.sources.length > 1 && !c.independent && (
                <p>Source independence has not been established.</p>
              )}
              <form
                autoComplete="off"
                onSubmit={(e) =>
                  execute("identityReview", {
                    ...evidence(e),
                    revision,
                    field,
                    value: c.value,
                  })
                }
              >
                <label>
                  Direct evidence
                  <select name="outcome" required defaultValue="">
                    <option value="" disabled>
                      Select outcome
                    </option>
                    {c.grade !== "Confirmed" && (
                      <option value="confirmed">
                        Owner confirmed this channel
                      </option>
                    )}
                    <option value="wrong">
                      Wrong party · withhold this contact
                    </option>
                  </select>
                </label>
                <Reference direct />
                <button>Record outcome</button>
              </form>
            </details>
          ))}
        </div>
      ))}
      {canResearch && (
        <details>
          <summary>Compare an existing record · no Apify charge</summary>
          <form
            autoComplete="off"
            onSubmit={(e) =>
              execute("identityRecord", {
                ...evidence(e),
                revision,
              })
            }
          >
            <p>
              Copy the profile as shown. Use the original publisher’s domain
              even when another website republishes it. Include the full address
              and at least one channel.
            </p>
            <div className="acq-fields">
              <label>
                Original domain
                <input name="origin" required placeholder="publisher.example" />
              </label>
              <label>
                Profile name
                <input name="name" required />
              </label>
              <label>
                Current street, unit, city, state and ZIP
                <input name="address" required />
              </label>
              <label>
                Profile phone
                <input name="phone" type="tel" />
              </label>
              <label>
                Profile email
                <input name="email" type="email" />
              </label>
            </div>
            <Reference />
            <button>Compare and save evidence</button>
          </form>
        </details>
      )}
    </>
  );
}
