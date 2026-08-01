export type HexAddress = `0x${string}`;

export type DealStatus =
  | "OPEN"
  | "SUBMITTED"
  | "RESOLVED"
  | "NEEDS_REVIEW"
  | "SETTLED"
  | "REFUNDED"
  | string;

export interface Deal {
  id: bigint;
  client: HexAddress;
  freelancer: HexAddress;
  title: string;
  specText: string;
  submissionUrl: string;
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
  initialVerdict: string;
  initialPayoutPercent: bigint;
  initialScore: bigint;
  initialCriterionVector: string;
  initialReasoning: string;
  appealVerdict: string;
  appealPayoutPercent: bigint;
  appealScore: bigint;
  appealCriterionVector: string;
  appealReasoning: string;
  finalVerdict: string;
  finalPayoutPercent: bigint;
  settled: boolean;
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
