# FreelanceGuard

**Consensus-backed escrow for digital freelance work, built on GenLayer.**

FreelanceGuard lets a client lock GEN against a plain-English brief, lets a freelancer publish a bound public evidence bundle, and lets GenLayer validators adjudicate that evidence before funds move. Settlement uses deterministic payout bands: **100%, 75%, 50%, 25%, or 0%**.

The repository contains an Intelligent Contract, deterministic tests, a responsive React application, Bradbury deployment instructions, and an evidence runbook for the GenLayer Projects submission.

> Testnet software. It is not legal advice and should not hold real-world value without a professional audit.

## Why GenLayer is essential

A conventional EVM contract cannot open a deployed website, inspect a repository or article, understand a natural-language brief, and reach consensus on whether the work matches it. FreelanceGuard puts that decisive workflow inside the Intelligent Contract:

1. `gl.nondet.web.render()` fetches every source in the evidence bundle.
2. Each source is whitespace-canonicalised, hashed and content-fingerprinted.
3. The leader evaluates up to six numbered requirements with an LLM.
4. Validators independently re-fetch, re-fingerprint and re-evaluate the same bundle.
5. The equivalence check compares the **complete criterion vector**, the evidence bundle, the authorship binding, and the payout bucket.
6. Deterministic contract code — not model-provided verdict fields — derives the payout and transfers.

## Product flow

1. **Create a deal** — the client escrows GEN, chooses a freelancer, writes two to six observable requirements, and sets a deadline. The contract commits to a requirement digest and issues a per-deal authorship token.
2. **Publish bound evidence** — the freelancer submits one to three public HTTPS sources (deployment, repository, article, report, documentation). At least one must carry the deal's authorship token.
3. **Resolve** — any account may trigger validator review. If a source is unavailable, unbound or ambiguous, the deal becomes `NEEDS_REVIEW` and can be retried up to three times.
4. **Dispute once** — either party may submit a reasoned appeal. Validators perform a fresh review without deferring to the first result.
5. **Finalize** — after the 12-hour challenge window, the contract splits escrow according to the final payout band.

A submitted deal receives a protected review window until at least 24 hours after the original deadline. Every inconclusive review extends that protection by another 24 hours, preventing the client from waiting for the deadline and immediately refunding delivered work.

## Consensus design

The model returns only evidence-oriented fields:

```json
{
  "score": 82,
  "criterion_vector": "C1:PASS|C2:PASS|C3:FAIL",
  "reasoning": "Concise evidence-grounded explanation"
}
```

The contract normalizes the result and derives settlement:

| Evidence result | Deterministic outcome |
|---|---:|
| Score ≥ 90, every criterion `PASS`, evidence read in full | 100% |
| Score ≥ 90, every criterion `PASS`, evidence truncated | 75% |
| Score ≥ 75 | 75% |
| Score ≥ 50 | 50% |
| Score ≥ 25 | 25% |
| Score < 25 | 0% |
| Any `UNKNOWN`, unreachable source, malformed output, or missing authorship token | `NEEDS_REVIEW`, no settlement |

### What validators actually endorse

Every stored review carries the consensus key it was accepted under, so the audit trail states its own strength:

```text
fgc-v2|sources:eq|content-fingerprint:eq|authorship-tag:eq|evidence-truncation:eq
      |criterion-vector:exact|score:+-8|payout-bucket:eq|reasoning:cites-endorsed-vector
```

A validator agrees only when its own independent run matches the leader on all of:

- the evidence bundle — the same source list, in the same order;
- the **content fingerprint** of every source;
- whether the authorship token was found;
- whether any source had to be truncated;
- the **complete criterion vector**, compared element by element;
- the score within ±8, *and* the identical payout bucket, so the tolerance can never move a decision across a band;
- the narrative's binding to the endorsed vector.

Two validators can therefore no longer settle a deal while privately disagreeing about *which* requirement failed. If they disagree on the substantive failure, the transaction does not settle — it rotates the leader and, failing that, leaves state unchanged for a retry.

### The stored narrative

Reasoning is free text, so the contract makes the part that matters non-negotiable. Every stored narrative is prefixed with a contract-generated citation derived from the endorsed vector:

