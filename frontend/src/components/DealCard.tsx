import { formatDate, formatGen, shortenAddress, statusLabel, timeLeft } from "../lib/format";
import type { Deal } from "../types";

interface DealCardProps {
  deal: Deal;
  onOpen: (deal: Deal) => void;
}

export function DealCard({ deal, onOpen }: DealCardProps) {
  const outcomePercent = Number(deal.finalPayoutPercent || deal.initial.payoutPercent);
  const sourceCount = deal.submissionUrls.length;
  const isResolved = deal.status === "RESOLVED" || deal.settled;
  const isInReview = ["SUBMITTED", "NEEDS_REVIEW"].includes(deal.status);

  return (
    <button className="deal-card" onClick={() => onOpen(deal)}>
      <div className="deal-card-topline">
        <span className={`status status-${deal.status.toLowerCase()}`}>
          {statusLabel(deal.status)}
        </span>
        <span className="deal-id">#{deal.id.toString()}</span>
      </div>
      <div className="deal-card-copy">
        <h3>{deal.title}</h3>
        <p>{deal.specText.split("\n").filter(Boolean)[0] || "No requirement preview."}</p>
      </div>
      <div className="deal-parties">
        <div>
          <span>Client</span>
          <strong>{shortenAddress(deal.client)}</strong>
        </div>
        <span className="party-arrow">→</span>
        <div>
          <span>Freelancer</span>
          <strong>{shortenAddress(deal.freelancer)}</strong>
        </div>
      </div>
      <div className="deal-card-metrics">
        <div>
          <span>Escrow</span>
          <strong>{formatGen(deal.amount)} GEN</strong>
        </div>
        <div>
          <span>{isResolved ? "Payout" : isInReview ? "Review protection" : "Deadline"}</span>
          <strong>{isResolved ? `${outcomePercent}%` : isInReview && deal.reviewRefundAt > 0n ? timeLeft(deal.reviewRefundAt) : timeLeft(deal.deadline)}</strong>
        </div>
      </div>
      <div className="deal-card-footer">
        <span>
          {sourceCount > 0
            ? `${sourceCount} evidence source${sourceCount > 1 ? "s" : ""} submitted`
            : `Created ${formatDate(deal.createdAt)}`}
        </span>
        <span className="open-arrow">↗</span>
      </div>
    </button>
  );
}
