import { createPublicClient, defineChain, encodeAbiParameters, erc20Abi, fallback, http, keccak256, parseAbi, parseAbiItem, type Address, type Hex } from "viem";
import vaultAbi from "@/abi/NexwardVault.json";
import lockerAbi from "@/abi/NexwardLocker.json";
import { CHAIN_ID, D, LOG_SPAN, RPC_URLS } from "./config";

export const VAULT_ABI = vaultAbi as readonly unknown[];
export const LOCKER_ABI = lockerAbi as readonly unknown[];
export const TOKEN_ABI = erc20Abi as readonly unknown[];

/** The parts of the Pons launch factory and of a Pons hook the site reads. */
const PONS_FACTORY_ABI = parseAbi([
  "struct LaunchedToken { address token; address curve; address deployer; address creatorFeeRecipient; address pairToken; uint256 graduationThreshold; uint24 poolFee; int24 tickSpacing; uint16 creatorTaxBps; bool buybackEnabled; uint8 phase; uint256 sweptQuote; uint256 sweptTokens; uint256 sweptAt; bool exists; }",
  "function getLaunchedToken(address token) view returns (LaunchedToken)",
  "function defaultHook() view returns (address)",
]);
const PONS_HOOK_ABI = parseAbi([
  "function launches(bytes32 poolId) view returns (bool registered, bool memecoinIsCurrency0, address memecoin, address quoteToken, address creator, address buybackCreatorRecipient, uint16 creatorTaxBps, uint16 protocolFeeShareBps, uint16 buybackBurnBps, uint16 hookFeeBps, uint16 maxInternalPriceImpactBps, bool buybackEnabled, uint64 buybackVestingSeconds)",
  "function pendingFees(bytes32 poolId, address currency) view returns (uint256)",
  "function pendingCreatorTax(bytes32 poolId, address currency) view returns (uint256)",
  "function currentSnipeTaxBps(bytes32 poolId, bool zeroForOne) view returns (uint256)",
  "function hookFeeBps() view returns (uint256)",
  "function protocolFeeShareBps() view returns (uint256)",
  "function feeEscrow() view returns (address)",
]);

export const robinhoodChain = defineChain({
  id: CHAIN_ID,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: RPC_URLS } },
  blockExplorers: { default: { name: "Explorer", url: D.explorer } },
  contracts: { multicall3: { address: D.multicall3 } },
});

/** One RPC, or the list in order: a host that does not answer hands the request to the next. */
export const transport = RPC_URLS.length > 1 ? fallback(RPC_URLS.map((u) => http(u, { timeout: 8_000 }))) : http(RPC_URLS[0]);

export const client = createPublicClient({ chain: robinhoodChain, transport, batch: { multicall: true } });

const ETHER = "0x0000000000000000000000000000000000000000" as Address;

export type PoolKey = { currency0: Address; currency1: Address; fee: number; tickSpacing: number; hooks: Address };

const EXTSLOAD = [
  {
    type: "function",
    name: "extsload",
    stateMutability: "view",
    inputs: [{ name: "slot", type: "bytes32" }],
    outputs: [{ type: "bytes32" }],
  },
] as const;

/** v4-core StateLibrary: pools mapping at slot 6; slot0 = sqrtPriceX96 (160) | tick (24) | fees. */
const poolStateSlot = (poolId: Hex) => keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "uint256" }], [poolId, 6n]));

export type Receipt = {
  week: number;
  timestamp: number;
  blockNumber: number;
  causePaid: bigint;
  potFunded: bigint;
};

/** The coin the vault is bound to, with where it trades and where its fees wait. */
export type Coin = {
  address: Address;
  name: string;
  symbol: string;
  supply: bigint;
  locker: Address;
  hook: Address;
  escrow: Address;
  poolId: Hex;
  poolKey: PoolKey;
  /** Where Pons pays the creator fees right now. */
  feeRecipient: Address;
  buyback: boolean;
  /** Ethereum per whole coin. */
  price: number;
  /** The tax Pons adds to buys in a pool's opening seconds, in basis points; zero afterwards. */
  openingTaxBps: number;
};

export type Snapshot = {
  block: number;
  time: number;
  /** False in a build from before the vault's deployment. */
  deployed: boolean;
  coin: Coin | null;
  /** What a swap pays, in basis points: the Pons hook fee and the coin's creator tax. */
  hookFeeBps: number;
  creatorTaxBps: number;
  /** The part of the hook fee Pons keeps, in basis points of the fee. */
  ponsShareBps: number;
  epoch0: number;
  nextWeek: number;
  causePaidTotal: bigint;
  potFundedTotal: bigint;
  topUpTotal: bigint;
  claimedTotal: bigint;
  causeAccrued: bigint;
  potAccrued: bigint;
  /** Credited to the vault in the Pons escrow, not pulled in yet. */
  claimable: bigint;
  /** The vault's part of the fees Pons has not swept into the escrow yet. */
  unswept: bigint;
  vaultBalance: bigint;
  totalLocked: bigint;
  rewardRate: bigint;
  periodFinish: number;
  rewardsFunded: bigint;
  rewardsPaid: bigint;
  receipts: Receipt[];
};

