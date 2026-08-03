import { useCallback, useEffect, useMemo, useState } from "react";
import { CreateDealModal } from "./components/CreateDealModal";
import { DealCard } from "./components/DealCard";
import { DealDrawer } from "./components/DealDrawer";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { ToastStack } from "./components/ToastStack";
import {
  clientAccept,
  connectWallet,
  createDeal,
  disputeDeal,
  finalizeDeal,
  getConnectedAccounts,
  getDeals,
  IS_CONTRACT_CONFIGURED,
  refundExpired,
  resolveDeal,
  submitWork,
} from "./lib/genlayer";
import { EMPTY_REVIEW, formatGen } from "./lib/format";
import type {
  CreateDealInput,
  Deal,
  HexAddress,
  PendingAction,
  Review,
  ToastMessage,
  WriteResult,
} from "./types";

const DEMO_CONSENSUS_KEY =
  "fgc-v2|sources:eq|content-fingerprint:eq|authorship-tag:eq|evidence-truncation:eq|" +
  "criterion-vector:exact|score:+-8|payout-bucket:eq|reasoning:cites-endorsed-vector";

const seconds = (offset: number) => BigInt(Math.floor(Date.now() / 1000) + offset);

function demoReview(overrides: Partial<Review>): Review {
  return {
    ...EMPTY_REVIEW,
    phase: "INITIAL",
    consensusKey: DEMO_CONSENSUS_KEY,
    evidenceDigestLabel: "LEADER_OBSERVED",
    authorshipBound: true,
    ...overrides,
  };
}

const DEMO_DEALS: Deal[] = [
  {
    id: 3n,
    client: "0x11A65d6D90D76A33F0622E4Db175afAA027C9b10",
    freelancer: "0xAaE94379D8C446DB4b3f1aC165D61662cBa95478",
    title: "Launch-ready product landing page",
    specText:
      "Create a responsive product landing page with desktop and mobile layouts.\nDeploy the final build at a public HTTPS URL.\nInclude functional pricing, FAQ, and contact sections.\nAdd privacy-friendly analytics and document the integration.",
    specDigest: "9f2c1d4b7a6e5038c1b9d2f4a7e6c5d80319b2f4a7e6c5d80319b2f4a7e6c5d8",
    proofTag: "FG-3-7C41A9E2B0D6",
    submissionUrls: ["https://example.com", "https://github.com/example/landing"],
    status: "RESOLVED",
    amount: 1250000000000000000n,
    createdAt: seconds(-172800),
    deadline: seconds(172800),
    submittedAt: seconds(-36000),
    submissionCount: 1n,
    resolveAttempts: 1n,
    reviewRefundAt: seconds(259200),
    challengeUntil: seconds(21600),
    disputed: false,
    disputeNote: "",
    initial: demoReview({
      verdict: "PARTIAL_PAYMENT",
      payoutPercent: 75n,
      score: 82n,
      criterionVector: "C1:PASS|C2:PASS|C3:PASS|C4:FAIL",
      failCount: 1n,
      reasoning:
        "[Failed: C4; Unknown: none] The public page is responsive, deployed, and contains the requested sections. No observable analytics integration or implementation documentation was found, so the delivery substantially meets the brief but is incomplete.",
      sources: ["https://example.com", "https://github.com/example/landing"],
      evidenceFingerprint: "4a91c07bd53e2f18a6c4d90b7e35182f",
      evidenceDigest: "c0ffee1234567890abcdef0987654321",
      evidenceChars: 14820n,
    }),
    appeal: EMPTY_REVIEW,
    finalVerdict: "PARTIAL_PAYMENT",
    finalPayoutPercent: 75n,
    settled: false,
  },
  {
    id: 2n,
    client: "0x21A65d6D90D76A33F0622E4Db175afAA027C9b20",
    freelancer: "0xBbE94379D8C446DB4b3f1aC165D61662cBa95479",
    title: "Technical article and code examples",
    specText:
      "Publish a 1500+ word technical article.\nInclude at least three runnable code examples.\nLink all primary sources and provide a public repository.",
    specDigest: "1b7e4f8c2d905a63e4f8c2d905a63e4f8c2d905a63e4f8c2d905a63e4f8c2d90",
    proofTag: "FG-2-1E93B7C5A204",
    submissionUrls: [],
    status: "OPEN",
    amount: 500000000000000000n,
    createdAt: seconds(-86400),
    deadline: seconds(604800),
    submittedAt: 0n,
    submissionCount: 0n,
    resolveAttempts: 0n,
    reviewRefundAt: 0n,
    challengeUntil: 0n,
    disputed: false,
    disputeNote: "",
    initial: EMPTY_REVIEW,
    appeal: EMPTY_REVIEW,
    finalVerdict: "",
    finalPayoutPercent: 0n,
    settled: false,
  },
  {
    id: 1n,
    client: "0x31A65d6D90D76A33F0622E4Db175afAA027C9b30",
    freelancer: "0xCcE94379D8C446DB4b3f1aC165D61662cBa95470",
    title: "Open-source API integration",
    specText:
      "Implement the documented API integration.\nPublish readable source under an MIT license.\nInclude automated tests for success and error flows.",
    specDigest: "77aa31c9e5b0428d31c9e5b0428d31c9e5b0428d31c9e5b0428d31c9e5b0428d",
    proofTag: "FG-1-D82F60A4B1C7",
    submissionUrls: ["https://github.com/example/project"],
    status: "SETTLED",
    amount: 2000000000000000000n,
    createdAt: seconds(-1209600),
    deadline: seconds(-604800),
    submittedAt: seconds(-691200),
    submissionCount: 1n,
    resolveAttempts: 1n,
    reviewRefundAt: seconds(-518400),
    challengeUntil: seconds(-648000),
    disputed: false,
    disputeNote: "",
    initial: demoReview({
      verdict: "FULL_PAYMENT",
      payoutPercent: 100n,
      score: 94n,
      criterionVector: "C1:PASS|C2:PASS|C3:PASS",
      reasoning:
        "[Failed: none; Unknown: none] The repository contains the requested integration, an MIT license, and automated tests covering successful and failed requests. All requirements are directly evidenced.",
      sources: ["https://github.com/example/project"],
      evidenceFingerprint: "d31f6a2c84be0759f13a6c28de40b915",
      evidenceDigest: "5b1de9f04a3c7268bd15ef930a24c876",
      evidenceChars: 9430n,
      decidedAt: seconds(-680000),
    }),
    appeal: EMPTY_REVIEW,
    finalVerdict: "FULL_PAYMENT",
    finalPayoutPercent: 100n,
    settled: true,
  },
];

