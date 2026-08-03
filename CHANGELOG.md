# Changelog

## 1.2.0

Answers the review findings on the consensus key and the evidence model.

### Consensus

- Replaced bucket-plus-FAIL-count equivalence with a full consensus key: the complete criterion vector is now compared element by element, so validators can no longer settle a deal while disagreeing about which requirement failed.
- Added a ±8 score tolerance that is gated by exact payout-bucket equality, so the tolerance can never move a decision across a band.
- Bound the stored narrative to the endorsed vector with a contract-generated citation prefix that every validator re-derives; a narrative about other criteria is rejected.
- Added a semantic `EqComparative` gate over the two narratives, on nodes that expose the template.
- Persisted `consensus_key` with every review and exposed `get_consensus_key()`, so the audit trail states its own strength.

### Evidence

- `submit_work` now accepts a bundle of one to three public HTTPS sources instead of a single URL.
- Added a per-deal authorship token (`FG-<id>-<12 hex>`) derived from the contract, deal id, both parties and the requirement digest. Evidence that does not carry it can never settle.
- Added `spec_digest`, a commitment to the numbered requirements written when the escrow is funded.
- Added a cross-validated `evidence_fingerprint` (inside the consensus key) and a byte-exact `evidence_digest` (stored labelled `LEADER_OBSERVED` and deliberately outside it).
- Made truncation a settlement input: `evidence_truncated` is part of the consensus key and caps the payout at 75%.

### Contract state and API

- Restructured `Deal` around two nested `Review` records; this revision requires a new contract address.
- A brief with more than six requirement lines is now rejected instead of silently clipped.

### Frontend

- Multi-source submission form, copyable authorship token, requirement digest, per-review authorship/truncation flags, and a "what every validator reproduced" panel rendered from the on-chain consensus key.
- Nested `Deal → Review` decoding.
- Receipt waiting now allows 3 minutes and, past that, reports the write as *unconfirmed* instead of failed — an LLM adjudication can still be in `PROPOSING`/`COMMITTING` when the client stops waiting, and calling that an error contradicted what landed on chain. Unconfirmed writes start a background refresh so the decision appears on its own.
- Dev and preview servers now bind `0.0.0.0:3000`.

### Tests

- Expanded the deterministic suite from 11 to 28 cases.

## 1.1.0

- Added a 24-hour protected review window after the deal deadline.
- Extended review protection after inconclusive consensus attempts.
- Allowed `resolve()` retries from `NEEDS_REVIEW`, including appeal retries.
- Limited briefs to six observable requirements.
- Replaced full-vector/score equivalence with payout-bucket plus FAIL-count equivalence.
- Added `resolve_attempts` and `review_refund_at` to on-chain state and UI.
- Updated `get_deal()` to return the typed `Deal` structure.
- Updated `genlayer-js` from `0.27.8` to `1.1.8` and rechecked wallet, fee-estimation, receipt, and Bradbury APIs.
- Added an evidence checklist and Bradbury demo runbook.
- Expanded deterministic tests from 7 to 11 cases.
