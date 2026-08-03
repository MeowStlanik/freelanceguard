import type { Deal, HexAddress, Review } from "../types";

const GEN_DECIMALS = 18n;
const GEN_BASE = 10n ** GEN_DECIMALS;

export function shortenAddress(address?: string, size = 4): string {
  if (!address) return "Not connected";
  return `${address.slice(0, 2 + size)}…${address.slice(-size)}`;
}

export function shortenDigest(value?: string, size = 8): string {
  if (!value) return "—";
  if (value.length <= size * 2 + 1) return value;
  return `${value.slice(0, size)}…${value.slice(-size)}`;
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

export function splitLines(value: unknown): string[] {
  return String(value ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** The contract stores the criterion vector as `C1:PASS|C2:FAIL`. */
export function parseVector(vector: string): { id: string; state: string }[] {
  if (!vector || vector === "SOURCE:UNKNOWN") return [];
  return vector
    .split("|")
    .map((entry) => {
      const [id = "?", state = "UNKNOWN"] = entry.split(":");
      return { id, state };
    })
    .filter((entry) => entry.id !== "?");
}

/** Splits the on-chain narrative into the contract-derived citation and the model text. */
export function splitReasoning(reasoning: string): { citation: string; narrative: string } {
  const match = /^\[(.*?)\]\s*/.exec(reasoning ?? "");
  if (!match) return { citation: "", narrative: reasoning ?? "" };
  return {
    citation: match[1] ?? "",
    narrative: (reasoning ?? "").slice(match[0].length),
  };
}

type RawRecord = Record<string, unknown>;

function toRecord(raw: unknown): RawRecord {
  if (raw instanceof Map) return Object.fromEntries(raw);
  if (raw && typeof raw === "object") return raw as RawRecord;
  return {};
}

function picker(source: RawRecord) {
  return (...keys: string[]) => {
    for (const key of keys) {
      if (key in source) return source[key];
    }
    return undefined;
  };
}

export const EMPTY_REVIEW: Review = {
  phase: "",
  verdict: "",
  payoutPercent: 0n,
  score: 0n,
  criterionVector: "",
  failCount: 0n,
  unknownCount: 0n,
  reasoning: "",
  sources: [],
  evidenceFingerprint: "",
  evidenceDigest: "",
  evidenceDigestLabel: "",
  evidenceChars: 0n,
  evidenceTruncated: false,
  authorshipBound: false,
  consensusKey: "",
  decidedAt: 0n,
};

export function normalizeReview(raw: unknown): Review {
  const source = toRecord(raw);
  const pick = picker(source);

  return {
    phase: String(pick("phase") ?? ""),
    verdict: String(pick("verdict") ?? ""),
    payoutPercent: toBigInt(pick("payout_percent", "payoutPercent")),
    score: toBigInt(pick("score")),
    criterionVector: String(pick("criterion_vector", "criterionVector") ?? ""),
    failCount: toBigInt(pick("fail_count", "failCount")),
    unknownCount: toBigInt(pick("unknown_count", "unknownCount")),
    reasoning: String(pick("reasoning") ?? ""),
    sources: splitLines(pick("sources")),
    evidenceFingerprint: String(
      pick("evidence_fingerprint", "evidenceFingerprint") ?? "",
    ),
    evidenceDigest: String(pick("evidence_digest", "evidenceDigest") ?? ""),
    evidenceDigestLabel: String(
      pick("evidence_digest_label", "evidenceDigestLabel") ?? "",
    ),
    evidenceChars: toBigInt(pick("evidence_chars", "evidenceChars")),
    evidenceTruncated: Boolean(pick("evidence_truncated", "evidenceTruncated")),
    authorshipBound: Boolean(pick("authorship_bound", "authorshipBound")),
    consensusKey: String(pick("consensus_key", "consensusKey") ?? ""),
    decidedAt: toBigInt(pick("decided_at", "decidedAt")),
  };
}

export function normalizeDeal(id: bigint, raw: unknown): Deal {
  const source = toRecord(raw);
  const pick = picker(source);

  return {
    id,
    client: asAddress(pick("client")),
    freelancer: asAddress(pick("freelancer")),
    title: String(pick("title") ?? "Untitled deal"),
    specText: String(pick("spec_text", "specText") ?? ""),
    specDigest: String(pick("spec_digest", "specDigest") ?? ""),
    proofTag: String(pick("proof_tag", "proofTag") ?? ""),
    submissionUrls: splitLines(pick("submission_urls", "submissionUrls")),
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
    initial: normalizeReview(pick("initial")),
    appeal: normalizeReview(pick("appeal")),
    finalVerdict: String(pick("final_verdict", "finalVerdict") ?? ""),
    finalPayoutPercent: toBigInt(pick("final_payout_percent", "finalPayoutPercent")),
    settled: Boolean(pick("settled")),
  };
}
