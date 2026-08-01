import type { CSSProperties } from "react";

interface HeroProps {
  dealCount: number;
  lockedGen: string;
  resolvedCount: number;
  onCreate: () => void;
  onBrowse: () => void;
}

export function Hero({ dealCount, lockedGen, resolvedCount, onCreate, onBrowse }: HeroProps) {
  return (
    <section className="hero" id="top">
      <div className="hero-orbit hero-orbit-one" />
      <div className="hero-orbit hero-orbit-two" />
      <div className="hero-copy">
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          Built for work that code alone cannot judge
        </div>
        <h1>
          Trustless freelance deals,
          <span> resolved by validator consensus.</span>
        </h1>
        <p>
          Lock payment, define the brief in plain English, submit public evidence, and let
          independent GenLayer validators agree on full payment, partial payment, or refund.
        </p>
        <div className="hero-actions">
          <button className="button button-primary button-large" onClick={onCreate}>
            Create protected deal
            <span aria-hidden="true">↗</span>
          </button>
          <button className="button button-secondary button-large" onClick={onBrowse}>
            Explore deals
          </button>
        </div>
        <div className="hero-trust-row">
          <span>✓ Two-phase settlement</span>
          <span>✓ One transparent appeal</span>
          <span>✓ Public evidence only</span>
        </div>
      </div>

      <div className="hero-console" aria-label="Consensus settlement preview">
        <div className="console-topline">
          <span className="console-label">Live adjudication model</span>
          <span className="console-badge">3 validators</span>
        </div>
        <div className="console-deal">
          <div>
            <span className="console-overline">Website delivery</span>
            <h3>Product launch page</h3>
          </div>
          <strong>1.25 GEN</strong>
        </div>
        <div className="consensus-track">
          <div className="consensus-node is-complete">
            <span>01</span>
            <small>Evidence fetched</small>
          </div>
          <div className="consensus-line is-complete" />
          <div className="consensus-node is-complete">
            <span>02</span>
            <small>Criteria scored</small>
          </div>
          <div className="consensus-line is-complete" />
          <div className="consensus-node is-active">
            <span>03</span>
            <small>Consensus reached</small>
          </div>
        </div>
        <div className="verdict-panel">
          <div>
            <span>Provisional outcome</span>
            <strong>75% partial payment</strong>
          </div>
          <div className="score-ring" style={{ "--score": "82%" } as CSSProperties}>
            <span>82</span>
          </div>
        </div>
        <div className="criteria-preview">
          <div><span className="criteria-icon pass">✓</span><span>Responsive implementation</span></div>
          <div><span className="criteria-icon pass">✓</span><span>Public deployment</span></div>
          <div><span className="criteria-icon fail">×</span><span>Analytics integration</span></div>
        </div>
      </div>

      <div className="hero-stats">
        <div><strong>{dealCount}</strong><span>On-chain deals</span></div>
        <div><strong>{lockedGen}</strong><span>GEN escrowed</span></div>
        <div><strong>{resolvedCount}</strong><span>Resolved outcomes</span></div>
      </div>
    </section>
  );
}
