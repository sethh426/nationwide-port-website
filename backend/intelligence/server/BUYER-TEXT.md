# Buyer text intake

Open Buyers in the private PORT admin. Paste criteria with one supported Florida
area per line, then extract and review. The intake saves paused drafts by default.
A direct buyer confirmation reference, date and explicit operator attestation are
required to mark criteria confirmed. Tiered or ambiguous rows remain unconfirmed
until resolved in the existing buyer review or CSV workflow.

The release build downloads the Qwen2.5-0.5B-Instruct tokenizer from Hugging Face
at a pinned revision and verifies both files by SHA-256. The private service loads
it once and counts the pasted text without chat templates, padding or truncation.
The limit is 1,024 tokens and 12 KB. Buyer text is processed locally and is never
sent to Hugging Face. This intake uses deterministic evidence extraction and
local tokenization; no language-model inference endpoint or paid API is enabled.

The production connection check reports whether the packaged tokenizer loads.
The existing matching workflow retains buyer notes and requires review of
additional restrictions. The intake does not create outreach or contracts.

## Controls and rollback

The authenticated admin endpoint limits request size and frequency. Previewing
does not write records. Saving uses the existing encrypted buyer import and
requires explicit confirmation for current demand. Tests cover token counts,
ambiguous areas, opt-outs, tiered prices and unconfirmed saves.

Measure token count per preview and the number of drafts held for review.
If the intake fails, use the existing CSV workflow or roll back to the previous
private release. No database migration is required.
