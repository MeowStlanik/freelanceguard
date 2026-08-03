# FreelanceGuard Test Plan

## Deterministic tests

Run:

```bash
pnpm test:contract      # or: python tests/run_tests.py
```

28 cases cover requirement limits and the requirement digest, authorship-token derivation, evidence-bundle parsing and canonicalisation, content-fingerprint stability, payout derivation and the truncation cap, the narrative citation binding, the full consensus key, and refund gates.

## Bradbury integration flow

1. Deploy the current contract revision to a **new** address (the `Deal` schema changed in 1.2.0).
2. Create a funded deal with two to six requirements.
3. Copy the authorship token from the deal drawer and publish it inside the artifact.
4. Submit one to three stable public HTTPS sources from the freelancer account.
5. Trigger `resolve` and verify accepted execution.
6. Confirm `resolve_attempts == 1` and `review_refund_at > deadline`.
7. Confirm the UI displays the score, payout bucket, criterion vector, citation prefix, narrative, evidence fingerprint, leader-observed digest and consensus key.
8. Wait for the challenge window in a shortened local test, or use the client-accept path for transfer testing.

## Evidence and authorship cases

- Submit a source that does **not** carry the authorship token; verify `NEEDS_REVIEW` and `authorship_bound == false`, with no funds moved.
- Add the token to the artifact, retry `resolve`, and verify the deal now reaches a payout band.
- Submit a token issued for a different deal; verify it does not bind.
- Submit three sources and verify all three appear in the stored `sources` and in the drawer.
- Submit a source longer than 20,000 characters; verify `evidence_truncated == true` and that a perfect review is capped at 75% rather than 100%.
- Submit an `http://` URL and verify the contract rejects the submission.

## Liveness cases

- Make a source temporarily unavailable and verify `NEEDS_REVIEW`.
- Call `resolve` again and verify the attempt count increments.
- Verify each inconclusive attempt extends `review_refund_at`.
- Verify the client cannot refund before `review_refund_at`.
- Verify no more than three review attempts are accepted per phase.
- Verify resubmission before the original deadline clears both review records.
- Verify that when validators cannot agree the transaction leaves state unchanged and `resolve` can be called again.

## Consensus cases

- Different criterion vectors with the same payout bucket and FAIL count must **not** be equivalent (this is the 1.2.0 change).
- Identical vectors with scores 6 apart in the same band must be equivalent.
- Different payout buckets must not be equivalent.
- A different source list or content fingerprint must not be equivalent.
- Disagreement about truncation must not be equivalent.
- A differing byte-exact digest alone must remain equivalent.
- A narrative citing criteria other than the endorsed vector must be rejected.
- Any `UNKNOWN` must map to `NEEDS_REVIEW`.

## Authorization and transfer cases

- wrong account submits work;
- client and freelancer are the same account;
- zero-value deal creation;
- a brief with seven requirement lines;
- refund from a non-client account;
- finalize before challenge expiry;
- second dispute attempt;
- any action after settlement;
- settlement transfers sum exactly to the escrow amount.
