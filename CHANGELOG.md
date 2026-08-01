# Changelog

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
