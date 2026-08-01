import { useMemo, useState } from "react";
import {
  addressEquals,
  formatDate,
  formatGen,
  shortenAddress,
  statusLabel,
  timeLeft,
} from "../lib/format";
import type { Deal, HexAddress, PendingAction } from "../types";

interface DealDrawerProps {
  deal: Deal | null;
  account: HexAddress | null;
  pending: PendingAction;
  onClose: () => void;
  onConnect: () => void;
  onSubmitWork: (deal: Deal, url: string) => Promise<void>;
  onResolve: (deal: Deal) => Promise<void>;
  onDispute: (deal: Deal, note: string) => Promise<void>;
  onFinalize: (deal: Deal) => Promise<void>;
  onAccept: (deal: Deal) => Promise<void>;
  onRefund: (deal: Deal) => Promise<void>;
}

function CriterionList({ vector }: { vector: string }) {
  if (!vector) return null;
  if (vector === "SOURCE:UNKNOWN") {
    return <div className="empty-evidence">The public source was unavailable or could not be reviewed reliably.</div>;
  }
  return (
    <div className="criterion-list">
      {vector.split("|").map((entry) => {
        const [id = "?", state = "UNKNOWN"] = entry.split(":");
        return (
          <span className={`criterion-token criterion-${state.toLowerCase()}`} key={entry}>
            <b>{state === "PASS" ? "✓" : state === "FAIL" ? "×" : "?"}</b>
            {id}
          </span>
        );
      })}
    </div>
  );
}

