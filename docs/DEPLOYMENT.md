# Deployment Guide

## 1. Deploy the contract to Bradbury

```powershell
genlayer --version
genlayer account use bradbury

genlayer deploy `
  --contract ".\contracts\freelance_guard.py" `
  --rpc "https://rpc-bradbury.genlayer.com"
```

Save both values printed by the CLI:

```text
Transaction Hash: 0x...
Contract Address: 0x...
```

Do not reuse an address from an earlier version of the contract because the stored `Deal` schema changed.

## 2. Configure the frontend

```powershell
Copy-Item .\frontend\.env.example .\frontend\.env
notepad .\frontend\.env
```

```dotenv
VITE_CONTRACT_ADDRESS=0xYOUR_NEW_CONTRACT
VITE_NETWORK=testnetBradbury
```

Never place a private key or seed phrase in this file. Browser writes are signed by the connected wallet.

## 3. Install, test, and build

```powershell
pnpm install
pnpm test:contract
pnpm build
```

Commit the generated `pnpm-lock.yaml` after the first successful install.

## 4. Local live-contract verification

```powershell
pnpm dev     # http://localhost:3000
```

Verify:

1. the wallet switches to Bradbury;
2. the UI is not showing the “Demo mode” banner;
3. a client creates a funded deal with two to six requirements;
4. the deal drawer shows the requirement digest and a copyable authorship token;
5. the artifact is republished with that token embedded;
6. the designated freelancer submits one to three public HTTPS sources;
7. `resolve` reaches accepted execution;
8. the UI refreshes the live score, vector, citation prefix, narrative, evidence fingerprint, leader-observed digest, consensus key, attempt count, and challenge window;
9. evidence without the authorship token returns `NEEDS_REVIEW` and moves no funds;
10. a `NEEDS_REVIEW` result exposes a retry action;
11. a submitted deal shows a refund-protection timestamp later than the original deadline;
12. finalization or manual acceptance correctly emits the funded transfer.

## 5. Host the frontend

### Vercel

- Import the GitHub repository.
- Set Root Directory to `frontend`.
- Build command: `pnpm build`.
- Output directory: `dist`.
- Add `VITE_CONTRACT_ADDRESS` as an environment variable.

#### Make the deployment publicly accessible

A fresh Vercel project on a Pro or Enterprise team is protected by default, which
returns a login wall to reviewers. Deployment protection is an account setting and
cannot be disabled from `vercel.json`, so change it in the dashboard:

1. Open **Project → Settings → Deployment Protection**.
2. Set **Vercel Authentication** to **Disabled**.
3. Confirm **Password Protection** and **Trusted IPs** are off.
4. Save, then redeploy so the setting applies to the current deployment.
5. Verify from a logged-out browser or with `curl -I https://<project>.vercel.app`
   — a public deployment answers `200`, a protected one answers `401` and
   redirects to `vercel.com/sso-api`.

Use the production domain (`https://<project>.vercel.app`) as submission evidence.
Preview deployment URLs stay protected on protected teams even after the setting
is changed, so they are not valid evidence.

### Netlify

- Base directory: `frontend`.
- Build command: `pnpm build`.
- Publish directory: `dist`.
- Add `VITE_CONTRACT_ADDRESS` as an environment variable.

## 6. Produce submission evidence

Follow [`DEMO_RUNBOOK.md`](DEMO_RUNBOOK.md). The Projects category should not be submitted until all of these URLs exist:

1. live frontend;
2. public GitHub repository;
3. Bradbury deployment transaction or contract page;
4. successful `resolve` transaction;
5. demo video.
