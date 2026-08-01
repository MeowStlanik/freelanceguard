# FreelanceGuard

**Consensus-backed escrow for digital freelance work, built on GenLayer.**

FreelanceGuard lets a client lock GEN against a plain-English brief, lets a freelancer submit a public HTTPS deliverable, and lets GenLayer validators adjudicate the evidence before funds move. Settlement uses deterministic payout bands: **100%, 75%, 50%, 25%, or 0%**.

The repository contains an Intelligent Contract, deterministic tests, a responsive React application, Bradbury deployment instructions, and an evidence runbook for the GenLayer Projects submission.

> Testnet software. It is not legal advice and should not hold real-world value without a professional audit.

## Why GenLayer is essential

A conventional EVM contract cannot open a deployed website, inspect a repository or article, understand a natural-language brief, and reach consensus on whether the work matches it. FreelanceGuard puts that decisive workflow inside the Intelligent Contract:

1. `gl.nondet.web.render()` fetches the submitted artifact.
2. The leader evaluates up to six numbered requirements with an LLM.
3. Validators independently re-fetch and re-evaluate the same artifact.
4. The equivalence check compares a low-entropy settlement bucket and the number of failed requirements.
5. Deterministic contract codeвЂ”not model-provided verdict fieldsвЂ”derives the payout and transfers.

The complete criterion vector and reasoning remain on-chain for auditability, but they are not required to match byte-for-byte across different validator models.

## Product flow

1. **Create a deal** вЂ” the client escrows GEN, chooses a freelancer, writes two to six observable requirements, and sets a deadline.
2. **Submit work** вЂ” the freelancer publishes an HTTPS URL to a deployment, repository, article, report, or documentation page.
3. **Resolve** вЂ” any account may trigger validator review. If the source is temporarily unavailable or ambiguous, the deal becomes `NEEDS_REVIEW` and can be retried up to three times.
4. **Dispute once** вЂ” either party may submit a reasoned appeal. Validators perform a fresh review without deferring to the first result.
5. **Finalize** вЂ” after the 12-hour challenge window, the contract splits escrow according to the final payout band.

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
| Score в‰Ґ 90 and every criterion is `PASS` | 100% |
| Score в‰Ґ 75 | 75% |
| Score в‰Ґ 50 | 50% |
| Score в‰Ґ 25 | 25% |
| Score < 25 | 0% |
| Any `UNKNOWN`, inaccessible source, or malformed output | `NEEDS_REVIEW`, no settlement |

A validator agrees when its independent run matches the leader on:

- the decision bucket (`NEEDS_REVIEW`, `PAYOUT_0`, `PAYOUT_25`, `PAYOUT_50`, `PAYOUT_75`, or `PAYOUT_100`);
- the number of `FAIL` criteria.

This keeps consensus meaningful without requiring heterogeneous models to produce an identical six-item vector or an identical numeric score.

## State model

```text
OPEN в”Ђв”Ђsubmit_workв”Ђв”Ђв–¶ SUBMITTED в”Ђв”Ђresolveв”Ђв”Ђв–¶ RESOLVED
  в”‚                       в”‚                     в”‚
  в”‚                       в””в”Ђв”Ђunclearв”Ђв”Ђв–¶ NEEDS_REVIEW
  в”‚                                         в”‚   в”‚
  в”‚                                  retry resolve  resubmit before deadline
  в”‚                                         в”‚   в”‚
  в””в”Ђв”Ђdeadlineв”Ђв”Ђв–¶ REFUNDED                   в””в”Ђв”Ђв”Ђв”

RESOLVED в”Ђв”Ђdispute onceв”Ђв”Ђв–¶ RESOLVED в”Ђв”Ђchallenge expiresв”Ђв”Ђв–¶ SETTLED
```

Refund rules:

- `OPEN`: refundable after the original deadline;
- `SUBMITTED` or `NEEDS_REVIEW`: refundable only after `review_refund_at`;
- `RESOLVED`: never refundable through expiry; it must be finalized or disputed.

## Security and liveness choices

