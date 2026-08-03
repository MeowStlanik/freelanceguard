# FreelanceGuard Architecture

## Trust boundary

The client and freelancer are mutually untrusted. The submitted sources are untrusted. The frontend is untrusted and has no authority over settlement beyond signing contract calls. GenLayer validator consensus is the adjudication authority; deterministic contract code is the transfer authority.

## Intelligent Contract responsibilities

`contracts/freelance_guard.py` owns:

- escrow balances and transfer rules;
- deal lifecycle and authorization;
- two to six numbered requirements and their digest;
- per-deal authorship-token derivation;
- evidence fetching, canonicalisation, fingerprinting and prompt-injection boundaries;
- initial and appeal review prompts;
- response normalization and deterministic payout derivation;
- the consensus key, and its persistence alongside every review;
- retryable `NEEDS_REVIEW` handling;
- protected refund timing.

## Validator workflow

For each review, the leader:

1. fetches every source in the bundle as text;
2. canonicalises whitespace and truncates each source to a bounded size;
3. records, per source, a content fingerprint and a byte-exact digest;
4. checks whether the deal's authorship token appears anywhere in the bundle;
5. treats all source text as untrusted data;
6. evaluates every deterministic criterion ID;
7. returns a score, criterion vector, and concise narrative;
8. lets contract code derive the verdict and payout.

Each validator repeats the complete fetch-and-evaluate function. It does not merely validate JSON formatting or ask whether the leader's answer sounds plausible.

## Equivalence principle

### What 1.1.0 did, and why it was not enough

Revision 1.1.0 compared only the deterministic decision bucket and the number of failed requirements. That was cheap and live, but it had a real defect: two validators could agree that the deal pays 75% with one failure while privately disagreeing about *which* requirement failed. The stored score, vector and narrative were then presented as a consensus-backed audit trail even though nothing had endorsed them.

### What 1.2.0 compares

```text
fgc-v2|sources:eq|content-fingerprint:eq|authorship-tag:eq|evidence-truncation:eq
      |criterion-vector:exact|score:+-8|payout-bucket:eq|reasoning:cites-endorsed-vector
```

| Field | Endorsement |
|---|---|
| Source list and order | Consensus — must be identical |
| Content fingerprint per source | Consensus — must be identical |
| Authorship token found | Consensus — must be identical |
| Evidence truncated | Consensus — must be identical |
| Criterion vector | Consensus — compared element by element |
| Score | Consensus — within ±8 **and** in the same payout band |
| Payout bucket | Consensus — must be identical |
| Narrative citation prefix | Consensus — re-derived from the endorsed vector on every node |
| Narrative free text | Semantic check via the `EqComparative` template, when the node exposes it |
| `evidence_digest` | **Leader-observed only**, stored labelled `LEADER_OBSERVED` |

The score tolerance cannot launder a decision across a band, because the derived bucket is compared separately and exactly.

Every review persists `consensus_key`, so a reader of on-chain state can see precisely which fields were endorsed rather than inferring it from the contract source at some revision.

### The cost

Requiring exact vector agreement is strictly less live than bucket agreement. When two models genuinely disagree about which criterion failed, the leader rotates; if no leader is accepted the transaction is undetermined and state is unchanged. That is the intended semantics: no substantive agreement, no settlement. `resolve` remains callable by anyone, does not consume an attempt when it fails to reach consensus, and the escrow still falls back to its refund gate.

## Evidence model

### Bundle

Up to three public HTTPS sources per submission, each read up to 20,000 canonicalised characters, presented to the model in separate `<SOURCE id="Sn" url="…">` blocks. This covers the common shape of a digital deliverable — a deployment, its repository, its documentation — instead of forcing all of it through one URL.

### Authorship binding

```text
proof_tag = "FG-" + deal_id + "-" + sha256(
    "freelanceguard-authorship-v2" | contract | deal_id | client | freelancer | spec_digest
)[:12].upper()
```

At least one source must contain the token. Consequences:

- an unrelated public page cannot be replayed as evidence for this deal;
- evidence accepted for one deal cannot be reused for another;
- the token is derived from the requirement digest, so it also binds the artifact to the brief that was funded.

The prompt states explicitly that the token proves publication only and is never evidence that a requirement was met.

### Integrity levels

`evidence_fingerprint` is a SHA-256 over the alphabetically sorted head of each source's word-frequency distribution (top 96 tokens of length ≥ 5). It is stable across counters, relative timestamps, session ids and rotating banners, and unstable across a materially different document. Because every validator reproduces it, it is inside the consensus key.

`evidence_digest` is the byte-exact SHA-256 of the canonicalised text. It is recorded for forensics, labelled `LEADER_OBSERVED`, and excluded from the consensus key — requiring byte equality between nodes fetching a live URL minutes apart would fail on honest pages.

This is an honest split rather than an immutable snapshot: the contract cannot pin a third-party URL. What it can do, and does, is record a cross-validated commitment to the content and a labelled record of exactly what the leader saw.

### Truncation

If any source exceeded the readable limit, `evidence_truncated` is true, it is part of the consensus key, the prompt instructs the adjudicator to treat unseen material as `UNKNOWN` or `FAIL`, and `_derive_outcome` caps the payout at 75%.

## Liveness and refund protection

A freelancer may submit only before the deal deadline. Once submitted:

- `review_refund_at` is set to the original deadline plus 24 hours;
- the client cannot use `refund_expired` before that timestamp;
- anyone may call `resolve`;
- `NEEDS_REVIEW` may be retried up to three times;
- each inconclusive review extends `review_refund_at` to at least 24 hours after that attempt;
- the freelancer may resubmit before the original deadline, clearing both review records.

## Appeal behavior

A successful initial review enters a 12-hour challenge window. Either party may use one appeal. If the appeal returns `NEEDS_REVIEW`, subsequent `resolve` calls retry the appeal phase rather than overwriting it with a new initial phase.

## Frontend

The React application uses:

- a public Bradbury client for reads and receipts;
- a wallet-backed Bradbury client for signed writes;
- `client.connect("testnetBradbury")` for network switching;
- a nested `Deal → Review` decoder that tolerates both snake_case and camelCase calldata keys.

The drawer surfaces the requirement digest, the copyable authorship token, the evidence bundle, per-review flags for authorship and truncation, the split between the consensus fingerprint and the leader-observed digest, and the full consensus key each review was accepted under.

## Settlement invariants

1. The contract never pays more than the escrowed amount.
2. Freelancer and client transfers sum exactly to the escrowed amount.
3. Unknown, unbound or malformed evidence cannot be finalized.
4. A truncated evidence bundle cannot produce a 100% payout.
5. A submitted deal cannot be refunded at the original deadline.
6. A resolved deal cannot use the expiry-refund path.
7. Funds cannot be finalized while the challenge window is open.
8. Only one appeal is permitted.
9. A settled deal cannot be modified or paid twice.
10. Only the designated freelancer may submit evidence.
11. Only the client may manually accept or claim an eligible refund.

## Known limitations

- Text rendering cannot capture interactive behaviour, private repositories, or files behind authentication.
- Dynamic sites, anti-bot protections, and transient outages can produce `NEEDS_REVIEW`.
- The content fingerprint is tolerant by construction; a small substantive edit between two fetches may still pass it.
- Exact-vector consensus reduces liveness, by design.
- Natural-language adjudication remains probabilistic; consensus reduces variance but is not legal certainty.
- Fixed payout bands trade granularity for consensus reliability.
- This testnet implementation has not received a third-party audit.