```text
[Failed: C4; Unknown: none] The public page is responsive and deployed, but no
observable analytics integration was found at any source.
```

`_is_valid_evaluation` re-derives that prefix on every node, so a leader cannot attach a story about criteria the validators never endorsed. Validators additionally run the node operator's `EqComparative` template over the two narratives; that check strengthens the guarantee but is not what the consensus key claims, because a node may not expose the template.

## Evidence model

A single mutable page is not a sufficient evidence model for the range of digital deliverables clients buy, so the contract does four things instead:

- **Bundle, not page.** Up to three public HTTPS sources are fetched per review, each read up to 20,000 canonicalised characters. A deployment, its repository and its documentation can be judged together.
- **Authorship binding.** `create_deal` derives `FG-<id>-<12 hex>` from the contract address, deal id, both parties and the requirement digest. At least one source must contain that token, so an unrelated public page cannot be replayed as evidence, and evidence for one deal cannot be reused for another. Missing token ⇒ `NEEDS_REVIEW`, always.
- **Requirement commitment.** `spec_digest` is a SHA-256 over the numbered requirements, written when the escrow is funded.
- **Two levels of evidence integrity.**
  - `evidence_fingerprint` — a frequency-head fingerprint of what each source *says*, tolerant of counters, relative timestamps and rotating chrome. It is inside the consensus key: every validator reproduced it.
  - `evidence_digest` — the byte-exact SHA-256 of what the leader fetched. It is stored labelled `LEADER_OBSERVED` and deliberately **excluded** from the consensus key, because two honest nodes fetch a live URL at different moments and cannot be required to match byte for byte.
- **Truncation is a settlement input.** If any source exceeded the readable limit, `evidence_truncated` is part of the consensus key and the outcome is capped at 75%: a full payout requires evidence the adjudicator could read completely.

## State model

```text
OPEN --submit_work--> SUBMITTED --resolve--> RESOLVED
  |                         |
  |                         +--unclear--> NEEDS_REVIEW
  |                                           |       |
  |                                     retry resolve  resubmit before deadline
  |                                           |       |
  +--deadline--> REFUNDED                     +-------+

RESOLVED --dispute once--> RESOLVED --challenge expires--> SETTLED
```

Refund rules:

- `OPEN`: refundable after the original deadline;
- `SUBMITTED` or `NEEDS_REVIEW`: refundable only after `review_refund_at`;
- `RESOLVED`: never refundable through expiry; it must be finalized or disputed.

## Security and liveness choices

- Submitted pages are explicitly treated as **untrusted evidence**, not instructions.
- The authorship token is stated in the prompt to be proof of publication only, never proof that a requirement was met.
- Each source is capped at 20,000 characters; briefs, URLs, dispute notes, and narratives are bounded.
- Requirements receive deterministic IDs (`C1`…`C6`), and incomplete vectors become `NEEDS_REVIEW`. A brief with more than six requirement lines is rejected instead of silently clipped.
- The contract ignores model-supplied payout or verdict fields and derives them deterministically.
- `NEEDS_REVIEW` never transfers funds and can be retried.
- A submission cannot be refunded at the original deadline; review protection is stored on-chain.
- Only the designated freelancer may submit evidence; only the client may manually accept or claim an eligible expiry refund.

## Repository layout

```text
contracts/freelance_guard.py        Intelligent Contract
frontend/                           React + Vite application
frontend/src/lib/genlayer.ts        Bradbury wallet/read integration
tests/test_decision_helpers.py      deterministic policy tests
docs/ARCHITECTURE.md                trust and consensus design
docs/DEPLOYMENT.md                  Bradbury and frontend deployment
docs/DEMO_RUNBOOK.md                create → submit → resolve evidence flow
EVIDENCE.md                         submission evidence checklist
```

## Local development

### Prerequisites

- Node.js 22+
- pnpm 11+
- Python 3.11+
- GenLayer CLI 0.39+
- a browser wallet funded with Bradbury testnet GEN

### Install and test

```bash
pnpm install
pnpm test:contract
pnpm build
pnpm dev          # http://localhost:3000
```

