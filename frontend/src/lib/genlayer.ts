import { createClient } from "genlayer-js";
import { testnetBradbury } from "genlayer-js/chains";
import { ExecutionResult, TransactionStatus } from "genlayer-js/types";
import type { CreateDealInput, Deal, HexAddress, WriteResult } from "../types";
import { normalizeDeal, parseGen, toBigInt } from "./format";

export const CONTRACT_ADDRESS = (
  import.meta.env.VITE_CONTRACT_ADDRESS ||
  "0x0000000000000000000000000000000000000000"
) as HexAddress;

export const NETWORK_NAME = "testnetBradbury";
export const IS_CONTRACT_CONFIGURED = !/^0x0{40}$/i.test(CONTRACT_ADDRESS);

const readClient = createClient({ chain: testnetBradbury }) as any;

const BRADBURY_CHAIN_ID_HEX = "0x107d";

type InjectedProvider = EthereumProvider & {
  isMetaMask?: boolean;
  isBraveWallet?: boolean;
  providers?: InjectedProvider[];
};

function requireProvider(): InjectedProvider {
  if (!window.ethereum) {
    throw new Error("No injected wallet found. Install MetaMask or a compatible wallet.");
  }

  const injected = window.ethereum as InjectedProvider;
  const candidates =
    Array.isArray(injected.providers) && injected.providers.length > 0
      ? injected.providers
      : [injected];

  // Prefer the actual MetaMask provider when several wallet extensions inject
  // providers into the same page. Fall back to the first EIP-1193 provider.
  const selectedProvider =
    candidates.find(
      (provider) => provider.isMetaMask === true && provider.isBraveWallet !== true,
    ) ?? candidates[0];

  if (!selectedProvider) {
    throw new Error("No injected EIP-1193 wallet provider found.");
  }

  return selectedProvider;
}

function providerErrorCode(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const record = error as Record<string, unknown>;

  if (typeof record.code === "number") return record.code;

  const nested = record.data;
  if (nested && typeof nested === "object") {
    const nestedCode = (nested as Record<string, unknown>).code;
    if (typeof nestedCode === "number") return nestedCode;
  }

  return undefined;
}

async function ensureBradburyNetwork(
  provider: InjectedProvider = requireProvider(),
): Promise<void> {
  const currentChainId = (await provider.request({
    method: "eth_chainId",
  })) as string;

  if (currentChainId.toLowerCase() === BRADBURY_CHAIN_ID_HEX) return;

  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: BRADBURY_CHAIN_ID_HEX }],
    });
  } catch (error) {
    if (providerErrorCode(error) !== 4902) throw error;

    await provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: BRADBURY_CHAIN_ID_HEX,
          chainName: "GenLayer Bradbury Testnet",
          nativeCurrency: {
            name: "GEN",
            symbol: "GEN",
            decimals: 18,
          },
          rpcUrls: ["https://rpc-bradbury.genlayer.com"],
          blockExplorerUrls: ["https://explorer-bradbury.genlayer.com"],
        },
      ],
    });
  }
}

function writeClient(account: HexAddress) {
  return createClient({
    chain: testnetBradbury,
    account,
    provider: requireProvider(),
  }) as any;
}

function providerErrorMessage(error: unknown): string {
  const seen = new Set<unknown>();

  function visit(value: unknown): string | undefined {
    if (value == null || seen.has(value)) return undefined;
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value !== "object") return undefined;

    seen.add(value);
    const record = value as Record<string, unknown>;
    const keys = ["shortMessage", "message", "details", "reason"];
    for (const key of keys) {
      const candidate = visit(record[key]);
      if (candidate) return candidate;
    }

    const nestedKeys = ["data", "cause", "error"];
    for (const key of nestedKeys) {
      const candidate = visit(record[key]);
      if (candidate) return candidate;
    }
    return undefined;
  }

  return visit(error) ?? "The wallet or GenLayer RPC rejected the transaction.";
}

async function assertActiveWallet(account: HexAddress): Promise<void> {
  const provider = requireProvider();
  const accounts = (await provider.request({ method: "eth_accounts" })) as string[];
  const active = accounts[0];

  if (!active) throw new Error("MetaMask is not connected.");
  if (active.toLowerCase() !== account.toLowerCase()) {
    throw new Error(
      `MetaMask account changed. Expected ${account}, but the active account is ${active}. Reconnect the wallet.`,
    );
  }
}

export async function connectWallet(): Promise<HexAddress> {
  const provider = requireProvider();
  const accounts = (await provider.request({
    method: "eth_requestAccounts",
  })) as string[];
  const account = accounts[0] as HexAddress | undefined;
  if (!account) throw new Error("The wallet did not return an account.");

  await ensureBradburyNetwork(provider);
  return account;
}

export async function switchToBradbury(account: HexAddress): Promise<void> {
  await assertActiveWallet(account);
  await ensureBradburyNetwork();
}

export async function getConnectedAccounts(): Promise<HexAddress[]> {
  if (!window.ethereum) return [];
  const accounts = (await window.ethereum.request({ method: "eth_accounts" })) as string[];
  return accounts.map((account) => account as HexAddress);
}

