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
import { formatGen } from "./lib/format";
import type {
  CreateDealInput,
  Deal,
  HexAddress,
  PendingAction,
  ToastMessage,
} from "./types";

const DEMO_DEALS: Deal[] = [
  {
    id: 3n,
    client: "0x11A65d6D90D76A33F0622E4Db175afAA027C9b10",
    freelancer: "0xAaE94379D8C446DB4b3f1aC165D61662cBa95478",
    title: "Launch-ready product landing page",
    specText:
      "Create a responsive product landing page with desktop and mobile layouts.\nDeploy the final build at a public HTTPS URL.\nInclude functional pricing, FAQ, and contact sections.\nAdd privacy-friendly analytics and document the integration.",
    submissionUrl: "https://example.com",
    status: "RESOLVED",
    amount: 1250000000000000000n,
    createdAt: BigInt(Math.floor(Date.now() / 1000) - 172800),
    deadline: BigInt(Math.floor(Date.now() / 1000) + 172800),
    submittedAt: BigInt(Math.floor(Date.now() / 1000) - 36000),
    submissionCount: 1n,
    resolveAttempts: 1n,
    reviewRefundAt: BigInt(Math.floor(Date.now() / 1000) + 259200),
    challengeUntil: BigInt(Math.floor(Date.now() / 1000) + 21600),
    disputed: false,
    disputeNote: "",
    initialVerdict: "PARTIAL_PAYMENT",
    initialPayoutPercent: 75n,
    initialScore: 82n,
    initialCriterionVector: "C1:PASS|C2:PASS|C3:PASS|C4:FAIL",
    initialReasoning:
      "The public page is responsive, deployed, and contains the requested sections. No observable analytics integration or implementation documentation was found, so the delivery substantially meets the brief but is incomplete.",
    appealVerdict: "",
    appealPayoutPercent: 0n,
    appealScore: 0n,
    appealCriterionVector: "",
    appealReasoning: "",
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
    submissionUrl: "",
    status: "OPEN",
    amount: 500000000000000000n,
    createdAt: BigInt(Math.floor(Date.now() / 1000) - 86400),
    deadline: BigInt(Math.floor(Date.now() / 1000) + 604800),
    submittedAt: 0n,
    submissionCount: 0n,
    resolveAttempts: 0n,
    reviewRefundAt: 0n,
    challengeUntil: 0n,
    disputed: false,
    disputeNote: "",
    initialVerdict: "",
    initialPayoutPercent: 0n,
    initialScore: 0n,
    initialCriterionVector: "",
    initialReasoning: "",
    appealVerdict: "",
    appealPayoutPercent: 0n,
    appealScore: 0n,
    appealCriterionVector: "",
    appealReasoning: "",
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
    submissionUrl: "https://github.com/example/project",
    status: "SETTLED",
    amount: 2000000000000000000n,
    createdAt: BigInt(Math.floor(Date.now() / 1000) - 1209600),
    deadline: BigInt(Math.floor(Date.now() / 1000) - 604800),
    submittedAt: BigInt(Math.floor(Date.now() / 1000) - 691200),
    submissionCount: 1n,
    resolveAttempts: 1n,
    reviewRefundAt: BigInt(Math.floor(Date.now() / 1000) - 518400),
    challengeUntil: BigInt(Math.floor(Date.now() / 1000) - 648000),
    disputed: false,
    disputeNote: "",
    initialVerdict: "FULL_PAYMENT",
    initialPayoutPercent: 100n,
    initialScore: 94n,
    initialCriterionVector: "C1:PASS|C2:PASS|C3:PASS",
    initialReasoning:
      "The repository contains the requested integration, an MIT license, and automated tests covering successful and failed requests. All requirements are directly evidenced.",
    appealVerdict: "",
    appealPayoutPercent: 0n,
    appealScore: 0n,
    appealCriterionVector: "",
    appealReasoning: "",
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

  async function withAction(
    action: Exclude<PendingAction, "connect" | null>,
    title: string,
    task: () => Promise<string>,
  ) {
    if (!account) throw new Error("Connect your wallet first.");
    setPending(action);
    try {
      const hash = await task();
      toast("success", title, `${hash.slice(0, 12)}… accepted by the network.`);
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
            <article><span className="workflow-number">01</span><div className="workflow-icon">▣</div><h3>Lock the brief</h3><p>The client escrows GEN and writes one observable requirement per line. The contract assigns stable criterion IDs.</p></article>
            <article><span className="workflow-number">02</span><div className="workflow-icon">↗</div><h3>Submit public evidence</h3><p>The freelancer provides a public HTTPS artifact: a deployment, repository, article, report, or documentation page.</p></article>
            <article><span className="workflow-number">03</span><div className="workflow-icon">◎</div><h3>Reach consensus</h3><p>Validators independently fetch and score the same artifact, agreeing on the low-entropy payout bucket and number of failed requirements.</p></article>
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
              <li><b>Independent re-execution</b><span>Every validator re-fetches and re-evaluates the artifact.</span></li>
              <li><b>Low-entropy equivalence</b><span>Validators compare the payout bucket and FAIL count, while full vectors remain auditable.</span></li>
              <li><b>Prompt-injection resistance</b><span>Submitted content is explicitly treated as untrusted evidence.</span></li>
              <li><b>Protected review window</b><span>A submitted deal cannot be refunded at the original deadline; retries extend protection.</span></li>
            </ul>
          </div>
          <div className="architecture-diagram">
            <div className="diagram-node user-node"><span>01</span><strong>Client + freelancer</strong><small>Intent, funds, evidence URL</small></div>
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
        onSubmitWork={(deal, url) =>
          withAction("submit", "Work submitted", () => submitWork(account!, deal.id, url))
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