export function DealDrawer({
  deal,
  account,
  pending,
  onClose,
  onConnect,
  onSubmitWork,
  onResolve,
  onDispute,
  onFinalize,
  onAccept,
  onRefund,
}: DealDrawerProps) {
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [disputeNote, setDisputeNote] = useState("");
  const [error, setError] = useState("");

  const requirements = useMemo(
    () => deal?.specText.split("\n").map((line) => line.trim()).filter(Boolean) ?? [],
    [deal],
  );

  if (!deal) return null;

  const now = Date.now();
  const isClient = addressEquals(account ?? undefined, deal.client);
  const isFreelancer = addressEquals(account ?? undefined, deal.freelancer);
  const challengeOpen = Number(deal.challengeUntil) * 1000 > now;
  const deadlinePassed = Number(deal.deadline) * 1000 < now;
  const reviewRefundReady =
    deal.reviewRefundAt > 0n && Number(deal.reviewRefundAt) * 1000 < now;
  const reviewActive = ["SUBMITTED", "NEEDS_REVIEW"].includes(deal.status);
  const canSubmit =
    isFreelancer && ["OPEN", "NEEDS_REVIEW"].includes(deal.status) && !deadlinePassed;
  const canResolve =
    Boolean(account) &&
    reviewActive &&
    deal.resolveAttempts < 3n;
  const canDispute =
    Boolean(account) &&
    (isClient || isFreelancer) &&
    deal.status === "RESOLVED" &&
    !deal.disputed &&
    challengeOpen;
  const canFinalize = Boolean(account) && deal.status === "RESOLVED" && !challengeOpen;
  const canAccept = isClient && Boolean(deal.submissionUrl) && !deal.settled;
  const canRefund =
    isClient &&
    !deal.settled &&
    ((deal.status === "OPEN" && deadlinePassed) ||
      (reviewActive && reviewRefundReady));

  async function run(task: () => Promise<void>) {
    setError("");
    try {
      await task();
      setSubmissionUrl("");
      setDisputeNote("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Action failed.");
    }
  }

  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={onClose}>
      <aside className="deal-drawer" onMouseDown={(event) => event.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <div className="deal-card-topline drawer-topline">
              <span className={`status status-${deal.status.toLowerCase()}`}>
                {statusLabel(deal.status)}
              </span>
              <span className="deal-id">Deal #{deal.id.toString()}</span>
            </div>
            <h2>{deal.title}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="drawer-scroll">
          <section className="drawer-summary">
            <div className="summary-value">
              <span>Escrowed value</span>
              <strong>{formatGen(deal.amount, 6)} GEN</strong>
            </div>
            <div className="summary-grid">
              <div><span>Client</span><strong>{shortenAddress(deal.client, 6)}</strong></div>
              <div><span>Freelancer</span><strong>{shortenAddress(deal.freelancer, 6)}</strong></div>
              <div><span>Submission deadline</span><strong>{formatDate(deal.deadline)}</strong></div>
              <div><span>Consensus attempts</span><strong>{deal.resolveAttempts.toString()} / 3</strong></div>
              {deal.reviewRefundAt > 0n && !deal.settled && (
                <div><span>Review protection</span><strong>Until {formatDate(deal.reviewRefundAt)}</strong></div>
              )}
              {deal.challengeUntil > 0n && !deal.settled && (
                <div><span>Challenge window</span><strong>{challengeOpen ? timeLeft(deal.challengeUntil) : "Closed"}</strong></div>
              )}
            </div>
          </section>

          <section className="drawer-section">
            <div className="section-title-row">
              <div><span className="section-index">01</span><h3>Immutable requirements</h3></div>
              <small>{requirements.length} criteria</small>
            </div>
            <ol className="requirements-list">
              {requirements.map((requirement, index) => (
                <li key={`${index}-${requirement}`}>
                  <b>C{index + 1}</b>
                  <span>{requirement}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="drawer-section">
            <div className="section-title-row">
              <div><span className="section-index">02</span><h3>Submission evidence</h3></div>
              <small>{deal.submissionCount.toString()} attempt(s)</small>
            </div>
            {deal.submissionUrl ? (
              <a className="evidence-link" href={deal.submissionUrl} target="_blank" rel="noreferrer">
                <span className="evidence-icon">↗</span>
                <span><strong>Public artifact</strong><small>{deal.submissionUrl}</small></span>
                <b>Open</b>
              </a>
            ) : (
              <div className="empty-evidence">No public work URL has been submitted yet.</div>
            )}

            {canSubmit && (
              <form
                className="inline-action-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(() => onSubmitWork(deal, submissionUrl));
                }}
              >
                <input
                  type="url"
                  value={submissionUrl}
                  onChange={(event) => setSubmissionUrl(event.target.value)}
                  placeholder="https://github.com/... or https://your-site.com"
                  required
                />
                <button className="button button-primary" disabled={pending === "submit"}>
                  {pending === "submit" ? "Submitting…" : deal.submissionUrl ? "Resubmit work" : "Submit work"}
                </button>
              </form>
            )}
          </section>

          {(deal.initialVerdict || deal.appealVerdict) && (
            <section className="drawer-section">
              <div className="section-title-row">
                <div><span className="section-index">03</span><h3>Decision history</h3></div>
                {deal.challengeUntil > 0n && !deal.settled && (
                  <small>Challenge {challengeOpen ? `closes in ${timeLeft(deal.challengeUntil)}` : "closed"}</small>
                )}
              </div>

              {deal.initialVerdict && (
                <article className="decision-card">
                  <div className="decision-heading">
                    <div><span>Initial consensus</span><strong>{statusLabel(deal.initialVerdict)}</strong></div>
                    <div className="decision-score"><b>{deal.initialScore.toString()}</b><span>/100</span></div>
                  </div>
                  <div className="payout-meter">
                    <span style={{ width: `${deal.initialPayoutPercent.toString()}%` }} />
                  </div>
                  <div className="decision-payout">
                    <span>Settlement bucket</span>
                    <strong>{deal.initialPayoutPercent.toString()}% to freelancer</strong>
                  </div>
                  <CriterionList vector={deal.initialCriterionVector} />
                  <p>{deal.initialReasoning}</p>
                </article>
              )}

              {deal.appealVerdict && (
                <article className="decision-card appeal-card">
                  <div className="decision-heading">
                    <div><span>Appeal consensus</span><strong>{statusLabel(deal.appealVerdict)}</strong></div>
                    <div className="decision-score"><b>{deal.appealScore.toString()}</b><span>/100</span></div>
                  </div>
                  <div className="payout-meter"><span style={{ width: `${deal.appealPayoutPercent.toString()}%` }} /></div>
                  <div className="decision-payout">
                    <span>Final settlement bucket</span>
                    <strong>{deal.appealPayoutPercent.toString()}% to freelancer</strong>
                  </div>
                  <CriterionList vector={deal.appealCriterionVector} />
                  <p>{deal.appealReasoning}</p>
                  {deal.disputeNote && <blockquote>Dispute note: {deal.disputeNote}</blockquote>}
                </article>
              )}
            </section>
          )}

          <section className="drawer-section action-zone">
            <div className="section-title-row">
              <div><span className="section-index">04</span><h3>Available actions</h3></div>
            </div>

            {!account && (
              <button className="button button-primary full-width" onClick={onConnect}>Connect wallet to act</button>
            )}

            {account && deal.status === "NEEDS_REVIEW" && deal.resolveAttempts < 3n && (
              <div className="configuration-banner">
                <span>Retry available</span>
                <p>The evidence was inconclusive or temporarily unavailable. Anyone can run another independent review before the protected refund time.</p>
              </div>
            )}

            {account && canResolve && (
              <button
                className="button button-primary full-width"
                disabled={pending === "resolve"}
                onClick={() => void run(() => onResolve(deal))}
              >
                {pending === "resolve"
                  ? "Validators are reviewing…"
                  : deal.status === "NEEDS_REVIEW"
                    ? `Retry consensus review (${deal.resolveAttempts.toString()}/3 used)`
                    : "Start consensus review"}
              </button>
            )}

            {account && canDispute && (
              <form
                className="dispute-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(() => onDispute(deal, disputeNote));
                }}
              >
                <textarea
                  value={disputeNote}
                  onChange={(event) => setDisputeNote(event.target.value)}
                  placeholder="Explain the specific evidence or requirement the first review may have misread…"
                  minLength={20}
                  maxLength={1000}
                  rows={4}
                  required
                />
                <button className="button button-secondary full-width" disabled={pending === "dispute"}>
                  {pending === "dispute" ? "Running stricter appeal…" : "Use one-time appeal"}
                </button>
              </form>
            )}

            {account && canFinalize && (
              <button
                className="button button-primary full-width"
                disabled={pending === "finalize"}
                onClick={() => void run(() => onFinalize(deal))}
              >
                {pending === "finalize" ? "Settling funds…" : `Finalize ${deal.finalPayoutPercent.toString()}% payout`}
              </button>
            )}

            {account && canAccept && (
              <button
                className="button button-quiet full-width"
                disabled={pending === "accept"}
                onClick={() => void run(() => onAccept(deal))}
              >
                {pending === "accept" ? "Accepting…" : "Client: accept work and pay 100%"}
              </button>
            )}

            {account && canRefund && (
              <button
                className="button button-danger full-width"
                disabled={pending === "refund"}
                onClick={() => void run(() => onRefund(deal))}
              >
                {pending === "refund" ? "Refunding…" : "Client: refund expired escrow"}
              </button>
            )}

            {account && reviewActive && !canRefund && deal.reviewRefundAt > 0n && (
              <div className="no-actions">
                Submitted work is protected from refund until {formatDate(deal.reviewRefundAt)}.
              </div>
            )}

            {account && !canResolve && !canDispute && !canFinalize && !canAccept && !canRefund && !canSubmit && !reviewActive && (
              <div className="no-actions">No actions are currently available for this account.</div>
            )}

            {error && <div className="form-error">{error}</div>}
          </section>
        </div>
      </aside>
    </div>
  );
}
