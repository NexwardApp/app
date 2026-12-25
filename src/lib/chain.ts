import { getTokenMetadata } from "@solana/spl-token";
import { Connection, PublicKey, SYSVAR_CLOCK_PUBKEY, SYSVAR_RENT_PUBKEY, type AccountInfo } from "@solana/web3.js";
import { RPC_URLS } from "./config";
import {
  LOCKER,
  PROGRAM_DATA,
  VAULT,
  LAUNCH_GLOBAL,
  curveFeeVault,
  curveOf,
  feeConfigOf,
  poolFeeVault,
  poolOf,
  positionOf,
  receiptAt,
  sharingOf,
  walletCoins,
  type CoinKeys,
} from "./program";

/**
 * Sends each request to the first RPC that takes it: a host that refuses or does not answer hands it to the next. When
 * all of them are busy, the round is repeated twice after a pause.
 */
const PAUSES = [1_500, 4_000];
const inOrder = (async (_url: RequestInfo | URL, init?: RequestInit) => {
  for (let round = 0; ; round++) {
    let busy: Response | undefined;
    let last: unknown;
    for (const url of RPC_URLS) {
      try {
        const res = await fetch(url, { ...init, signal: AbortSignal.timeout(12_000) });
        if (res.ok) return res;
        busy = res;
      } catch (e) {
        last = e;
      }
    }
    if (busy?.status !== 429 || round === PAUSES.length) {
      if (busy) return busy;
      throw last;
    }
    await new Promise((r) => setTimeout(r, PAUSES[round]));
  }
}) as typeof fetch;

export const connection = new Connection(RPC_URLS[0], { commitment: "confirmed", fetch: inOrder, disableRetryOnRateLimit: true });

type Account = AccountInfo<Uint8Array> | null;
/** Free public RPCs answer at most ten accounts in one request. */
async function accounts(keys: PublicKey[]): Promise<Account[]> {
  const parts = Array.from({ length: Math.ceil(keys.length / 10) }, (_, i) => keys.slice(i * 10, i * 10 + 10));
  return (await Promise.all(parts.map((p) => connection.getMultipleAccountsInfo(p)))).flat();
}

/** Reads an account's fields in order. */
class Fields {
  private view: DataView;
  constructor(
    private data: Uint8Array,
    private at = 8,
  ) {
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  }
  skip(n: number) {
    this.at += n;
    return this;
  }
  u8 = () => this.view.getUint8(this.at++);
  bool = () => this.u8() !== 0;
  u16 = () => this.view.getUint16((this.at += 2) - 2, true);
  u32 = () => this.view.getUint32((this.at += 4) - 4, true);
  u64 = () => this.view.getBigUint64((this.at += 8) - 8, true);
  num = () => Number(this.u64());
  u128 = () => this.u64() + (this.u64() << 64n);
  key = () => new PublicKey(this.data.slice(this.at, (this.at += 32)));
}

/** What an account holds above its rent. The network sets the rent, so its rate per byte is read with every snapshot. */
function above(a: Account, perByte: number) {
  const free = a ? a.lamports - (128 + a.data.length) * perByte : 0;
  return BigInt(Math.max(0, free));
}
function readRentPerByte(a: Account): number {
  if (!a) throw new Error("The chain's rent could not be read.");
  const view = new DataView(a.data.buffer, a.data.byteOffset, a.data.byteLength);
  return Number(view.getBigUint64(0, true)) * view.getFloat64(8, true);
}

export type Receipt = { index: number; week: number; timestamp: number; slot: number; causePaid: bigint; potFunded: bigint };

/** The coin the vault is bound to, with where it trades and where its fees go. */
export type Coin = CoinKeys & {
  address: string;
  name: string;
  symbol: string;
  supply: bigint;
  curve: string;
  sharing: string;
  /** The account the coin trades against right now: its curve, or its pool once the curve is sold out. */
  market: string;
  /** False between the curve selling out and the pool opening, and while the market could not be read. */
  trading: boolean;
  /** True between the curve selling out and the pool opening. */
  soldOut: boolean;
  graduated: boolean;
  /** Who the launch pays the creator fees to right now; empty while the market could not be read. */
  feeRecipient: string;
  /** True while the vault is the only recipient and nobody can edit that. */
  feesLocked: boolean;
  /** Solana per whole coin; undefined while the market could not be read. */
  price: number | undefined;
  /** What the market prices with: coins and Solana in base units, the curve's virtual part included. */
  reserves: { tokens: bigint; quote: bigint } | undefined;
};

