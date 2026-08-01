import type { Deal, HexAddress } from "../types";

const GEN_DECIMALS = 18n;
const GEN_BASE = 10n ** GEN_DECIMALS;

export function shortenAddress(address?: string, size = 4): string {
  if (!address) return "Not connected";
  return `${address.slice(0, 2 + size)}…${address.slice(-size)}`;
}

export function parseGen(value: string): bigint {
  const trimmed = value.trim();
  if (!/^\d+(\.\d{0,18})?$/.test(trimmed)) {
    throw new Error("Enter a valid GEN amount with up to 18 decimals.");
  }
  const [whole = "0", fraction = ""] = trimmed.split(".");
  const paddedFraction = `${fraction}000000000000000000`.slice(0, 18);
  return BigInt(whole) * GEN_BASE + BigInt(paddedFraction || "0");
}

export function formatGen(value: bigint, maxDecimals = 4): string {
  const whole = value / GEN_BASE;
  const fraction = (value % GEN_BASE).toString().padStart(18, "0");
  const visible = fraction.slice(0, maxDecimals).replace(/0+$/, "");
  return visible ? `${whole}.${visible}` : whole.toString();
}

export function formatDate(timestamp: bigint | number): string {
  const seconds = typeof timestamp === "bigint" ? Number(timestamp) : timestamp;
  if (!seconds) return "—";
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(seconds * 1000));
}

export function timeLeft(timestamp: bigint): string {
  const delta = Number(timestamp) * 1000 - Date.now();
  if (delta <= 0) return "Closed";
  const hours = Math.floor(delta / 3_600_000);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  const minutes = Math.max(1, Math.floor((delta % 3_600_000) / 60_000));
  return `${hours}h ${minutes}m`;
}

export function statusLabel(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function addressEquals(a?: string, b?: string): boolean {
  return Boolean(a && b && a.toLowerCase() === b.toLowerCase());
}

export function asAddress(value: unknown): HexAddress {
  const text = String(value ?? "0x0000000000000000000000000000000000000000");
  return text as HexAddress;
}

export function toBigInt(value: unknown): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") return BigInt(value);
  if (typeof value === "string" && value) return BigInt(value);
  return 0n;
}

export function normalizeDeal(id: bigint, raw: Record<string, unknown> | Map<string, unknown>): Deal {
  const source: Record<string, unknown> = raw instanceof Map ? Object.fromEntries(raw) : raw;
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      if (key in source) return source[key];
    }
    return undefined;
  };

  return {
    id,
    client: asAddress(pick("client")),
    freelancer: asAddress(pick("freelancer")),
    title: String(pick("title") ?? "Untitled deal"),
    specText: String(pick("spec_text", "specText") ?? ""),
    submissionUrl: String(pick("submission_url", "submissionUrl") ?? ""),
    status: String(pick("status") ?? "OPEN"),
    amount: toBigInt(pick("amount")),
    createdAt: toBigInt(pick("created_at", "createdAt")),
    deadline: toBigInt(pick("deadline")),
    submittedAt: toBigInt(pick("submitted_at", "submittedAt")),
    submissionCount: toBigInt(pick("submission_count", "submissionCount")),
    resolveAttempts: toBigInt(pick("resolve_attempts", "resolveAttempts")),
    reviewRefundAt: toBigInt(pick("review_refund_at", "reviewRefundAt")),
    challengeUntil: toBigInt(pick("challenge_until", "challengeUntil")),
    disputed: Boolean(pick("disputed")),
    disputeNote: String(pick("dispute_note", "disputeNote") ?? ""),
    initialVerdict: String(pick("initial_verdict", "initialVerdict") ?? ""),
    initialPayoutPercent: toBigInt(
      pick("initial_payout_percent", "initialPayoutPercent"),
    ),
    initialScore: toBigInt(pick("initial_score", "initialScore")),
    initialCriterionVector: String(
      pick("initial_criterion_vector", "initialCriterionVector") ?? "",
    ),
    initialReasoning: String(
      pick("initial_reasoning", "initialReasoning") ?? "",
    ),
    appealVerdict: String(pick("appeal_verdict", "appealVerdict") ?? ""),
    appealPayoutPercent: toBigInt(
      pick("appeal_payout_percent", "appealPayoutPercent"),
    ),
    appealScore: toBigInt(pick("appeal_score", "appealScore")),
    appealCriterionVector: String(
      pick("appeal_criterion_vector", "appealCriterionVector") ?? "",
    ),
    appealReasoning: String(pick("appeal_reasoning", "appealReasoning") ?? ""),
    finalVerdict: String(pick("final_verdict", "finalVerdict") ?? ""),
    finalPayoutPercent: toBigInt(
      pick("final_payout_percent", "finalPayoutPercent"),
    ),
    settled: Boolean(pick("settled")),
  };
}
