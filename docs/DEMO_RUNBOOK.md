# Bradbury Demo Runbook

This runbook produces the evidence required for a credible GenLayer Projects submission.

## Accounts

Use two Bradbury-funded test accounts:

- **Client** — creates and funds the deal.
- **Freelancer** — submits the public work URL.

Use a small testnet amount such as `0.01 GEN`.

## Public artifact

Use a stable public URL that makes every requirement directly observable. A small GitHub repository is ideal. Keep the brief to three or four requirements for a fast, reliable demo.

Example brief:

```text
C1 source line: The repository contains a responsive React landing page.
C2 source line: The README contains local installation instructions.
C3 source line: Automated tests cover the primary form validation.
C4 source line: The repository includes an MIT license.
```

In the application, omit the `C1` prefixes; the contract numbers non-empty lines automatically.

## Recording sequence

Record one continuous video:

1. Open the hosted application and show the live contract address in the deployment configuration or repository README.
2. Connect the client wallet on Bradbury.
3. Create a deal and approve the funded transaction.
4. Switch to the freelancer wallet.
5. Open the new deal and submit the public artifact URL.
6. Trigger `resolve` from either wallet.
7. Wait for the accepted receipt.
8. Refresh the deal and show:
   - status;
   - payout bucket;
   - criterion vector;
   - reasoning;
   - review-attempt count;
   - challenge deadline.
9. Open the `resolve` transaction in the explorer and show successful execution.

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