/** The bonding curve's opening reserves and the coins it sells before the pool opens, in base units. */
export type Opening = { tokens: bigint; quote: bigint; forSale: bigint };

export type Snapshot = {
  slot: number;
  time: number;
  /** False until the program's vault account exists. */
  deployed: boolean;
  /** True once nobody can change the program any more; null until it has been read. */
  final: boolean | null;
  coin: Coin | null;
  /** What every launch's bonding curve opens with; undefined while unread. */
  opening: Opening | undefined;
  /** What a swap pays and the part of it that goes to the vault, in basis points; undefined while unread. */
  tradeFeeBps: number | undefined;
  vaultShareBps: number | undefined;
  epoch0: number;
  nextWeek: number;
  receiptCount: number;
  causePaidTotal: bigint;
  potFundedTotal: bigint;
  topUpTotal: bigint;
  receivedTotal: bigint;
  /** Everything in the vault that has not gone out in a weekly run yet. */
  vaultBalance: bigint;
  /** Creator fees of the coin that the launch still holds for the vault. */
  pending: bigint;
  totalLocked: bigint;
  /** Lamports the current stream pays over a full week. */
  weekStream: bigint;
  periodFinish: number;
  rewardsPaid: bigint;
  receipts: Receipt[];
};

export const waiting = (s: Snapshot) => s.vaultBalance + s.pending;

const SCALE = 10n ** 18n;
const WEEK_N = 604_800n;

function readVault(a: NonNullable<Account>, perByte: number) {
  const f = new Fields(a.data).skip(32);
  const mint = f.key();
  f.u64();
  return {
    mint: mint.equals(PublicKey.default) ? null : mint,
    epoch0: f.num(),
    nextWeek: f.num(),
    receiptCount: f.num(),
    causePaidTotal: f.skip(16).u64(),
    potFundedTotal: f.u64(),
    topUpTotal: f.u64(),
    receivedTotal: f.u64(),
    vaultBalance: above(a, perByte),
  };
}

export type LockerState = { totalLocked: bigint; rateScaled: bigint; periodFinish: number; lastUpdate: number; rewardPerToken: bigint; rewardsPaid: bigint };
function readLocker(a: Account): LockerState | null {
  if (!a) return null;
  const f = new Fields(a.data);
  return {
    totalLocked: f.u64(),
    rateScaled: f.u128(),
    periodFinish: f.num(),
    lastUpdate: f.num(),
    rewardPerToken: f.u128(),
    rewardsPaid: f.skip(16).u64(),
  };
}

/** The fee schedule: total and creator basis points by market value in lamports. */
type Tier = { from: bigint; total: number; creator: number };
function readTiers(a: Account): Tier[] {
  if (!a) return [];
  const f = new Fields(a.data).skip(1 + 32 + 24);
  return Array.from({ length: f.u32() }, () => {
    const from = f.u128();
    const [lp, protocol, creator] = [f.num(), f.num(), f.num()];
    return { from, total: lp + protocol + creator, creator };
  });
}
function readTiersOrNone(a: Account): Tier[] {
  try {
    return readTiers(a);
  } catch {
    return [];
  }
}
const tierAt = (tiers: Tier[], value: bigint): Tier | undefined => tiers.filter((t) => t.from <= value).pop() ?? tiers[0];

const labels = new Map<string, Promise<{ name: string; symbol: string }>>();
/** The coin's name and symbol from its Token-2022 metadata; they cannot change, so they are read once. */
function labelOf(mint: PublicKey, tokenProgram: PublicKey) {
  const k = mint.toBase58();
  if (!labels.has(k)) {
    const read = getTokenMetadata(connection, mint, "confirmed", tokenProgram).then((m) => ({ name: m?.name || "Coin", symbol: m?.symbol || "coins" }));
    read.catch(() => labels.delete(k));
    labels.set(k, read);
  }
  return labels.get(k)!;
}