function App() {
  const [account, setAccount] = useState<HexAddress | null>(null);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [pending, setPending] = useState<PendingAction>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [messages, setMessages] = useState<ToastMessage[]>([]);

  const toast = useCallback((tone: ToastMessage["tone"], title: string, detail?: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setMessages((current) => [...current, { id, tone, title, detail }]);
    window.setTimeout(() => {
      setMessages((current) => current.filter((message) => message.id !== id));
    }, 5000);
  }, []);

  const loadDeals = useCallback(async () => {
    setLoading(true);
    try {
      if (!IS_CONTRACT_CONFIGURED) {
        setDeals(DEMO_DEALS);
        return;
      }
      const loaded = await getDeals();
      setDeals(loaded);
      setSelectedDeal((current) =>
        current ? loaded.find((deal) => deal.id === current.id) ?? current : null,
      );
    } catch (error) {
      setDeals(DEMO_DEALS);
      toast(
        "error",
        "Could not load Bradbury state",
        error instanceof Error ? error.message : "Showing demo data instead.",
      );
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void getConnectedAccounts().then((accounts) => setAccount(accounts[0] ?? null));
    void loadDeals();
  }, [loadDeals]);

  useEffect(() => {
    const handler = (...args: unknown[]) => {
      const accounts = (args[0] as string[] | undefined) ?? [];
      setAccount((accounts[0] as HexAddress | undefined) ?? null);
    };
    window.ethereum?.on?.("accountsChanged", handler);
    return () => window.ethereum?.removeListener?.("accountsChanged", handler);
  }, []);

  const stats = useMemo(() => {
    const locked = deals
      .filter((deal) => !deal.settled)
      .reduce((sum, deal) => sum + deal.amount, 0n);
    const resolved = deals.filter((deal) => deal.settled || deal.status === "RESOLVED").length;
    return { locked: formatGen(locked, 2), resolved };
  }, [deals]);

  const filteredDeals = useMemo(() => {
    if (filter === "ALL") return deals;
    if (filter === "ACTIVE") {
      return deals.filter((deal) => ["OPEN", "SUBMITTED", "NEEDS_REVIEW"].includes(deal.status));
    }
    if (filter === "RESOLUTION") return deals.filter((deal) => deal.status === "RESOLVED");
    return deals.filter((deal) => deal.settled || deal.status === "REFUNDED");
  }, [deals, filter]);

  async function handleConnect() {
    setPending("connect");
    try {
      const connected = await connectWallet();
      setAccount(connected);
      toast("success", "Wallet connected", "Bradbury is selected and ready.");
    } catch (error) {
      toast("error", "Wallet connection failed", error instanceof Error ? error.message : undefined);
    } finally {
      setPending(null);
    }
  }

  // A consensus review can outlast the receipt wait. Keep refreshing in the
  // background so the drawer picks the decision up on its own.
  const followUp = useCallback(() => {
    let attempts = 0;
    const tick = () => {
      attempts += 1;
      void loadDeals();
      if (attempts < 12) window.setTimeout(tick, 20_000);
    };
    window.setTimeout(tick, 20_000);
  }, [loadDeals]);

  async function withAction(
    action: Exclude<PendingAction, "connect" | null>,
    title: string,
    task: () => Promise<WriteResult>,
  ) {
    if (!account) throw new Error("Connect your wallet first.");
    setPending(action);
    try {
      const { hash, confirmed } = await task();
      if (confirmed) {
        toast("success", title, `${hash.slice(0, 12)}… accepted by the network.`);
      } else {
        toast(
          "info",
          `${title}: consensus still running`,
          `${hash.slice(0, 12)}… was submitted. Validators are still voting; this view refreshes itself.`,
        );
        followUp();
      }
      await loadDeals();
    } catch (error) {
      toast("error", `${title} failed`, error instanceof Error ? error.message : undefined);
      throw error;
    } finally {
      setPending(null);
    }
  }

  async function handleCreate(input: CreateDealInput) {
    await withAction("create", "Deal created", () => createDeal(account!, input));
    setCreateOpen(false);
  }

  function browseDeals() {
    document.querySelector("#deals")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="app-shell">
      <Header
        account={account}
        pending={pending}
        onConnect={() => void handleConnect()}
        onCreate={() => setCreateOpen(true)}
      />

      <main>
        <Hero
          dealCount={deals.length}
          lockedGen={stats.locked}
          resolvedCount={stats.resolved}
          onCreate={() => setCreateOpen(true)}
          onBrowse={browseDeals}
        />

        <section className="deals-section" id="deals">
          <div className="section-heading large-heading">
            <div>
              <span className="eyebrow"><span className="eyebrow-dot" />Transparent deal registry</span>
              <h2>Every brief, submission, and verdict in one place.</h2>
            </div>
            <button className="button button-primary" onClick={() => setCreateOpen(true)}>Create deal</button>
          </div>

          <div className="filter-row">
            {([
              ["ALL", "All deals"],
              ["ACTIVE", "Active"],
              ["RESOLUTION", "In challenge"],
              ["CLOSED", "Closed"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                className={filter === value ? "filter-button is-active" : "filter-button"}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
            <button className="refresh-button" onClick={() => void loadDeals()} disabled={loading}>
              {loading ? "Refreshing…" : "↻ Refresh"}
            </button>
          </div>

          {!IS_CONTRACT_CONFIGURED && (
            <div className="configuration-banner">
              <span>Demo mode</span>
              <p>Set <code>VITE_CONTRACT_ADDRESS</code> in <code>frontend/.env</code> to load live Bradbury deals.</p>
            </div>
          )}

          <div className="deal-grid">
            {filteredDeals.map((deal) => (
              <DealCard deal={deal} key={deal.id.toString()} onOpen={setSelectedDeal} />
            ))}
          </div>
          {!loading && filteredDeals.length === 0 && (
            <div className="empty-state"><span>◇</span><h3>No deals in this view</h3><p>Create the first one or choose another filter.</p></div>
          )}
        </section>

        <section className="workflow-section" id="how-it-works">
          <div className="section-heading centered-heading">
            <span className="eyebrow"><span className="eyebrow-dot" />A safer settlement flow</span>
            <h2>Judgment before money moves.</h2>
            <p>FreelanceGuard separates evidence review from final settlement, preserving a transparent challenge window.</p>
          </div>
          <div className="workflow-grid">
            <article><span className="workflow-number">01</span><div className="workflow-icon">▣</div><h3>Lock the brief</h3><p>The client escrows GEN and writes one observable requirement per line. The contract assigns stable criterion IDs and commits to a requirement digest.</p></article>
            <article><span className="workflow-number">02</span><div className="workflow-icon">↗</div><h3>Publish bound evidence</h3><p>The freelancer submits up to three public HTTPS sources carrying the deal's authorship token, so the artifact cannot be replayed from someone else's work.</p></article>
            <article><span className="workflow-number">03</span><div className="workflow-icon">◎</div><h3>Reach consensus</h3><p>Validators independently fetch and fingerprint every source and must agree on the complete criterion vector — not merely on the payout bucket.</p></article>
            <article><span className="workflow-number">04</span><div className="workflow-icon">✓</div><h3>Challenge or settle</h3><p>Either party can use one stricter appeal. After the challenge window, GEN is split according to the final outcome.</p></article>
          </div>
        </section>

        <section className="architecture-section" id="architecture">
          <div className="architecture-copy">
            <span className="eyebrow"><span className="eyebrow-dot" />Why GenLayer is central</span>
            <h2>The decisive workflow runs inside the Intelligent Contract.</h2>
            <p>
              The frontend never decides whether work deserves payment. It only submits intent and evidence references.
              The contract fetches public content, invokes validator LLMs, normalizes outputs, and enforces the settlement.
            </p>
            <ul>
              <li><b>Independent re-execution</b><span>Every validator re-fetches and re-evaluates the whole evidence bundle.</span></li>
              <li><b>Substantive equivalence</b><span>The criterion vector must match element by element, so a stored verdict can never hide a disagreement about which requirement failed.</span></li>
              <li><b>Bound evidence</b><span>A per-deal authorship token and a cross-validated content fingerprint tie the artifact to this deal and this freelancer.</span></li>
              <li><b>Honest audit trail</b><span>Each review stores the consensus key it was accepted under, and labels the byte-exact digest as a leader observation.</span></li>
            </ul>
          </div>
          <div className="architecture-diagram">
            <div className="diagram-node user-node"><span>01</span><strong>Client + freelancer</strong><small>Intent, funds, evidence bundle</small></div>
            <div className="diagram-arrow">↓</div>
            <div className="diagram-node contract-node"><span>02</span><strong>FreelanceGuard.py</strong><small>Escrow state + consensus policy</small></div>
            <div className="validator-row">
              <div><b>V1</b><small>Fetch + judge</small></div>
              <div><b>V2</b><small>Fetch + judge</small></div>
              <div><b>V3</b><small>Fetch + judge</small></div>
            </div>
            <div className="diagram-arrow">↓</div>
            <div className="diagram-node outcome-node"><span>03</span><strong>On-chain outcome</strong><small>100 / 75 / 50 / 25 / 0%</small></div>
          </div>
        </section>
      </main>

      <footer>
        <div className="brand footer-brand"><span className="brand-mark"><span>FG</span></span><span className="brand-copy"><strong>FreelanceGuard</strong><small>Built on GenLayer</small></span></div>
        <p>Evidence-based settlement for digital work. Testnet software, not legal advice.</p>
        <div><a href="#top">Back to top ↑</a></div>
      </footer>

      <CreateDealModal
        open={createOpen}
        account={account}
        pending={pending}
        onClose={() => setCreateOpen(false)}
        onConnect={() => void handleConnect()}
        onSubmit={handleCreate}
      />

      <DealDrawer
        deal={selectedDeal}
        account={account}
        pending={pending}
        onClose={() => setSelectedDeal(null)}
        onConnect={() => void handleConnect()}
        onSubmitWork={(deal, urls) =>
          withAction("submit", "Evidence submitted", () => submitWork(account!, deal.id, urls))
        }
        onResolve={(deal) =>
          withAction("resolve", "Consensus review accepted", () => resolveDeal(account!, deal.id))
        }
        onDispute={(deal, note) =>
          withAction("dispute", "Appeal accepted", () => disputeDeal(account!, deal.id, note))
        }
        onFinalize={(deal) =>
          withAction("finalize", "Settlement finalized", () => finalizeDeal(account!, deal.id))
        }
        onAccept={(deal) =>
          withAction("accept", "Work accepted", () => clientAccept(account!, deal.id))
        }
        onRefund={(deal) =>
          withAction("refund", "Expired escrow refunded", () => refundExpired(account!, deal.id))
        }
      />

      <ToastStack messages={messages} />
    </div>
  );
}

export default App;