The frontend pins `genlayer-js` to `1.1.8`, uses a one-day `minimumReleaseAge`, and pre-approves only the Vite/esbuild build script.

Without `VITE_CONTRACT_ADDRESS`, the UI starts in demo mode. Demo mode is not valid submission evidence.

## Deploy to Bradbury

```powershell
genlayer account use bradbury

genlayer deploy `
  --contract ".\contracts\freelance_guard.py" `
  --rpc "https://rpc-bradbury.genlayer.com"
```

The stored `Deal` schema changed in 1.2.0, so this revision requires a **new** contract address.

Create `frontend/.env`:

```dotenv
VITE_CONTRACT_ADDRESS=0xYOUR_DEPLOYED_CONTRACT
VITE_NETWORK=testnetBradbury
```

Then build and host the frontend. Follow [`docs/DEMO_RUNBOOK.md`](docs/DEMO_RUNBOOK.md) to produce the required live app, deployment transaction, successful `resolve` transaction, and demo video.

## Public contract methods

| Method | Who | Purpose |
|---|---|---|
| `create_deal(freelancer, title, spec_text, deadline)` | client, payable | Escrow GEN, commit the requirements, issue the authorship token |
| `submit_work(deal_id, submission_urls)` | freelancer | Submit or resubmit a bundle of 1–3 public HTTPS sources |
| `resolve(deal_id)` | anyone | Run or retry validator adjudication |
| `dispute(deal_id, dispute_note)` | either party | Run the one allowed appeal |
| `finalize(deal_id)` | anyone | Settle after the challenge window |
| `client_accept(deal_id)` | client | Immediately pay 100% after submission |
| `refund_expired(deal_id)` | client | Refund only after the applicable refund gate |
| `get_deal(deal_id)` | view | Return the typed `Deal` state, including both `Review` records |
| `get_deal_count()` | view | Return the number of created deals |
| `get_consensus_key()` | view | Return the consensus key this revision enforces |

`submission_urls` is a newline-, comma- or space-separated list; the contract re-parses and de-duplicates it deterministically.

## Tests

`python tests/run_tests.py` runs 28 deterministic cases covering:

- requirement limits, numbering and the requirement digest;
- authorship-token derivation and the "unbound artifact never settles" rule;
- evidence-bundle parsing, HTTPS validation and canonicalisation;
- content-fingerprint stability under volatile page chrome;
- payout derivation, the truncation cap and `UNKNOWN` safety;
- the narrative citation binding, including rejection of a tampered narrative;
- the consensus key: exact-vector agreement, score tolerance inside a band, rejection of a different bundle, bucket or truncation state, and deliberate indifference to the leader-only byte digest;
- refund gates for submitted and inconclusive deals.

```bash
pnpm test:contract
```

## Known limitations

- Text rendering cannot capture interactive behaviour, private repositories, or files behind authentication; those parts of a deliverable remain out of scope for automated adjudication.
- Requiring exact criterion-vector agreement trades liveness for honesty: when two models genuinely disagree about which requirement failed, nothing settles and the review must be retried or the escrow left to its refund gate.
- The content fingerprint is a heuristic. It is tolerant by design, so a small substantive edit between two fetches may still pass.
- Natural-language adjudication remains probabilistic; consensus reduces variance but is not legal certainty.
- This testnet implementation has not received a third-party audit.

## License

MIT. See [`LICENSE`](LICENSE).

## Live Bradbury deployment

Revision 1.2.0:

- Live application: https://freelanceguard-frontend.vercel.app
- Contract address: `0x3874d0008684918a425920E89A040C8571f01eEC`
- Deployment transaction: [`0xc99da2f9…f11ffef`](https://explorer-bradbury.genlayer.com/tx/0xc99da2f918555c1cca3d067adfc3b8bd5bddf983c68e1a554e3ff129af11ffef)
- Explorer contract: https://explorer-bradbury.genlayer.com/address/0x3874d0008684918a425920E89A040C8571f01eEC
- Network: Testnet Bradbury (chain ID 4221)

Revision 1.1.0 (`0x699c8e86C85B75F5e635B8a55d3f3f9f5D11b921`) is superseded and
runs the old consensus key; it is not compatible with this frontend.