/** The coin without its market: enough to unlock, withdraw and claim, which need nothing from the launch. */
async function readBareCoin(mint: PublicKey) {
  const [mintA] = await accounts([mint]);
  if (!mintA) throw new Error("The coin could not be read.");
  const tokenProgram = mintA.owner;
  const label = await labelOf(mint, tokenProgram).catch(() => ({ name: "Coin", symbol: "coins" }));
  const curve = curveOf(mint).toBase58();
  const coin: Coin = {
    mint,
    tokenProgram,
    address: mint.toBase58(),
    ...label,
    supply: new Fields(mintA.data, 36).u64(),
    curve,
    sharing: sharingOf(mint).toBase58(),
    market: curve,
    trading: false,
    soldOut: false,
    graduated: false,
    feeRecipient: "",
    feesLocked: false,
    price: undefined,
    reserves: undefined,
  };
  return { coin, tier: undefined, pending: 0n };
}

async function readCoin(mint: PublicKey, curveTiers: Tier[], poolTiers: Tier[], perByte: number) {
  const [curveKey, sharingKey, poolKey] = [curveOf(mint), sharingOf(mint), poolOf(mint)];
  const [curveA, sharingA, mintA, poolA, curveFees, poolFees] = await accounts([
    curveKey,
    sharingKey,
    mint,
    poolKey,
    curveFeeVault(sharingKey),
    poolFeeVault(sharingKey),
  ]);
  if (!curveA || !mintA) throw new Error("The coin's accounts could not be read.");
  const tokenProgram = mintA.owner;
  const supply = new Fields(mintA.data, 36).u64();
  const c = new Fields(curveA.data);
  let tokens = c.u64();
  let quote = c.u64();
  c.skip(24);
  const complete = c.bool();
  const creator = c.key();
  let unswept = c.skip(2 + 32 + 8 + 1 + 1).u64();

  let recipient = creator;
  let feesLocked = false;
  if (sharingA && creator.equals(sharingKey)) {
    const s = new Fields(sharingA.data).skip(2);
    const active = s.u8() === 1;
    const revoked = s.skip(64).bool();
    const count = s.u32();
    if (count > 0) recipient = s.key();
    feesLocked = active && revoked && count === 1 && recipient.equals(VAULT);
  }

  if (poolA) {
    const p = new Fields(poolA.data).skip(1 + 2 + 32 * 4);
    const [base, wsol] = [p.key(), p.key()];
    const virtual = BigInt.asIntN(128, p.skip(8 + 32 + 2).u128());
    unswept += p.skip(8 + 1 + 1 + 8).u64();
    const [b, q] = await accounts([base, wsol]);
    tokens = b ? new Fields(b.data, 64).u64() : 0n;
    quote = (q ? new Fields(q.data, 64).u64() : 0n) + virtual;
  }
  const label = await labelOf(mint, tokenProgram);
  const tier = tierAt(poolA ? poolTiers : curveTiers, tokens > 0n ? (quote * supply) / tokens : 0n);
  const held = above(curveFees, perByte) + (poolFees ? new Fields(poolFees.data, 64).u64() : 0n);
  const coin: Coin = {
    mint,
    tokenProgram,
    address: mint.toBase58(),
    ...label,
    supply,
    curve: curveKey.toBase58(),
    sharing: sharingKey.toBase58(),
    market: (poolA ? poolKey : curveKey).toBase58(),
    trading: !complete || !!poolA,
    soldOut: complete && !poolA,
    graduated: !!poolA,
    feeRecipient: recipient.toBase58(),
    feesLocked,
    price: tokens > 0n ? Number(quote) / 1e9 / (Number(tokens) / 1e6) : 0,
    reserves: tokens > 0n ? { tokens, quote } : undefined,
  };
  return { coin, tier, pending: feesLocked ? held + unswept : 0n };
}

