export type HexAddress = `0x${string}`;

export type DealStatus =
  | "OPEN"
  | "SUBMITTED"
  | "RESOLVED"
  | "NEEDS_REVIEW"
  | "SETTLED"
  | "REFUNDED"
  | string;

/**
 * One adjudication round.
 *
 * Every field except `evidenceDigest` was independently reproduced by the
 * validators under `consensusKey`. `evidenceDigest` is the leader's byte-exact
 * observation of the fetched pages and is labelled `LEADER_OBSERVED` on chain.
 */
export interface Review {
  phase: string;
  verdict: string;
  payoutPercent: bigint;
  score: bigint;
  criterionVector: string;
  failCount: bigint;
  unknownCount: bigint;
  reasoning: string;
  sources: string[];
  evidenceFingerprint: string;
  evidenceDigest: string;
  evidenceDigestLabel: string;
  evidenceChars: bigint;
  evidenceTruncated: boolean;
  authorshipBound: boolean;
  consensusKey: string;
  decidedAt: bigint;
}

export interface Deal {
  id: bigint;
  client: HexAddress;
  freelancer: HexAddress;
  title: string;
  specText: string;
  specDigest: string;
  proofTag: string;
  submissionUrls: string[];
  status: DealStatus;
  amount: bigint;
  createdAt: bigint;
  deadline: bigint;
  submittedAt: bigint;
  submissionCount: bigint;
  resolveAttempts: bigint;
  reviewRefundAt: bigint;
  challengeUntil: bigint;
  disputed: boolean;
  disputeNote: string;
  initial: Review;
  appeal: Review;
  finalVerdict: string;
  finalPayoutPercent: bigint;
  settled: boolean;
}

/**
 * Outcome of a signed write.
 *
 * `confirmed: false` means the wallet accepted the transaction but the network
 * was still reaching consensus when the client stopped waiting — it is not a
 * failure, and the transaction may still be accepted.
 */
export interface WriteResult {
  hash: string;
  confirmed: boolean;
}

export interface CreateDealInput {
  freelancer: HexAddress;
  title: string;
  specText: string;
  deadline: number;
  amountGen: string;
}

export type PendingAction =
  | "connect"
  | "create"
  | "submit"
  | "resolve"
  | "dispute"
  | "finalize"
  | "accept"
  | "refund"
  | null;

export interface ToastMessage {
  id: number;
  tone: "success" | "error" | "info";
  title: string;
  detail?: string;
}
