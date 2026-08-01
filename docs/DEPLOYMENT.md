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
pnpm dev
```

Verify:

1. the wallet switches to Bradbury;
2. the UI is not showing the “Demo mode” banner;
3. a client creates a funded deal with two to six requirements;
4. the designated freelancer submits a public HTTPS artifact;
5. `resolve` reaches accepted execution;
6. the UI refreshes the live score, vector, reasoning, attempt count, and challenge window;
7. a `NEEDS_REVIEW` result exposes a retry action;
8. a submitted deal shows a refund-protection timestamp later than the original deadline;
9. finalization or manual acceptance correctly emits the funded transfer.

## 5. Host the frontend

### Vercel

- Import the GitHub repository.
- Set Root Directory to `frontend`.
- Build command: `pnpm build`.
- Output directory: `dist`.
- Add `VITE_CONTRACT_ADDRESS` as an environment variable.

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