function readOpening(a: Account): Opening | undefined {
  // initialized flag, authority and fee recipient come first.
  if (!a || a.data.length < 97) return undefined;
  const f = new Fields(a.data).skip(1 + 32 + 32);
  return { tokens: f.u64(), quote: f.u64(), forSale: f.u64() };
}

let final: boolean | null = null;
/** Whether the program still has an upgrade authority. Once it has none that never changes, so the answer is kept. */
async function readFinal() {
  if (final) return final;
  const a = await connection.getAccountInfo(PROGRAM_DATA, { commitment: "confirmed", dataSlice: { offset: 12, length: 1 } }).catch(() => null);
  final = a ? a.data[0] === 0 : null;
  return final;
}

export async function readSnapshot(): Promise<Snapshot> {
  const [[vaultA, lockerA, curveFeeA, poolFeeA, clockA, rentA, launchA], isFinal] = await Promise.all([
    accounts([VAULT, LOCKER, feeConfigOf("curve"), feeConfigOf("amm"), SYSVAR_CLOCK_PUBKEY, SYSVAR_RENT_PUBKEY, LAUNCH_GLOBAL]),
    readFinal(),
  ]);
  if (!clockA) throw new Error("The chain's clock could not be read.");
  const clock = new Fields(clockA.data, 0);
  const slot = clock.num();
  const time = clock.skip(24).num();
  const [curveTiers, poolTiers] = [readTiersOrNone(curveFeeA), readTiersOrNone(poolFeeA)];

  const perByte = readRentPerByte(rentA);
  const v = vaultA ? readVault(vaultA, perByte) : null;
  const l = readLocker(lockerA);
  const bound = v?.mint ? await readCoin(v.mint, curveTiers, poolTiers, perByte).catch(() => readBareCoin(v.mint!)) : null;
  const tier = bound ? bound.tier : curveTiers[0];
  const n = v?.receiptCount ?? 0;
  const wanted = Array.from({ length: Math.min(n, 52) }, (_, k) => n - 1 - k);
  const receipts = (await accounts(wanted.map(receiptAt))).flatMap((a) => {
    if (!a) return [];
    const f = new Fields(a.data);
    return [{ index: f.num(), week: f.num(), timestamp: f.num(), slot: f.num(), causePaid: f.u64(), potFunded: f.u64() }];
  });
  return {
    slot,
    time,
    deployed: !!v,
    final: isFinal,
    coin: bound?.coin ?? null,
    opening: readOpening(launchA),
    tradeFeeBps: tier?.total,
    vaultShareBps: tier?.creator,
    epoch0: v?.epoch0 ?? 0,
    nextWeek: v?.nextWeek ?? 0,
    receiptCount: n,
    causePaidTotal: v?.causePaidTotal ?? 0n,
    potFundedTotal: v?.potFundedTotal ?? 0n,
    topUpTotal: v?.topUpTotal ?? 0n,
    receivedTotal: v?.receivedTotal ?? 0n,
    vaultBalance: v?.vaultBalance ?? 0n,
    pending: bound?.pending ?? 0n,
    totalLocked: l?.totalLocked ?? 0n,
    weekStream: l && time < l.periodFinish ? (l.rateScaled * WEEK_N) / SCALE : 0n,
    periodFinish: l?.periodFinish ?? 0,
    rewardsPaid: l?.rewardsPaid ?? 0n,
    receipts,
  };
}

export type Holding = { sol: bigint; coins: bigint; locked: bigint; unlocking: bigint; unlockAt: number; earned: bigint };

/** What one wallet holds, has locked and has earned. */
export async function readHolding(owner: PublicKey, coin: CoinKeys | null, now: number): Promise<Holding> {
  const [wallet, coinsA, positionA, lockerA] = await accounts([owner, ...(coin ? [walletCoins(coin, owner), positionOf(owner), LOCKER] : [])]);
  const none = { sol: BigInt(wallet?.lamports ?? 0), coins: coinsA ? new Fields(coinsA.data, 64).u64() : 0n, locked: 0n, unlocking: 0n, unlockAt: 0, earned: 0n };
  const l = readLocker(lockerA ?? null);
  if (!positionA || !l) return none;
  const f = new Fields(positionA.data).skip(32);
  const [locked, unlocking, unlockAt, rewards, paid] = [f.u64(), f.u64(), f.num(), f.u64(), f.u128()];
  const to = Math.min(now, l.periodFinish);
  const more = to > l.lastUpdate && l.totalLocked > 0n ? (l.rateScaled * BigInt(to - l.lastUpdate)) / l.totalLocked : 0n;
  return { ...none, locked, unlocking, unlockAt, earned: rewards + (locked * (l.rewardPerToken + more - paid)) / SCALE };
}

