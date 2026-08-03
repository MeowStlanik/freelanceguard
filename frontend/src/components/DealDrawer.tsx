import { useMemo, useState } from "react";
import {
  addressEquals,
  formatDate,
  formatGen,
  parseVector,
  shortenAddress,
  shortenDigest,
  splitReasoning,
  statusLabel,
  timeLeft,
} from "../lib/format";
import type { Deal, HexAddress, PendingAction, Review } from "../types";

const MAX_SOURCES = 3;

interface DealDrawerProps {
  deal: Deal | null;
  account: HexAddress | null;
  pending: PendingAction;
  onClose: () => void;
  onConnect: () => void;
  onSubmitWork: (deal: Deal, urls: string[]) => Promise<void>;
  onResolve: (deal: Deal) => Promise<void>;
  onDispute: (deal: Deal, note: string) => Promise<void>;
  onFinalize: (deal: Deal) => Promise<void>;
  onAccept: (deal: Deal) => Promise<void>;
  onRefund: (deal: Deal) => Promise<void>;
}

/**
 * Human wording for each clause of the on-chain consensus key, so the drawer
 * describes exactly what validators reproduced instead of implying more.
 */
const CLAUSE_LABELS: Record<string, string> = {
  "sources:eq": "Evidence sources — the same bundle, in the same order",
  "content-fingerprint:eq": "Content fingerprint — every source said the same thing",
  "authorship-tag:eq": "Authorship token — found, or not found, by all validators",
  "evidence-truncation:eq": "Evidence completeness — agreement on what was readable",
  "criterion-vector:exact": "Criterion vector — identical, criterion by criterion",
  "score:+-8": "Score — within ±8 and inside the same payout band",
  "payout-bucket:eq": "Payout bucket — identical",
  "reasoning:cites-endorsed-vector":
    "Narrative — must open with the criteria the vector endorsed",
};

function CriterionList({ vector }: { vector: string }) {
  if (!vector) return null;
  if (vector === "SOURCE:UNKNOWN") {
    return (
      <div className="empty-evidence">
        The public evidence was unavailable, unbound, or could not be reviewed reliably.
      </div>
    );
  }
  return (
    <div className="criterion-list">
      {parseVector(vector).map(({ id, state }) => (
        <span className={`criterion-token criterion-${state.toLowerCase()}`} key={id}>
          <b>{state === "PASS" ? "✓" : state === "FAIL" ? "×" : "?"}</b>
          {id}
        </span>
      ))}
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      className="copy-button"
      onClick={() => {
        // `navigator.clipboard` is undefined on insecure origins, so the
        // optional call must not be chained into a promise.
        const written = navigator.clipboard?.writeText(value);
        if (!written) return;
        void written.then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        });
      }}
    >
      {copied ? "Copied" : label}
    </button>
  );
}

function EndorsementPanel({ review }: { review: Review }) {
  const clauses = useMemo(
    () =>
      review.consensusKey
        .split("|")
        .slice(1)
        .map((clause) => CLAUSE_LABELS[clause] ?? clause),
    [review.consensusKey],
  );

  if (clauses.length === 0) return null;

  return (
    <div className="endorsement-panel">
      <div className="endorsement-heading">
        <strong>What every validator independently reproduced</strong>
        <code>{review.consensusKey.split("|")[0]}</code>
      </div>
      <ul className="endorsement-list">
        {clauses.map((clause) => (
          <li key={clause}>
            <b>✓</b>
            <span>{clause}</span>
          </li>
        ))}
      </ul>
      <div className="endorsement-split">
        <div>
          <span>Content fingerprint</span>
          <strong title={review.evidenceFingerprint}>
            {shortenDigest(review.evidenceFingerprint)}
          </strong>
          <small className="badge badge-consensus">Consensus</small>
        </div>
        <div>
          <span>Byte-exact page digest</span>
          <strong title={review.evidenceDigest}>
            {shortenDigest(review.evidenceDigest)}
          </strong>
          <small className="badge badge-observed">
            {review.evidenceDigestLabel || "Leader observed"}
          </small>
        </div>
      </div>
      <p className="endorsement-note">
        Two honest nodes fetch a live URL at different moments, so the byte-exact digest
        is recorded for forensics only and is deliberately outside the consensus key.
      </p>
    </div>
  );
}

