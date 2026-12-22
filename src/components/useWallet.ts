"use client";
import { useQuery } from "@tanstack/react-query";
import { PublicKey } from "@solana/web3.js";
import { useMemo, useSyncExternalStore } from "react";
import { useSnapshot } from "./Providers";
import { useDeviceNow } from "./useNow";
import { readHolding } from "@/lib/chain";
import { NO_WALLET, current, subscribe } from "@/lib/wallet";

const noop = () => () => {};

/** The wallets this browser holds and the connected one. Before the page has started there is none. */
export function useWallet() {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const state = useSyncExternalStore(subscribe, current, () => NO_WALLET);
  const owner = useMemo(() => (state.address ? new PublicKey(state.address) : null), [state.address]);
  return { ...state, mounted, owner };
}

/** The connected wallet's Solana, coins, lock and reward, on chain time. */
export function useHolding() {
  const { data: snap } = useSnapshot();
  const { owner } = useWallet();
  const device = useDeviceNow(30_000);
  const coin = snap?.coin ?? null;
  const { data } = useQuery({
    queryKey: ["holding", owner?.toBase58(), coin?.address],
    queryFn: () => readHolding(owner!, coin, snap?.time ?? device),
    enabled: !!owner && !!snap,
    refetchInterval: 10_000,
  });
  return owner ? data : undefined;
}