/** Everything that reaches the vault and has not gone out in a weekly run yet. */
export const waiting = (s: Snapshot) => s.vaultBalance + s.claimable + s.unswept;
/** The share of a swap's Ethereum side that reaches the vault, in basis points. */
export const vaultShareBps = (s: Pick<Snapshot, "hookFeeBps" | "creatorTaxBps" | "ponsShareBps">) =>
  (s.hookFeeBps * (10_000 - s.ponsShareBps)) / 10_000 + s.creatorTaxBps;

type Call = { address: Address; abi: readonly unknown[]; functionName: string; args?: readonly unknown[] };

async function read<T>(c: Call): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (await client.readContract(c as any)) as T;
}

type Launch = readonly [boolean, boolean, Address, Address, Address, Address, number, number, number, number, number, boolean, bigint];

async function readCoin(vault: Address, token: Address): Promise<{ coin: Coin; launch: Launch; unswept: bigint }> {
  const v = (fn: string) => ({ address: vault, abi: VAULT_ABI, functionName: fn });
  const t = (fn: string) => ({ address: token, abi: TOKEN_ABI, functionName: fn });
  const [locker, hook, poolId, name, symbol, supply, launched] = await Promise.all([
    read<Address>(v("locker")),
    read<Address>(v("ponsHook")),
    read<Hex>(v("poolId")),
    read<string>(t("name")),
    read<string>(t("symbol")),
    read<bigint>(t("totalSupply")),
    client.readContract({ address: D.ponsFactory, abi: PONS_FACTORY_ABI, functionName: "getLaunchedToken", args: [token] }),
  ]);
  const h = (fn: string, args: readonly unknown[] = []) => ({ address: hook, abi: PONS_HOOK_ABI as readonly unknown[], functionName: fn, args });
  const [launch, pendingFees, pendingTax, openingTax, escrow, slot0] = await Promise.all([
    read<Launch>(h("launches", [poolId])),
    read<bigint>(h("pendingFees", [poolId, ETHER])),
    read<bigint>(h("pendingCreatorTax", [poolId, ETHER])),
    read<bigint>(h("currentSnipeTaxBps", [poolId, true])),
    read<Address>(h("feeEscrow")),
    client.readContract({ address: D.poolManager, abi: EXTSLOAD, functionName: "extsload", args: [poolStateSlot(poolId)] }),
  ]);
  const sqrtPriceX96 = BigInt(slot0) & ((1n << 160n) - 1n);
  const p = Number(sqrtPriceX96) / 2 ** 96;
  const coinsPerEther = p * p;
  const feeRecipient = launch[4];
  const paysVault = feeRecipient.toLowerCase() === vault.toLowerCase();
  // The creator's part of the fees still held by the hook: the hook fee less Pons' share, and the whole creator tax.
  const unswept = paysVault ? (pendingFees * BigInt(10_000 - launch[7])) / 10_000n + pendingTax : 0n;
  return {
    coin: {
      address: token,
      name,
      symbol,
      supply,
      locker,
      hook,
      escrow,
      poolId,
      poolKey: { currency0: ETHER, currency1: token, fee: launched.poolFee, tickSpacing: launched.tickSpacing, hooks: hook },
      feeRecipient,
      buyback: launch[11],
      price: coinsPerEther > 0 ? 1 / coinsPerEther : 0,
      openingTaxBps: Number(openingTax),
    },
    launch,
    unswept,
  };
}

/** The rates a launch on Pons gets today, read from the factory's default hook. */
async function readPonsRates(): Promise<{ hookFeeBps: number; ponsShareBps: number }> {
  const hook = await client.readContract({ address: D.ponsFactory, abi: PONS_FACTORY_ABI, functionName: "defaultHook" });
  const [fee, share] = await Promise.all([
    client.readContract({ address: hook, abi: PONS_HOOK_ABI, functionName: "hookFeeBps" }),
    client.readContract({ address: hook, abi: PONS_HOOK_ABI, functionName: "protocolFeeShareBps" }),
  ]);
  return { hookFeeBps: Number(fee), ponsShareBps: Number(share) };
}

const EMPTY = {
  coin: null,
  creatorTaxBps: 0,
  epoch0: 0,
  nextWeek: 0,
  causePaidTotal: 0n,
  potFundedTotal: 0n,
  topUpTotal: 0n,
  claimedTotal: 0n,
  causeAccrued: 0n,
  potAccrued: 0n,
  claimable: 0n,
  unswept: 0n,
  vaultBalance: 0n,
  totalLocked: 0n,
  rewardRate: 0n,
  periodFinish: 0,
  rewardsFunded: 0n,
  rewardsPaid: 0n,
  receipts: [] as Receipt[],
};

