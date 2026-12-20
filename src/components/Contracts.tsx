"use client";
import { useEffect, useState } from "react";
import { useSnapshot } from "./Providers";
import { CaPill } from "./CaPill";
import { Mark } from "./Mark";
import { vaultShareBps } from "@/lib/chain";
import { CAUSE_NAME_TITLE, D, X_URL, explorerAddr } from "@/lib/config";
import { bps, eth, int, short, tokens, utc } from "@/lib/format";

export function Contracts() {
  const { data } = useSnapshot();
  const coin = data?.coin;
  const later = "after the launch";
  // Every address the page reads from, the coin's own contracts first. Rows appear as the vault and the coin do.
  const registry: [string, string, string][] = [
    ...(coin ? ([[coin.name, coin.address, "the coin, an ERC-20 launched on Pons"]] as [string, string, string][]) : []),
    ...(D.vault ? ([["NexwardVault", D.vault, "receives the creator fees, splits them, weekly run"]] as [string, string, string][]) : []),
    ...(coin ? ([["NexwardLocker", coin.locker, "lock, seven-day unlock, Ethereum stream"]] as [string, string, string][]) : []),
    [CAUSE_NAME_TITLE, D.cause, "receives half of the Ethereum the vault takes in"],
    ...(coin
      ? ([
          ["Pons hook", coin.hook, "Uniswap v4 hook of the coin's pool, takes the trade fee"],
          ["Pons fee escrow", coin.escrow, "holds the creator fees until the vault claims them"],
        ] as [string, string, string][])
      : []),
    ["Pons launch factory", D.ponsFactory, "launches each coin into its own Uniswap v4 pool"],
    ["PoolManager", D.poolManager, "Uniswap v4 singleton"],
    ["UniversalRouter", D.universalRouter, "Uniswap router used by wallets and the swap panel"],
  ];
  return (
    <section id="contracts" className="section scroll-mt-16">
      <div className="wrap">
        <div className="idx mb-5">10 / 10 · Contracts</div>
        <h2 className="display h-sec max-w-[16ch]">Every number above is read from the chain.</h2>
        <p className="lead mt-6">
          No owner, no pause, no setter. The launcher names the coin once, and nothing else in the vault is privileged. The
          vault has no function that moves the creator fees or switches on a buyback.
        </p>
        <div className="mt-10 grid gap-6 lg:grid-cols-[7fr_5fr]">
          <div className="panel overflow-x-auto">
            <div className="panel-head">
              <span>Registry · Robinhood Chain</span>
              <span>chain id {D.chainId}</span>
            </div>
            {registry.map(([n, a, r]) => (
              <a key={n} href={explorerAddr(a)} target="_blank" rel="noreferrer" className="row items-center no-underline hover:bg-[var(--ground-2)]">
                <span className="w-[170px] shrink-0">{n}</span>
                <span className="hidden flex-1 text-[var(--ink-3)] md:inline">{r}</span>
                <span className="text-[var(--ink-2)]">{short(a, 5)} ↗</span>
              </a>
            ))}
          </div>
          <div className="grid gap-6">
            <div className="panel">
              <div className="panel-head">
                <span>Parameters</span>
                <span>read from Pons and the vault</span>
              </div>
              <div className="row">
                <span className="k">Trade fee</span>
                <span>{data ? bps(data.hookFeeBps + data.creatorTaxBps) : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Share reaching the vault</span>
                <span>{data ? `${bps(vaultShareBps(data))} of volume` : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Vault split</span>
                <span>50% {CAUSE_NAME_TITLE} · 50% lockers</span>
              </div>
              <div className="row">
                <span className="k">Weekly run</span>
                <span>Mondays 14:00 UTC · anyone</span>
              </div>
              <div className="row">
                <span className="k">Unlock wait · stream</span>
                <span>7 days · 7 days</span>
              </div>
            </div>
            <div className="panel">
              <div className="panel-head">
                <span>Live snapshot</span>
                <span>{data ? utc(data.time) : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Supply</span>
                <span>{data ? (coin ? `${tokens(coin.supply)} ${coin.symbol}` : later) : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Price</span>
                <span>{data ? (coin ? `${coin.price.toExponential(3)} Ethereum` : later) : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Fully diluted</span>
                <span>{data ? (coin ? `${((coin.price * Number(coin.supply)) / 1e18).toLocaleString("en-US", { maximumFractionDigits: 3 })} Ethereum` : later) : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Claimed from the Pons escrow</span>
                <span>{data ? `${eth(data.claimedTotal, 6)} Ethereum` : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Added to the pot directly</span>
                <span>{data ? `${eth(data.topUpTotal, 6)} Ethereum` : "…"}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-10 overflow-hidden border-y border-[var(--line)] py-4">
          <div className="mono flex w-max gap-14 text-[14px] text-[var(--ink-3)]" style={{ animation: "ticker 56s linear infinite" }}>
            {[0, 1].map((k) => (
              <div key={k} className="flex gap-14" aria-hidden={k === 1}>
                {["Robinhood Chain", "Uniswap v4", "Pons", "OpenStreetMap", "OpenFreeMap", "MapLibre", "Nominatim", "Permit2", "EIP-6963"].map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Clock() {
  const [t, setT] = useState("");
  useEffect(() => {
    const f = () => setT(new Date().toISOString().slice(11, 19));
    f();
    const i = setInterval(f, 1000);
    return () => clearInterval(i);
  }, []);
  return <span className="mono">UTC {t}</span>;
}

export function Closing({ onBuy }: { onBuy: () => void }) {
  const { data } = useSnapshot();
  return (
    <section className="section">
      <div className="wrap grid items-end gap-10 lg:grid-cols-[7fr_5fr]">
        <h2 className="display h-sec">Find the cameras on your street, then print the count.</h2>
        <div className="flex flex-wrap items-center gap-3 lg:justify-end">
          <a className="btn btn-ir" href="#top" onClick={() => setTimeout(() => document.querySelector<HTMLInputElement>("header input")?.focus(), 400)}>
            Scan your street
          </a>
          <button className="btn" onClick={onBuy}>
            {data?.coin ? `Buy ${data.coin.symbol}` : "Buy"}
          </button>
          <CaPill />
        </div>
      </div>
    </section>
  );
}

export function Footer({ total, generated }: { total: number; generated: string }) {
  const { data } = useSnapshot();
  const coin = data?.coin;
  const contracts: [string, string][] = [
    ...(coin ? ([["Coin", coin.address]] as [string, string][]) : []),
    ...(D.vault ? ([["Vault", D.vault]] as [string, string][]) : []),
    ...(coin ? ([["Locker", coin.locker]] as [string, string][]) : []),
    ["Pons factory", D.ponsFactory],
  ];
  return (
    <footer className="border-t border-[var(--line)] py-14">
      <div className="wrap grid gap-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <Mark size={26} />
            <span className="display text-[28px]">Nexward</span>
          </div>
          <p className="mt-4 max-w-[28rem] text-[14px] text-[var(--ink-2)]">
            {int(total)} plate readers from OpenStreetMap, extract of {generated}. Camera data © OpenStreetMap contributors,
            available under the Open Database License. Map tiles by OpenFreeMap. Place search by Nominatim.
          </p>
        </div>
        <div className="mono grid content-start gap-2 text-[13px]">
          <span className="text-[var(--ink-3)]">On this page</span>
          {[
            ["Map", "#map"],
            ["Fee", "#fee"],
            ["Receipts", "#receipts"],
            ["Lock", "#lock"],
            ["Records", "#records"],
            ["Print", "#print"],
          ].map(([t, h]) => (
            <a key={h} href={h} className="text-[var(--ink-2)] no-underline hover:text-[var(--ink)]">
              {t}
            </a>
          ))}
        </div>
        <div className="mono grid content-start gap-2 text-[13px]">
          <span className="text-[var(--ink-3)]">Contracts</span>
          {contracts.map(([t, a]) => (
            <a key={t} href={explorerAddr(a)} target="_blank" rel="noreferrer" className="text-[var(--ink-2)] no-underline hover:text-[var(--ink)]">
              {t}
            </a>
          ))}
        </div>
        <div className="mono grid content-start gap-2 text-[13px]">
          <span className="text-[var(--ink-3)]">Data</span>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-[var(--ink-2)] no-underline hover:text-[var(--ink)]">
            OpenStreetMap
          </a>
          <a href="/data/index.json" className="text-[var(--ink-2)] no-underline hover:text-[var(--ink)]">
            Dataset index
          </a>
          {X_URL ? (
            <a href={X_URL} target="_blank" rel="noreferrer" className="text-[var(--ink-2)] no-underline hover:text-[var(--ink)]">
              X
            </a>
          ) : null}
          <span className="mt-3 text-[var(--ink-3)]">
            <Clock />
          </span>
        </div>
      </div>
    </footer>
  );
}