export async function getDealCount(): Promise<bigint> {
  ensureContract();
  const value = await readClient.readContract({
    address: CONTRACT_ADDRESS,
    functionName: "get_deal_count",
    args: [],
    stateStatus: "accepted",
  });
  return toBigInt(value);
}

export async function getDeal(id: bigint): Promise<Deal> {
  ensureContract();
  const value = (await readClient.readContract({
    address: CONTRACT_ADDRESS,
    functionName: "get_deal",
    args: [id],
    stateStatus: "accepted",
  })) as Record<string, unknown>;
  return normalizeDeal(id, value);
}

export async function getDeals(limit = 50): Promise<Deal[]> {
  const count = await getDealCount();
  const start = count > BigInt(limit) ? count - BigInt(limit) + 1n : 1n;
  const ids: bigint[] = [];
  for (let id = start; id <= count; id += 1n) ids.push(id);
  const deals = await Promise.all(ids.map((id) => getDeal(id)));
  return deals.reverse();
}

export async function createDeal(
  account: HexAddress,
  input: CreateDealInput,
): Promise<WriteResult> {
  return sendWrite(
    account,
    "create_deal",
    [input.freelancer, input.title, input.specText, BigInt(input.deadline)],
    parseGen(input.amountGen),
  );
}

export async function getConsensusKey(): Promise<string> {
  ensureContract();
  const value = await readClient.readContract({
    address: CONTRACT_ADDRESS,
    functionName: "get_consensus_key",
    args: [],
    stateStatus: "accepted",
  });
  return String(value ?? "");
}

export async function submitWork(
  account: HexAddress,
  dealId: bigint,
  urls: string[],
): Promise<WriteResult> {
  // The contract accepts a newline-separated bundle of up to three public
  // HTTPS sources and re-parses it deterministically.
  return sendWrite(account, "submit_work", [dealId, urls.join("\n")]);
}

export async function resolveDeal(
  account: HexAddress,
  dealId: bigint,
): Promise<WriteResult> {
  return sendWrite(account, "resolve", [dealId]);
}

export async function disputeDeal(
  account: HexAddress,
  dealId: bigint,
  note: string,
): Promise<WriteResult> {
  return sendWrite(account, "dispute", [dealId, note]);
}

export async function finalizeDeal(
  account: HexAddress,
  dealId: bigint,
): Promise<WriteResult> {
  return sendWrite(account, "finalize", [dealId]);
}

export async function clientAccept(
  account: HexAddress,
  dealId: bigint,
): Promise<WriteResult> {
  return sendWrite(account, "client_accept", [dealId]);
}

export async function refundExpired(
  account: HexAddress,
  dealId: bigint,
): Promise<WriteResult> {
  return sendWrite(account, "refund_expired", [dealId]);
}

// Adjudication runs real LLM validators, so a `resolve` can sit in PROPOSING or
// COMMITTING for several minutes. Waiting 3 minutes covers the common case;
// beyond that the call reports back as unconfirmed rather than as a failure,
// because the transaction is still perfectly likely to be accepted.
const RECEIPT_INTERVAL_MS = 5_000;
const RECEIPT_RETRIES = 36;

async function sendWrite(
  account: HexAddress,
  functionName: string,
  args: unknown[],
  value = 0n,
): Promise<WriteResult> {
  ensureContract();

  let hash: string;
  try {
    await assertActiveWallet(account);

    await ensureBradburyNetwork();

    const client = writeClient(account);

    // Keep the write request aligned with the documented browser-wallet API.
    // The signer account already belongs to the client, so do not override it
    // in writeContract and do not inject undocumented custom fee fields.
    hash = (await client.writeContract({
      address: CONTRACT_ADDRESS,
      functionName,
      args,
      value,
    })) as string;
  } catch (error) {
    throw new Error(providerErrorMessage(error));
  }

  let receipt: { txExecutionResultName?: string } | undefined;
  try {
    receipt = await readClient.waitForTransactionReceipt({
      hash,
      status: TransactionStatus.ACCEPTED,
      fullTransaction: false,
      interval: RECEIPT_INTERVAL_MS,
      retries: RECEIPT_RETRIES,
    });
  } catch {
    // The wallet accepted the transaction and the network is still working on
    // it. Reporting a failure here would contradict what lands on chain.
    return { hash, confirmed: false };
  }

  const execution = receipt?.txExecutionResultName;
  if (
    execution === ExecutionResult.FINISHED_WITH_ERROR ||
    execution === "FINISHED_WITH_ERROR"
  ) {
    throw new Error(
      `Transaction ${hash} reached consensus but contract execution failed. Open the transaction in Bradbury Explorer for the execution error.`,
    );
  }
  return { hash, confirmed: true };
}

function ensureContract(): void {
  if (!IS_CONTRACT_CONFIGURED) {
    throw new Error(
      "Set VITE_CONTRACT_ADDRESS in frontend/.env before using contract actions.",
    );
  }
}