export async function readSnapshot(): Promise<Snapshot> {
  const vault = D.vault;
  if (!vault) {
    const [blk, rates] = await Promise.all([client.getBlock(), readPonsRates()]);
    return { ...EMPTY, ...rates, block: Number(blk.number), time: Number(blk.timestamp), deployed: false };
  }
  const v = (fn: string) => ({ address: vault, abi: VAULT_ABI, functionName: fn });
  const [blk, token, epoch0, nextWeek, causePaidTotal, potFundedTotal, topUpTotal, claimedTotal] = await Promise.all([
    client.getBlock(),
    read<Address>(v("token")),
    read<bigint>(v("epoch0")),
    read<bigint>(v("nextWeek")),
    read<bigint>(v("causePaidTotal")),
    read<bigint>(v("potFundedTotal")),
    read<bigint>(v("topUpTotal")),
    read<bigint>(v("claimedTotal")),
  ]);
  const [causeAccrued, potAccrued, receiptCount, claimable, vaultBalance] = await Promise.all([
    read<bigint>(v("causeAccrued")),
    read<bigint>(v("potAccrued")),
    read<bigint>(v("receiptCount")),
    read<bigint>(v("claimable")),
    client.getBalance({ address: vault }),
  ]);
  const base = {
    ...EMPTY,
    block: Number(blk.number),
    time: Number(blk.timestamp),
    deployed: true,
    epoch0: Number(epoch0),
    nextWeek: Number(nextWeek),
    causePaidTotal,
    potFundedTotal,
    topUpTotal,
    claimedTotal,
    causeAccrued,
    potAccrued,
    claimable,
    vaultBalance,
  };
  if (token === ETHER) return { ...base, ...(await readPonsRates()) };

  const { coin, launch, unswept } = await readCoin(vault, token);
  const l = (fn: string) => ({ address: coin.locker, abi: LOCKER_ABI, functionName: fn });
  const [totalLocked, rewardRate, periodFinish, rewardsFunded, rewardsPaid] = await Promise.all([
    read<bigint>(l("totalLocked")),
    read<bigint>(l("rewardRate")),
    read<bigint>(l("periodFinish")),
    read<bigint>(l("rewardsFunded")),
    read<bigint>(l("rewardsPaid")),
  ]);
  const n = Number(receiptCount);
  const receipts = await Promise.all(
    Array.from({ length: Math.min(n, 52) }, (_, k) => n - 1 - k).map(async (i) => {
      const r = await read<{ week: bigint; timestamp: bigint; blockNumber: bigint; causePaid: bigint; potFunded: bigint }>({
        ...v("receipt"),
        args: [BigInt(i)],
      });
      return { week: Number(r.week), timestamp: Number(r.timestamp), blockNumber: Number(r.blockNumber), causePaid: r.causePaid, potFunded: r.potFunded };
    }),
  );
  return {
    ...base,
    coin,
    hookFeeBps: launch[9],
    creatorTaxBps: launch[6],
    ponsShareBps: launch[7],
    unswept,
    totalLocked,
    rewardRate,
    periodFinish: Number(periodFinish),
    rewardsFunded,
    rewardsPaid,
    receipts,
  };
}

export type SwapRow = { block: number; tx: string; buy: boolean; eth: bigint; tokens: bigint; sender: string };

const SWAP_EVENT = parseAbiItem(
  "event Swap(bytes32 indexed id, address indexed sender, int128 amount0, int128 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick, uint24 fee)",
);

/** Recent swaps of the coin's pool from the PoolManager's own events (newest first), in windows no RPC refuses. */
export async function readRecentSwaps(poolId: Hex, windows = 3, span = LOG_SPAN): Promise<SwapRow[]> {
  const rows: SwapRow[] = [];
  let to = Number(await client.getBlockNumber());
  for (let w = 0; w < windows && to > D.deployBlock; w++) {
    const from = Math.max(D.deployBlock, to - span + 1);
    const logs = await client.getLogs({
      address: D.poolManager,
      event: SWAP_EVENT,
      args: { id: poolId },
      fromBlock: BigInt(from),
      toBlock: BigInt(to),
    });
    for (const g of logs.reverse()) {
      const a0 = g.args.amount0 ?? 0n;
      const a1 = g.args.amount1 ?? 0n;
      rows.push({
        block: Number(g.blockNumber),
        tx: g.transactionHash,
        buy: a0 < 0n,
        eth: a0 < 0n ? -a0 : a0,
        tokens: a1 < 0n ? -a1 : a1,
        sender: g.args.sender ?? "",
      });
    }
    if (rows.length >= 12) break;
    to = from - 1;
  }
  return rows.slice(0, 12);
}

/** The transaction of a weekly run: one getLogs on the block the receipt recorded. */
const WEEKLY_EVENT = parseAbiItem("event WeeklyRun(uint256 indexed week, uint256 causePaid, uint256 potFunded)");
export async function findRunTx(r: Receipt): Promise<string | undefined> {
  if (!D.vault) return undefined;
  const logs = await client.getLogs({
    address: D.vault,
    event: WEEKLY_EVENT,
    fromBlock: BigInt(r.blockNumber),
    toBlock: BigInt(r.blockNumber),
  });
  return logs[0]?.transactionHash;
}
