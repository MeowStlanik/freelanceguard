import { createClient } from "genlayer-js";
import { testnetBradbury } from "genlayer-js/chains";
import { ExecutionResult, TransactionStatus } from "genlayer-js/types";
import type { CreateDealInput, Deal, HexAddress } from "../types";
import { normalizeDeal, parseGen, toBigInt } from "./format";

export const CONTRACT_ADDRESS = (
  import.meta.env.VITE_CONTRACT_ADDRESS ||
  "0x0000000000000000000000000000000000000000"
) as HexAddress;

export const NETWORK_NAME = "testnetBradbury";
export const IS_CONTRACT_CONFIGURED = !/^0x0{40}$/i.test(CONTRACT_ADDRESS);

const readClient = createClient({ chain: testnetBradbury }) as any;
const MESSAGE_FEE_METHODS = new Set(["finalize", "client_accept", "refund_expired"]);

function requireProvider(): EthereumProvider {
  if (!window.ethereum) {
    throw new Error("No injected wallet found. Install MetaMask or a compatible wallet.");
  }
  return window.ethereum;
}

function writeClient(account: HexAddress) {
  return createClient({
    chain: testnetBradbury,
    account,
    provider: requireProvider(),
  }) as any;
}

export async function connectWallet(): Promise<HexAddress> {
  const provider = requireProvider();
  const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  const account = accounts[0] as HexAddress | undefined;
  if (!account) throw new Error("The wallet did not return an account.");

  const client = writeClient(account);
  await client.connect(NETWORK_NAME);
  return account;
}

export async function switchToBradbury(account: HexAddress): Promise<void> {
  await writeClient(account).connect(NETWORK_NAME);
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
): Promise<string> {
  return sendWrite(
    account,
    "create_deal",
    [input.freelancer, input.title, input.specText, BigInt(input.deadline)],
    parseGen(input.amountGen),
  );
}

export async function submitWork(
  account: HexAddress,
  dealId: bigint,
  url: string,
): Promise<string> {
  return sendWrite(account, "submit_work", [dealId, url]);
}

export async function resolveDeal(
  account: HexAddress,
  dealId: bigint,
): Promise<string> {
  return sendWrite(account, "resolve", [dealId]);
}

export async function disputeDeal(
  account: HexAddress,
  dealId: bigint,
  note: string,
): Promise<string> {
  return sendWrite(account, "dispute", [dealId, note]);
}

export async function finalizeDeal(
  account: HexAddress,
  dealId: bigint,
): Promise<string> {
  return sendWrite(account, "finalize", [dealId]);
}

export async function clientAccept(
  account: HexAddress,
  dealId: bigint,
): Promise<string> {
  return sendWrite(account, "client_accept", [dealId]);
}

export async function refundExpired(
  account: HexAddress,
  dealId: bigint,
): Promise<string> {
  return sendWrite(account, "refund_expired", [dealId]);
}

async function sendWrite(
  account: HexAddress,
  functionName: string,
  args: unknown[],
  value = 0n,
): Promise<string> {
  ensureContract();
  const client = writeClient(account);
  await client.connect(NETWORK_NAME);

  const request = {
    account,
    address: CONTRACT_ADDRESS,
    functionName,
    args,
    value,
  };

  let fees: Record<string, unknown> | undefined;
  try {
    const recommended = await client.estimateTransactionFeesForWrite(request);
    fees = {
      distribution: recommended.distribution,
      messageAllocations: recommended.messageAllocations,
      feeValue: recommended.feeValue,
    };
  } catch (error) {
    if (MESSAGE_FEE_METHODS.has(functionName)) {
      throw new Error(
        `Fee simulation failed for ${functionName}. This method emits a funded transfer and should not be submitted without message-fee allocation. ${error instanceof Error ? error.message : ""}`.trim(),
      );
    }
  }

  const hash = (await client.writeContract({
    ...request,
    ...(fees ? { fees } : {}),
  })) as string;

  const receipt = await readClient.waitForTransactionReceipt({
    hash,
    status: TransactionStatus.ACCEPTED,
    fullTransaction: false,
  });

  const execution = receipt?.txExecutionResultName;
  if (
    execution === ExecutionResult.FINISHED_WITH_ERROR ||
    execution === "FINISHED_WITH_ERROR"
  ) {
    throw new Error(`Transaction ${hash} reached consensus but contract execution failed.`);
  }
  return hash;
}

function ensureContract(): void {
  if (!IS_CONTRACT_CONFIGURED) {
    throw new Error(
      "Set VITE_CONTRACT_ADDRESS in frontend/.env before using contract actions.",
    );
  }
}
