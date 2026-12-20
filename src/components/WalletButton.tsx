"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAccount, useConnect, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { CHAIN_ID } from "@/lib/config";
import { short } from "@/lib/format";

const noop = () => () => {};

type LegacyWindow = { ethereum?: unknown };
// A wallet that only writes window.ethereum may do so after the page starts; one of them fires this event when it does.
const watchLegacy = (changed: () => void) => {
  window.addEventListener("ethereum#initialized", changed);
  const late = setTimeout(changed, 1500);
  return () => {
    window.removeEventListener("ethereum#initialized", changed);
    clearTimeout(late);
  };
};
const hasLegacy = () => !!(window as LegacyWindow).ethereum;

/**
 * The wallets this browser holds: the ones announced through EIP-6963, or else the one that only wrote
 * window.ethereum. The untargeted connector exists in every browser, so it counts only when that object is there.
 */
export function useWallets() {
  const connectors = useConnectors();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const legacy = useSyncExternalStore(watchLegacy, hasLegacy, () => false);
  const announced = connectors.filter((c) => c.type === "injected" && c.id !== "injected");
  const wallets = announced.length > 0 ? announced : legacy ? connectors.filter((c) => c.id === "injected") : [];
  return { mounted, wallets };
}

/** On a touch screen with no wallet in the browser: where the page does work. */
export function NoWalletHint() {
  const { mounted, wallets } = useWallets();
  const { isConnected } = useAccount();
  if (!mounted || isConnected || wallets.length > 0) return null;
  return (
    <p className="mono hidden text-[12px] text-[var(--ink-3)] pointer-coarse:block">
      On a phone, open this page in the browser built into your wallet app.
    </p>
  );
}

/** A picker only when the browser holds more than one wallet. */
export function WalletButton() {
  const { address, isConnected, chainId } = useAccount();
  const { mounted, wallets } = useWallets();
  const { connect, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (!mounted) return <button className="btn">Connect wallet</button>;

  if (isConnected && address) {
    if (chainId !== CHAIN_ID)
      return (
        <button className="btn btn-ir" onClick={() => switchChain({ chainId: CHAIN_ID })}>
          Switch to Robinhood Chain
        </button>
      );
    return (
      <div className="relative" ref={ref}>
        <button className="btn mono" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {short(address)}
        </button>
        {open && (
          <div className="panel absolute right-0 z-20 mt-1 w-48" role="menu">
            <button role="menuitem" className="row w-full border-0 bg-transparent text-left" onClick={() => (navigator.clipboard?.writeText(address), setOpen(false))}>
              Copy address
            </button>
            <button role="menuitem" className="row w-full border-0 bg-transparent text-left" onClick={() => (disconnect(), setOpen(false))}>
              Disconnect
            </button>
          </div>
        )}
      </div>
    );
  }

  if (wallets.length === 0)
    return (
      <a className="btn" href="https://ethereum.org/wallets/find-wallet/" target="_blank" rel="noreferrer">
        Get a wallet
      </a>
    );

  if (wallets.length === 1)
    return (
      <button className="btn btn-ir" disabled={isPending} onClick={() => connect({ connector: wallets[0], chainId: CHAIN_ID })}>
        {isPending ? "Connecting" : "Connect wallet"}
      </button>
    );

  return (
    <div className="relative" ref={ref}>
      <button className="btn btn-ir" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        Connect wallet
      </button>
      {open && (
        <div className="panel absolute right-0 z-20 mt-1 w-56" role="menu">
          {wallets.map((c) => (
            <button key={c.uid} role="menuitem" className="row w-full items-center justify-start gap-3 border-0 bg-transparent text-left" onClick={() => (connect({ connector: c, chainId: CHAIN_ID }), setOpen(false))}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {c.icon ? <img src={c.icon} alt="" width={18} height={18} /> : null}
              {c.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
