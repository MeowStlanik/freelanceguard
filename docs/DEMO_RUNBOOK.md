# Bradbury Demo Runbook

This runbook produces the evidence required for a credible GenLayer Projects submission.

## Accounts

Use two Bradbury-funded test accounts:

- **Client** — creates and funds the deal.
- **Freelancer** — submits the public work URL.

Use a small testnet amount such as `0.01 GEN`.

## Public artifact

Use one to three stable public URLs that together make every requirement directly observable. A small GitHub repository plus its deployed page is ideal. Keep the brief to three or four requirements for a fast, reliable demo.

Example brief:

```text
C1 source line: The repository contains a responsive React landing page.
C2 source line: The README contains local installation instructions.
C3 source line: Automated tests cover the primary form validation.
C4 source line: The repository includes an MIT license.
```

In the application, omit the `C1` prefixes; the contract numbers non-empty lines automatically.

## Authorship token — do this before submitting

Creating the deal issues a token such as `FG-4-7C41A9E2B0D6`. Copy it from the
deal drawer and publish it inside the artifact **before** calling `submit_work`:

```md
<!-- README.md -->
FreelanceGuard authorship: FG-4-7C41A9E2B0D6
```

Validators only accept evidence that carries the token, so a review of an artifact
without it returns `NEEDS_REVIEW` and moves no funds. Showing that failure and
then the successful retry makes a stronger demo than skipping it — it is the part
of the flow that proves the artifact belongs to this deal and this freelancer.

Give the page a minute to redeploy before resolving, so every validator fetches a
version that contains the token.

## Recording sequence

Record one continuous video:

1. Open the hosted application and show the live contract address in the deployment configuration or repository README.
2. Connect the client wallet on Bradbury.
3. Create a deal and approve the funded transaction.
4. Show the authorship token in the drawer and the same token published in the artifact.
5. Switch to the freelancer wallet.
6. Open the new deal and submit one to three public source URLs.
7. Trigger `resolve` from either wallet.
8. Wait for the accepted receipt.
9. Refresh the deal and show:
   - status;
   - payout bucket;
   - criterion vector;
   - the contract-derived citation prefix and the model narrative;
   - the authorship and truncation flags;
   - the consensus fingerprint next to the leader-observed digest;
   - the consensus key the review was accepted under;
   - review-attempt count;
   - challenge deadline.
10. Open the `resolve` transaction in the explorer and show successful execution.

A 60–120 second recording is enough. Do not expose private keys, seed phrases, browser-extension recovery screens, or unrelated wallet balances.

## Evidence capture

Copy these URLs into `EVIDENCE.md` and the contribution form:

```text
Live application: https://...
GitHub repository: https://github.com/...
Deployment transaction: https://.../tx/0x...
Contract page: https://.../address/0x...
Successful resolve transaction: https://.../tx/0x...
Demo video: https://...
```

## Final checks

- The hosted UI must not display Demo mode.
- The contract address in the frontend must match the explorer.
- The resolve transaction must show successful contract execution, not only transaction inclusion.
- The GitHub repository must contain the same source revision that was deployed.
