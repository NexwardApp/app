/**
 * Wallet connect through Wallet Standard: every wallet the browser registers is offered under the name and icon it
 * registered itself with. No wallet is named in this code.
 */
import { SolanaSignAndSendTransaction, SolanaSignTransaction, type SolanaSignAndSendTransactionFeature, type SolanaSignTransactionFeature } from "@solana/wallet-standard-features";
import { getWallets } from "@wallet-standard/app";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import { VersionedTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import { WALLET_CHAIN } from "./config";

type Connect = { connect(input?: { silent?: boolean }): Promise<{ accounts: readonly WalletAccount[] }> };
type Disconnect = { disconnect(): Promise<void> };
type Events = { on(event: "change", cb: (p: { accounts?: readonly WalletAccount[] }) => void): () => void };

export type WalletState = { wallets: readonly Wallet[]; wallet: Wallet | null; address: string | null; connecting: boolean };
export const NO_WALLET: WalletState = { wallets: [], wallet: null, address: null, connecting: false };

const REMEMBERED = "nx-wallet";
let state = NO_WALLET;
let account: WalletAccount | null = null;
let stopWatching: (() => void) | undefined;
const listeners = new Set<() => void>();
function set(patch: Partial<WalletState>) {
  state = { ...state, ...patch };
  listeners.forEach((f) => f());
}

const feature = <T>(w: Wallet, name: string) => (w.features as Record<string, unknown>)[name] as T | undefined;
const canSign = (w: Wallet) => SolanaSignTransaction in w.features || SolanaSignAndSendTransaction in w.features;
const fits = (w: Wallet) => w.chains.some((c) => c.startsWith("solana:")) && "standard:connect" in w.features && canSign(w);

let started = false;
function start() {
  if (started) return;
  started = true;
  const api = getWallets();
  const list = () => {
    set({ wallets: api.get().filter(fits) });
    const last = localStorage.getItem(REMEMBERED);
    const again = last && !state.wallet && !state.connecting && state.wallets.find((w) => w.name === last);
    if (again) void connect(again, true);
  };
  api.on("register", list);
  api.on("unregister", list);
  list();
}

export function subscribe(f: () => void) {
  listeners.add(f);
  // Outside of React's render, since a remembered wallet may answer at once.
  queueMicrotask(start);
  return () => void listeners.delete(f);
}
export const current = () => state;

function adopt(accounts: readonly WalletAccount[]) {
  account = accounts[0] ?? null;
  set({ address: account?.address ?? null, ...(account ? {} : { wallet: null }) });
}

/** Connects to a wallet; silently means only if it already trusts this site. */
export async function connect(w: Wallet, silent = false) {
  set({ connecting: true });
  try {
    const { accounts } = await feature<Connect>(w, "standard:connect")!.connect(silent ? { silent } : undefined);
    if (accounts.length === 0) return;
    stopWatching?.();
    stopWatching = feature<Events>(w, "standard:events")?.on("change", (p) => p.accounts && adopt(p.accounts));
    localStorage.setItem(REMEMBERED, w.name);
    set({ wallet: w });
    adopt(accounts);
  } catch {
    // Declined in the wallet: the button is there to press again.
  } finally {
    set({ connecting: false });
  }
}

export async function disconnect() {
  const w = state.wallet;
  stopWatching?.();
  localStorage.removeItem(REMEMBERED);
  adopt([]);
  if (w) await feature<Disconnect>(w, "standard:disconnect")?.disconnect().catch(() => undefined);
}

/**
 * Has the connected wallet sign. A wallet that can sign without sending gives back the bytes, so the site sends them
 * to the cluster it reads from; a wallet that only sends for itself gives back the signature.
 */
export async function sign(tx: VersionedTransaction): Promise<{ signed: Uint8Array } | { signature: string }> {
  const w = state.wallet;
  if (!w || !account) throw new Error("No wallet is connected.");
  const input = { account, chain: WALLET_CHAIN, transaction: tx.serialize() } as const;
  const signer = feature<SolanaSignTransactionFeature[typeof SolanaSignTransaction]>(w, SolanaSignTransaction);
  if (signer) return { signed: (await signer.signTransaction(input))[0].signedTransaction };
  const sender = feature<SolanaSignAndSendTransactionFeature[typeof SolanaSignAndSendTransaction]>(w, SolanaSignAndSendTransaction)!;
  return { signature: bs58.encode((await sender.signAndSendTransaction(input))[0].signature) };
}
