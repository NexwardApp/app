"use client";
import { useEffect, useState } from "react";
import { useSnapshot } from "./Providers";
import { CaPill } from "./CaPill";
import { InstructionBoard } from "./viz/InstructionBoard";
import { WorldDots } from "./viz/WorldDots";
import { Mark } from "./Mark";
import { REGISTRY } from "@/lib/chain";
import { AMM_PROGRAM, CAUSE, CAUSE_NAME_TITLE, CLUSTER, CURVE_PROGRAM, FEE_PROGRAM, PROGRAM, X_URL, explorerAddr } from "@/lib/config";
import { bps, int, priceLabel, short, sol, tokens, utc } from "@/lib/format";

export function Contracts() {
  const { data } = useSnapshot();
  const coin = data?.coin;
  const later = "after the launch";
  // Every address the page reads from, the project's own first. Rows appear as the vault and the coin do.
  const registry: [string, string, string][] = [
    ...(coin ? ([[coin.name, coin.address, "the coin, a Token-2022 mint"]] as [string, string, string][]) : []),
    ...(data?.deployed
      ? ([
          ["Nexward program", PROGRAM, "holds the rules of the vault and the locker"],
          ["Vault", REGISTRY.vault, "receives the creator fees, splits them, weekly run"],
        ] as [string, string, string][])
      : []),
    ...(coin ? ([["Locker", REGISTRY.locker, "lock, seven-day unlock, Solana stream"]] as [string, string, string][]) : []),
    [CAUSE_NAME_TITLE, CAUSE, "receives half of the Solana the vault takes in"],
    ...(coin
      ? ([
          [coin.graduated ? "AMM pool" : "Bonding curve", coin.market, "where the coin trades"],
          ["Fee sharing config", coin.sharing, "names the vault as the only shareholder"],
        ] as [string, string, string][])
      : []),
    ["Launch program", CURVE_PROGRAM, "runs the bonding curve"],
    ["AMM program", AMM_PROGRAM, "runs the pool after the curve"],
    ["Fee program", FEE_PROGRAM, "fee schedule and creator fee sharing"],
  ];
  return (
    <section id="contracts" className="section scroll-mt-16">
      <div className="wrap">
        <div className="idx mb-5">10 / 10 · Programs</div>
        <h2 className="display h-sec max-w-[16ch]">Every number above is read from the chain.</h2>
        <p className="lead mt-6">
          The vault has no admin instruction, no pause and no setter. The launcher names the coin once{data?.final ? ", and nothing else is privileged" : ""}. Lamports leave the vault for two places only: {CAUSE_NAME_TITLE} and the locker.
        </p>
        <div className="mt-10 grid gap-6 lg:grid-cols-[7fr_5fr]">
          <div className="grid content-start gap-6">
          <InstructionBoard />
          <div className="panel overflow-x-auto">
            <div className="panel-head">
              <span>Registry · Solana</span>
              <span>{CLUSTER === "mainnet" ? "mainnet" : "development network"}</span>
            </div>
            {registry.map(([n, a, r]) => (
              <a key={n} href={explorerAddr(a)} target="_blank" rel="noreferrer" className="row items-center no-underline hover:bg-[var(--ground-2)]">
                <span className="w-[170px] shrink-0">{n}</span>
                <span className="hidden flex-1 text-[var(--ink-3)] md:inline">{r}</span>
                <span className="text-[var(--ink-2)]">{short(a, 5)} ↗</span>
              </a>
            ))}
          </div>
          </div>
          <div className="grid content-start gap-6">
            <div className="panel">
              <div className="panel-head">
                <span>Parameters</span>
                <span>read from the chain</span>
              </div>
              <div className="row">
                <span className="k">Trade fee</span>
                <span>{data ? bps(data.tradeFeeBps) : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Share reaching the vault</span>
                <span>{data?.vaultShareBps !== undefined ? `${bps(data.vaultShareBps)} of volume` : "…"}</span>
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
              {data?.final ? (
                <div className="row">
                  <span className="k">Upgrade authority</span>
                  <span className="text-[var(--ok)]">none · code is final</span>
                </div>
              ) : null}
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
                <span>{data ? (coin ? priceLabel(coin.price) : later) : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Fully diluted</span>
                <span>{data ? (coin ? (coin.price === undefined ? "…" : `${((coin.price * Number(coin.supply)) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 3 })} Solana`) : later) : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Taken in by the vault</span>
                <span>{data ? `${sol(data.receivedTotal, 6)} Solana` : "…"}</span>
              </div>
              <div className="row">
                <span className="k">Added to the pot directly</span>
                <span>{data ? `${sol(data.topUpTotal, 6)} Solana` : "…"}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-10 overflow-hidden border-y border-[var(--line)] py-4">
          <div className="mono flex w-max gap-14 text-[14px] text-[var(--ink-3)]" style={{ animation: "ticker 56s linear infinite" }}>
            {[0, 1].map((k) => (
              <div key={k} className="flex gap-14" aria-hidden={k === 1}>
                {["Solana", "Token-2022", "OpenStreetMap", "OpenFreeMap", "MapLibre", "Nominatim", "Anchor", "Wallet Standard"].map((t) => (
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
    <section className="section flex min-h-[640px] items-end overflow-hidden lg:min-h-[760px]">
      <WorldDots />
      <div className="absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-t from-[var(--ground)] via-[rgba(10,13,18,.72)] to-transparent" aria-hidden />
      <div className="wrap relative grid w-full items-end gap-10 lg:grid-cols-[7fr_5fr]">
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
    ...(data?.deployed ? ([["Program", PROGRAM], ["Vault", REGISTRY.vault]] as [string, string][]) : []),
    ...(coin ? ([["Locker", REGISTRY.locker]] as [string, string][]) : []),
    ["Launch program", CURVE_PROGRAM],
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
          <span className="text-[var(--ink-3)]">On chain</span>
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