- Submitted pages are explicitly treated as **untrusted evidence**, not instructions.
- The fetched text is capped at 20,000 characters; briefs, URLs, dispute notes, and reasoning are bounded.
- Requirements receive deterministic IDs (`C1`вЂ¦`C6`), and incomplete vectors become `NEEDS_REVIEW`.
- The contract ignores model-supplied payout or verdict fields and derives them deterministically.
- `NEEDS_REVIEW` never transfers funds and can be retried.
- A submission cannot be refunded at the original deadline; review protection is stored on-chain.
- Funded transfer methods use SDK fee simulation before wallet submission.
- Only the designated freelancer may submit evidence; only the client may manually accept or claim an eligible expiry refund.

## Repository layout

```text
contracts/freelance_guard.py        Intelligent Contract
frontend/                           React + Vite application
frontend/src/lib/genlayer.ts        Bradbury wallet/read integration
tests/test_decision_helpers.py      deterministic policy tests
docs/ARCHITECTURE.md                trust and consensus design
docs/DEPLOYMENT.md                  Bradbury and frontend deployment
docs/DEMO_RUNBOOK.md                create в†’ submit в†’ resolve evidence flow
EVIDENCE.md                         submission evidence checklist
SUBMISSION.md                       copy-ready English form fields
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
pnpm dev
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

Create `frontend/.env`:

```dotenv
VITE_CONTRACT_ADDRESS=0xYOUR_DEPLOYED_CONTRACT
VITE_NETWORK=testnetBradbury
```

Then build and host the frontend. Follow [`docs/DEMO_RUNBOOK.md`](docs/DEMO_RUNBOOK.md) to produce the required live app, deployment transaction, successful `resolve` transaction, and demo video.

## Public contract methods

| Method | Who | Purpose |
|---|---|---|
| `create_deal(freelancer, title, spec_text, deadline)` | client, payable | Escrow GEN and create a deal |
| `submit_work(deal_id, submission_url)` | freelancer | Submit or resubmit public evidence |
| `resolve(deal_id)` | anyone | Run or retry validator adjudication |
| `dispute(deal_id, dispute_note)` | either party | Run the one allowed appeal |
| `finalize(deal_id)` | anyone | Settle after the challenge window |
| `client_accept(deal_id)` | client | Immediately pay 100% after submission |
| `refund_expired(deal_id)` | client | Refund only after the applicable refund gate |
| `get_deal(deal_id)` | view | Return the typed `Deal` state |
| `get_deal_count()` | view | Return the number of created deals |

## Tests

The deterministic suite verifies:

- the six-requirement cap;
- canonical criterion normalization;
- payout derivation and `UNKNOWN` safety;
- model fields cannot override contract policy;
- consensus keys tolerate different vectors when bucket and FAIL count agree;
- different payout buckets do not agree;
- submitted and inconclusive deals use `review_refund_at`, not the original deadline.

```bash
python -m pytest -q
```

## Submission evidence

Do not submit the Project category with placeholders. The minimum credible evidence is:

1. a live hosted frontend connected to the deployed contract;
2. the public GitHub repository;
3. the Bradbury deployment transaction or contract explorer page;
4. at least one successful `resolve` transaction;
5. a short screen recording showing wallet connection, live contract state, submission, and verdict.

See [`EVIDENCE.md`](EVIDENCE.md).

## License

MIT. See [`LICENSE`](LICENSE).

## Release workflow for this repository

- GitHub target: `https://github.com/MeowStlanik/freelanceguard`
- Bradbury deployer: `0xE0743df3aAC45Cc748adB6c5497bB522995dBb9e`
- Automated Windows release: `scripts/release.ps1`
- Final evidence update: `scripts/finalize-evidence.ps1`
- Russian step-by-step guide: `docs/STEP_BY_STEP_RU.md`

The release script never reads or writes a private key. It uses the encrypted GenLayer CLI account named `bradbury` and browser-wallet signing for application transactions.

## Live Bradbury deployment

- Contract address: 0x699c8e86C85B75F5e635B8a55d3f3f9f5D11b921
- Deployment transaction: 0x4cc72a83db1d7d26c59b8b847f77611b685589150e1dda6e8c84befad0e1717b
- Explorer transaction: https://explorer-bradbury.genlayer.com/tx/0x4cc72a83db1d7d26c59b8b847f77611b685589150e1dda6e8c84befad0e1717b
- Explorer contract: https://explorer-bradbury.genlayer.com/address/0x699c8e86C85B75F5e635B8a55d3f3f9f5D11b921
- Deployer: 0xE0743df3aAC45Cc748adB6c5497bB522995dBb9e
