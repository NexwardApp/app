"use client";
import { useEffect, useRef, useState } from "react";
import { useWallet } from "./useWallet";
import { short } from "@/lib/format";
import { connect, disconnect } from "@/lib/wallet";

/** On a touch screen with no wallet in the browser: where the page does work. */
export function NoWalletHint() {
  const { mounted, wallets, address } = useWallet();
  if (!mounted || address || wallets.length > 0) return null;
  return (
    <p className="mono hidden text-[12px] text-[var(--ink-3)] pointer-coarse:block">
      On a phone, open this page in the browser built into your wallet app.
    </p>
  );
}

/** A picker only when the browser holds more than one wallet. */
export function WalletButton() {
  const { address, mounted, wallets, connecting } = useWallet();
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

  if (address) {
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
      <a className="btn" href="https://solana.com/solana-wallets" target="_blank" rel="noreferrer">
        Get a wallet
      </a>
    );

  if (wallets.length === 1)
    return (
      <button className="btn btn-ir" disabled={connecting} onClick={() => connect(wallets[0])}>
        {connecting ? "Connecting" : "Connect wallet"}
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
            <button key={c.name} role="menuitem" className="row w-full items-center justify-start gap-3 border-0 bg-transparent text-left" onClick={() => (connect(c), setOpen(false))}>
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
