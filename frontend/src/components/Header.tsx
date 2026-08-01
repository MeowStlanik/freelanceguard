import { CONTRACT_ADDRESS, IS_CONTRACT_CONFIGURED } from "../lib/genlayer";
import { shortenAddress } from "../lib/format";
import type { HexAddress, PendingAction } from "../types";

interface HeaderProps {
  account: HexAddress | null;
  pending: PendingAction;
  onConnect: () => void;
  onCreate: () => void;
}

export function Header({ account, pending, onConnect, onCreate }: HeaderProps) {
  return (
    <header className="topbar">
      <a className="brand" href="#top" aria-label="FreelanceGuard home">
        <span className="brand-mark" aria-hidden="true">
          <span>FG</span>
        </span>
        <span className="brand-copy">
          <strong>FreelanceGuard</strong>
          <small>Consensus escrow</small>
        </span>
      </a>

      <nav className="topnav" aria-label="Primary navigation">
        <a href="#deals">Deals</a>
        <a href="#how-it-works">How it works</a>
        <a href="#architecture">Architecture</a>
      </nav>

      <div className="topbar-actions">
        <div
          className={`network-pill ${IS_CONTRACT_CONFIGURED ? "is-live" : "is-warning"}`}
          title={IS_CONTRACT_CONFIGURED ? CONTRACT_ADDRESS : "Contract address not configured"}
        >
          <span className="network-dot" />
          Bradbury
        </div>
        <button className="button button-ghost desktop-only" onClick={onCreate}>
          New deal
        </button>
        <button
          className="button button-primary wallet-button"
          onClick={onConnect}
          disabled={pending === "connect"}
        >
          {pending === "connect"
            ? "Connecting…"
            : account
              ? shortenAddress(account, 5)
              : "Connect wallet"}
        </button>
      </div>
    </header>
  );
}