export type SwapRow = { tx: string; buy: boolean; sol: bigint; tokens: bigint };
/** What each transaction swapped, null for one that is not a swap. Kept for the visit, so a reload asks for nothing twice. */
const seen = new Map<string, SwapRow | null>();
const SEEN_KEY = "nexward.swaps";
/** Transactions read in one pass; a longer list fills in over the next passes. */
const READS = 5;

function recallSwaps() {
  if (seen.size) return;
  try {
    const kept = JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? "[]") as [string, [boolean, string, string] | null][];
    for (const [tx, r] of kept) seen.set(tx, r && { tx, buy: r[0], sol: BigInt(r[1]), tokens: BigInt(r[2]) });
  } catch {}
}

function keepSwaps(list: string[]) {
  try {
    const rows = list.flatMap((tx) => {
      const r = seen.get(tx);
      return r === undefined ? [] : [[tx, r && [r.buy, String(r.sol), String(r.tokens)]]];
    });
    sessionStorage.setItem(SEEN_KEY, JSON.stringify(rows));
  } catch {}
}

/** One swap read from what it moved: the market's Solana one way, its coins the other. Undefined while the RPC has no copy yet. */
async function readSwap(signature: string, market: string, mint: string, pooled: boolean): Promise<SwapRow | null | undefined> {
  const t = await connection.getParsedTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 1 });
  if (!t) return undefined;
  if (!t.meta || t.meta.err) return null;
  const held = (list: typeof t.meta.preTokenBalances, m: string) =>
    BigInt(list?.find((b) => b.owner === market && b.mint === m)?.uiTokenAmount.amount ?? "0");
  const moved = (m: string) => held(t.meta!.postTokenBalances, m) - held(t.meta!.preTokenBalances, m);
  const at = t.transaction.message.accountKeys.findIndex((k) => k.pubkey.toBase58() === market);
  const sol = pooled ? moved("So11111111111111111111111111111111111111112") : BigInt(t.meta.postBalances[at] - t.meta.preBalances[at]);
  const tokens = moved(mint);
  if (sol === 0n || tokens === 0n || sol > 0n === tokens > 0n) return null;
  return { tx: signature, buy: sol > 0n, sol: sol > 0n ? sol : -sol, tokens: tokens > 0n ? tokens : -tokens };
}

/** Recent swaps of the coin, newest first. A transaction is read once and kept, and a refused read waits for the next pass. */
export async function readRecentSwaps(coin: Pick<Coin, "address" | "market" | "graduated">): Promise<SwapRow[]> {
  const list = await connection.getSignaturesForAddress(new PublicKey(coin.market), { limit: 15 }, "confirmed");
  recallSwaps();
  for (const s of list.filter((x) => !x.err && !seen.has(x.signature)).slice(0, READS)) {
    const row = await readSwap(s.signature, coin.market, coin.address, coin.graduated).catch(() => undefined);
    if (row === undefined) break;
    seen.set(s.signature, row);
  }
  keepSwaps(list.map((s) => s.signature));
  return list.flatMap((s) => seen.get(s.signature) ?? []).slice(0, 12);
}

/** The transaction of a weekly run: the one that made its receipt account. */
export async function findRunTx(r: Receipt): Promise<string | undefined> {
  const list = await connection.getSignaturesForAddress(receiptAt(r.index), { limit: 1000 }, "confirmed");
  return list.filter((s) => !s.err).pop()?.signature;
}

export const REGISTRY = { vault: VAULT.toBase58(), locker: LOCKER.toBase58() };
