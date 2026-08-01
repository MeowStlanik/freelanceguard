# FreelanceGuard Architecture

## Trust boundary

The client and freelancer are mutually untrusted. The submitted URL is untrusted. The frontend is untrusted and has no authority over settlement beyond signing contract calls. GenLayer validator consensus is the adjudication authority; deterministic contract code is the transfer authority.

## Intelligent Contract responsibilities

`contracts/freelance_guard.py` owns:

- escrow balances and transfer rules;
- deal lifecycle and authorization;
- two to six numbered requirements;
- evidence fetching and prompt-injection boundaries;
- initial and appeal review prompts;
- response normalization and deterministic payout derivation;
- low-entropy validator equivalence;
- retryable `NEEDS_REVIEW` handling;
- protected refund timing;
- auditable initial and appeal reasoning.

## Validator workflow

For each review, the leader:

1. fetches the HTTPS artifact as text;
2. truncates it to a bounded size;
3. treats all artifact text as untrusted data;
4. evaluates every deterministic criterion ID;
5. returns a score, criterion vector, and concise reasoning;
6. lets contract code derive the verdict and payout.

Each validator repeats the complete fetch-and-evaluate function. It does not merely validate JSON formatting or ask whether the leader's answer sounds plausible.

## Equivalence principle

The initial design compared an entire criterion vector and score tolerance. That was too high entropy for heterogeneous models. The current contract compares only:

- the deterministic decision bucket;
- the exact number of failed requirements.

The full vector and reasoning are still stored for transparency. This preserves independent judgment while reducing avoidable leader rotations caused by two models identifying different failed criteria but reaching the same economic outcome.

## Liveness and refund protection

A freelancer may submit only before the deal deadline. Once submitted:

- `review_refund_at` is set to the original deadline plus 24 hours;
- the client cannot use `refund_expired` before that timestamp;
- anyone may call `resolve`;
- `NEEDS_REVIEW` may be retried up to three times;
- each inconclusive review extends `review_refund_at` to at least 24 hours after that attempt;
- the freelancer may resubmit before the original deadline, resetting the review history.

This prevents deadline sniping while avoiding a permanent lock if evidence remains unavailable.

## Appeal behavior

A successful initial review enters a 12-hour challenge window. Either party may use one appeal. If the appeal returns `NEEDS_REVIEW`, subsequent `resolve` calls retry the appeal phase rather than overwriting it with a new initial phase.

## Frontend

The React application uses:

- a public Bradbury client for reads and receipts;
- a wallet-backed Bradbury client for signed writes;
- `client.connect("testnetBradbury")` for network switching;
- `estimateTransactionFeesForWrite()` before transaction submission;
- mandatory fee simulation for methods that emit funded transfers.

The frontend displays the protected refund timestamp, review-attempt count, retry action, challenge window, criterion vector, and reasoning.

## Settlement invariants

1. The contract never pays more than the escrowed amount.
2. Freelancer and client transfers sum exactly to the escrowed amount.
3. Unknown or malformed evidence cannot be finalized.
4. A submitted deal cannot be refunded at the original deadline.
5. A resolved deal cannot use the expiry-refund path.
6. Funds cannot be finalized while the challenge window is open.
7. Only one appeal is permitted.
8. A settled deal cannot be modified or paid twice.
9. Only the designated freelancer may submit evidence.
10. Only the client may manually accept or claim an eligible refund.

## Known limitations

- A single URL may not expose every file or interaction needed to judge a complex product.
- Dynamic sites, authentication walls, anti-bot protections, and transient outages can produce `NEEDS_REVIEW`.
- Natural-language adjudication remains probabilistic; consensus reduces variance but is not legal certainty.
- Fixed payout bands trade granularity for consensus reliability.
- This testnet implementation has not received a third-party audit.