function DecisionCard({
  review,
  title,
  variant,
  disputeNote,
}: {
  review: Review;
  title: string;
  variant?: string;
  disputeNote?: string;
}) {
  const { citation, narrative } = splitReasoning(review.reasoning);

  return (
    <article className={variant ? `decision-card ${variant}` : "decision-card"}>
      <div className="decision-heading">
        <div>
          <span>{title}</span>
          <strong>{statusLabel(review.verdict)}</strong>
        </div>
        <div className="decision-score">
          <b>{review.score.toString()}</b>
          <span>/100</span>
        </div>
      </div>

      <div className="payout-meter">
        <span style={{ width: `${review.payoutPercent.toString()}%` }} />
      </div>
      <div className="decision-payout">
        <span>Settlement bucket</span>
        <strong>{review.payoutPercent.toString()}% to freelancer</strong>
      </div>

      <div className="decision-flags">
        <span
          className={
            review.authorshipBound ? "flag flag-positive" : "flag flag-negative"
          }
        >
          {review.authorshipBound
            ? "Authorship token found in evidence"
            : "Authorship token missing"}
        </span>
        <span
          className={
            review.evidenceTruncated ? "flag flag-warning" : "flag flag-positive"
          }
        >
          {review.evidenceTruncated
            ? "Evidence truncated — full payout unavailable"
            : "Evidence read in full"}
        </span>
        <span className="flag">{review.evidenceChars.toString()} chars reviewed</span>
      </div>

      <CriterionList vector={review.criterionVector} />

      {citation && <div className="decision-citation">Contract-derived: [{citation}]</div>}
      <p>{narrative}</p>

      {review.sources.length > 0 && (
        <ul className="decision-sources">
          {review.sources.map((source) => (
            <li key={source}>
              <a href={source} target="_blank" rel="noreferrer">
                {source}
              </a>
            </li>
          ))}
        </ul>
      )}

      {disputeNote && <blockquote>Dispute note: {disputeNote}</blockquote>}

      <EndorsementPanel review={review} />
    </article>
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
  const [sourceInputs, setSourceInputs] = useState<string[]>([""]);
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
  const hasSubmission = deal.submissionUrls.length > 0;
  const canSubmit =
    isFreelancer && ["OPEN", "NEEDS_REVIEW"].includes(deal.status) && !deadlinePassed;
  const canResolve = Boolean(account) && reviewActive && deal.resolveAttempts < 3n;
  const canDispute =
    Boolean(account) &&
    (isClient || isFreelancer) &&
    deal.status === "RESOLVED" &&
    !deal.disputed &&
    challengeOpen;
  const canFinalize = Boolean(account) && deal.status === "RESOLVED" && !challengeOpen;
  const canAccept = isClient && hasSubmission && !deal.settled;
  const canRefund =
    isClient &&
    !deal.settled &&
    ((deal.status === "OPEN" && deadlinePassed) || (reviewActive && reviewRefundReady));

  async function run(task: () => Promise<void>) {
    setError("");
    try {
      await task();
      setSourceInputs([""]);
      setDisputeNote("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Action failed.");
    }
  }

  function updateSource(index: number, value: string) {
    setSourceInputs((current) =>
      current.map((entry, position) => (position === index ? value : entry)),
    );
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
          <button className="icon-button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="drawer-scroll">
          <section className="drawer-summary">
            <div className="summary-value">
              <span>Escrowed value</span>
              <strong>{formatGen(deal.amount, 6)} GEN</strong>
            </div>
            <div className="summary-grid">
              <div>
                <span>Client</span>
                <strong>{shortenAddress(deal.client, 6)}</strong>
              </div>
              <div>
                <span>Freelancer</span>
                <strong>{shortenAddress(deal.freelancer, 6)}</strong>
              </div>
              <div>
                <span>Submission deadline</span>
                <strong>{formatDate(deal.deadline)}</strong>
              </div>
              <div>
                <span>Consensus attempts</span>
                <strong>{deal.resolveAttempts.toString()} / 3</strong>
              </div>
              {deal.reviewRefundAt > 0n && !deal.settled && (
                <div>
                  <span>Review protection</span>
                  <strong>Until {formatDate(deal.reviewRefundAt)}</strong>
                </div>
              )}
              {deal.challengeUntil > 0n && !deal.settled && (
                <div>
                  <span>Challenge window</span>
                  <strong>{challengeOpen ? timeLeft(deal.challengeUntil) : "Closed"}</strong>
                </div>
              )}
            </div>
          </section>

          <section className="drawer-section">
            <div className="section-title-row">
              <div>
                <span className="section-index">01</span>
                <h3>Immutable requirements</h3>
              </div>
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
            {deal.specDigest && (
              <div className="digest-row">
                <span>Requirement digest</span>
                <code title={deal.specDigest}>{shortenDigest(deal.specDigest, 10)}</code>
                <small>Committed when the escrow was funded</small>
              </div>
            )}
          </section>

          {deal.proofTag && (
            <section className="drawer-section proof-section">
              <div className="section-title-row">
                <div>
                  <span className="section-index">02</span>
                  <h3>Authorship token</h3>
                </div>
                <small>Binds the artifact to this deal</small>
              </div>
              <div className="proof-tag-row">
                <code>{deal.proofTag}</code>
                <CopyButton value={deal.proofTag} label="Copy token" />
              </div>
              <p className="field-help">
                The freelancer must publish this token inside the delivered artifact —
                a README line, a page footer, a commit message. Validators only accept
                evidence that carries it, so an unrelated public page cannot be replayed
                as work for this deal. Without it every review returns{" "}
                <b>Needs review</b>.
              </p>
            </section>
          )}

          <section className="drawer-section">
            <div className="section-title-row">
              <div>
                <span className="section-index">03</span>
                <h3>Evidence bundle</h3>
              </div>
              <small>
                {deal.submissionCount.toString()} attempt(s) · up to {MAX_SOURCES} sources
              </small>
            </div>

            {hasSubmission ? (
              <div className="evidence-stack">
                {deal.submissionUrls.map((url, index) => (
                  <a
                    className="evidence-link"
                    href={url}
                    key={url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span className="evidence-icon">S{index + 1}</span>
                    <span>
                      <strong>Public source {index + 1}</strong>
                      <small>{url}</small>
                    </span>
                    <b>Open</b>
                  </a>
                ))}
              </div>
            ) : (
              <div className="empty-evidence">
                No public evidence source has been submitted yet.
              </div>
            )}

            {canSubmit && (
              <form
                className="inline-action-form column"
                onSubmit={(event) => {
                  event.preventDefault();
                  const urls = sourceInputs.map((value) => value.trim()).filter(Boolean);
                  if (urls.length === 0) {
                    setError("Add at least one public HTTPS source.");
                    return;
                  }
                  void run(() => onSubmitWork(deal, urls));
                }}
              >
                {sourceInputs.map((value, index) => (
                  <input
                    key={index}
                    type="url"
                    value={value}
                    onChange={(event) => updateSource(index, event.target.value)}
                    placeholder={
                      index === 0
                        ? "https://your-deployment.example.com"
                        : "https://github.com/… (optional)"
                    }
                    required={index === 0}
                  />
                ))}
                <div className="form-row">
                  {sourceInputs.length < MAX_SOURCES && (
                    <button
                      type="button"
                      className="button button-quiet"
                      onClick={() => setSourceInputs((current) => [...current, ""])}
                    >
                      + Add source
                    </button>
                  )}
                  <button className="button button-primary" disabled={pending === "submit"}>
                    {pending === "submit"
                      ? "Submitting…"
                      : hasSubmission
                        ? "Resubmit evidence"
                        : "Submit evidence"}
                  </button>
                </div>
                <small className="field-help">
                  Each source is fetched, whitespace-canonicalised and fingerprinted by
                  every validator. Include the authorship token in at least one of them.
                </small>
              </form>
            )}
          </section>

          {(deal.initial.verdict || deal.appeal.verdict) && (
            <section className="drawer-section">
              <div className="section-title-row">
                <div>
                  <span className="section-index">04</span>
                  <h3>Decision history</h3>
                </div>
                {deal.challengeUntil > 0n && !deal.settled && (
                  <small>
                    Challenge{" "}
                    {challengeOpen ? `closes in ${timeLeft(deal.challengeUntil)}` : "closed"}
                  </small>
                )}
              </div>

              {deal.initial.verdict && (
                <DecisionCard review={deal.initial} title="Initial consensus" />
              )}

              {deal.appeal.verdict && (
                <DecisionCard
                  review={deal.appeal}
                  title="Appeal consensus"
                  variant="appeal-card"
                  disputeNote={deal.disputeNote}
                />
              )}
            </section>
          )}

          <section className="drawer-section action-zone">
            <div className="section-title-row">
              <div>
                <span className="section-index">05</span>
                <h3>Available actions</h3>
              </div>
            </div>

            {!account && (
              <button className="button button-primary full-width" onClick={onConnect}>
                Connect wallet to act
              </button>
            )}

            {account && deal.status === "NEEDS_REVIEW" && deal.resolveAttempts < 3n && (
              <div className="configuration-banner">
                <span>Retry available</span>
                <p>
                  The evidence was inconclusive, unreachable, or carried no authorship
                  token. Anyone can run another independent review before the protected
                  refund time.
                </p>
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
                <button
                  className="button button-secondary full-width"
                  disabled={pending === "dispute"}
                >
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
                {pending === "finalize"
                  ? "Settling funds…"
                  : `Finalize ${deal.finalPayoutPercent.toString()}% payout`}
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

            {account &&
              !canResolve &&
              !canDispute &&
              !canFinalize &&
              !canAccept &&
              !canRefund &&
              !canSubmit &&
              !reviewActive && (
                <div className="no-actions">
                  No actions are currently available for this account.
                </div>
              )}

            {error && <div className="form-error">{error}</div>}
          </section>
        </div>
      </aside>
    </div>
  );
}
