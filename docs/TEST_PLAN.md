# FreelanceGuard Test Plan

## Deterministic tests

Run:

```bash
python -m pytest -q
```

The suite covers requirement limits, vector normalization, payout derivation, review fallbacks, low-entropy consensus keys, and refund gates.

## Bradbury integration flow

1. Deploy the current contract revision.
2. Create a funded deal with two to six requirements.
3. Submit a stable public HTTPS artifact from the freelancer account.
4. Trigger `resolve` and verify accepted execution.
5. Confirm `resolve_attempts == 1` and `review_refund_at > deadline`.
6. Confirm the UI displays score, payout bucket, criterion vector, and reasoning.
7. Wait for the challenge window in a shortened local test or use the client-accept path for transfer testing.

## Liveness cases

- Make the source temporarily unavailable and verify `NEEDS_REVIEW`.
- Call `resolve` again and verify the attempt count increments.
- Verify each inconclusive attempt extends `review_refund_at`.
- Verify the client cannot refund before `review_refund_at`.
- Verify no more than three review attempts are accepted per phase.
- Verify resubmission before the original deadline clears stale decisions.

## Consensus cases

- Different criterion vectors with the same payout bucket and FAIL count should be equivalent.
- Different payout buckets should not be equivalent.
- Same payout bucket but different FAIL counts should not be equivalent.
- Any `UNKNOWN` should map to `NEEDS_REVIEW`.

## Authorization and transfer cases

- wrong account submits work;
- client and freelancer are the same account;
- zero-value deal creation;
- refund from a non-client account;
- finalize before challenge expiry;
- second dispute attempt;
- any action after settlement;
- settlement transfers sum exactly to the escrow amount.
