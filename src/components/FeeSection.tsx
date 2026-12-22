"use client";
import { useMemo, useState } from "react";
import { useSnapshot } from "./Providers";
import { CAUSE_NAME, CAUSE_NAME_TITLE, FEE_SHARING_DOCS, explorerAddr } from "@/lib/config";
import { bps, priceLabel, short } from "@/lib/format";

function Flow({ fee, share }: { fee: string; share: string }) {
  // Two rows: the swap's path to the fee sharing on top, the vault and its two payouts underneath.
  const boxes = [
    { x: 0, y: 10, t: "Swap", s: "any wallet or router" },
    { x: 200, y: 10, t: "Trade program", s: `${fee} of the Solana` },
    { x: 400, y: 10, t: "Fee sharing", s: `${share} to one address` },
    { x: 400, y: 140, t: "Vault", s: "collect · split" },
    { x: 200, y: 140, t: `${CAUSE_NAME_TITLE} · 50%`, s: "paid every Monday" },
    { x: 0, y: 140, t: "Locker pot · 50%", s: "streamed for 7 days" },
  ];
  const lines = ["M160 38 H 200", "M360 38 H 400", "M480 66 V 140", "M400 168 H 360", "M480 196 V 222 H 80 V 196"];
  return (
    <svg viewBox="0 0 560 232" className="w-full" role="img" aria-label="Fee flow from a swap through the fee sharing config to the vault, then to the cause and the locker">
      {lines.map((d) => (
        <path key={d} d={d} fill="none" stroke="#ff3346" strokeWidth="1.4" className="flow-dash" />
      ))}
      {boxes.map((n) => (
        <g key={n.t}>
          <rect x={n.x} y={n.y} width="160" height="56" rx="2" fill="#0f141c" stroke="rgba(232,236,241,.2)" />
          <text x={n.x + 12} y={n.y + 24} fill="#e8ecf1" fontFamily="var(--font-mono)" fontSize="14">{n.t}</text>
          <text x={n.x + 12} y={n.y + 42} fill="#6b7685" fontFamily="var(--font-mono)" fontSize="11">{n.s}</text>
        </g>
      ))}
    </svg>
  );
}

function Calculator({ feeBps, shareBps }: { feeBps: number; shareBps: number }) {
  const [vol, setVol] = useState(500); // Solana per week
  const r = useMemo(() => {
    const fee = (vol * feeBps) / 10_000;
    const vault = (vol * shareBps) / 10_000;
    return { fee, kept: fee - vault, vault, half: vault / 2 };
  }, [vol, feeBps, shareBps]);
  const f = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return (
    <div className="panel self-start">
      <div className="panel-head">
        <span>Fee calculator</span>
        <span>trade fee {bps(feeBps)}</span>
      </div>
      <div className="grid gap-6 p-5">
        <label className="grid gap-2">
          <span className="mono flex justify-between text-[13px] text-[var(--ink-2)]">
            <span>Weekly volume, buys and sells</span>
            <span className="text-[var(--ink)]">{f(vol)} Solana</span>
          </span>
          <input type="range" min={1} max={10000} value={vol} onChange={(e) => setVol(+e.target.value)} className="accent-[#ff3346]" />
        </label>
      </div>
      <div className="border-t border-[var(--line)]">
        <div className="row">
          <span className="k">Trade fee</span>
          <span>{f(r.fee)} Solana</span>
        </div>
        <div className="row">
          <span className="k">Kept by the trade programs</span>
          <span>{f(r.kept)} Solana</span>
        </div>
        <div className="row">
          <span className="k">To the vault</span>
          <span>{f(r.vault)} Solana</span>
        </div>
        <div className="row">
          <span className="k">To {CAUSE_NAME}</span>
          <span className="text-[var(--ir-2)]">{f(r.half)} Solana</span>
        </div>
        <div className="row">
          <span className="k">To lockers over 7 days</span>
          <span>{f(r.half)} Solana</span>
        </div>
      </div>
      <p className="mono border-t border-[var(--line)] p-4 text-[12px] leading-6 text-[var(--ink-3)]">
        fee = volume × {bps(feeBps)} · vault = volume × {bps(shareBps)} · {CAUSE_NAME} = lockers = vault ÷ 2
      </p>
    </div>
  );
}

export function FeeSection() {
  const { data } = useSnapshot();
  const coin = data?.coin;
  const fee = data ? bps(data.tradeFeeBps) : "…";
  const share = data ? bps(data.vaultShareBps) : "…";
  const later = "after the launch";
  return (
    <>
      <section id="fee" className="section scroll-mt-16">
        <div className="wrap grid gap-12 lg:grid-cols-2">
          <div>
            <div className="idx mb-5">02 / 10 · The fee</div>
            <h2 className="display h-sec">{fee} of every swap. The vault splits its share in code.</h2>
            <p className="lead mt-6">
              The coin trades against Solana. The trade program takes its fee on the Solana side of every swap, and the
              creator share, {share} of volume, belongs to the coin&apos;s fee sharing config. Its one shareholder is the vault,
              a program-derived address with no private key. The vault splits all Solana it receives evenly
              between {CAUSE_NAME} and the lockers&apos; pot.
            </p>
            <div className="mt-10">
              <Flow fee={fee} share={share} />
            </div>
          </div>
          {data?.tradeFeeBps !== undefined && data.vaultShareBps !== undefined ? <Calculator feeBps={data.tradeFeeBps} shareBps={data.vaultShareBps} /> : <div className="panel p-5 mono text-[14px] text-[var(--ink-2)]">Reading the fee rates from the chain</div>}
        </div>
      </section>
      <section id="pool" className="section scroll-mt-16">
        <div className="wrap grid items-center gap-12 lg:grid-cols-[5fr_7fr]">
          <div>
            <div className="idx mb-5">03 / 10 · The market</div>
            <h2 className="display h-sec">One market. One address for the fees.</h2>
            <p className="lead mt-6">
              The coin opens on a constant-product bonding curve. Once the curve is sold out, the launch program moves its
              Solana and the remaining coins into one AMM pool. The same fee sharing config holds in both places, and its
              admin key is revoked.
            </p>
            <p className="mono mt-6 text-[13px] text-[var(--ink-2)]">
              <a className="underline" href={FEE_SHARING_DOCS} target="_blank" rel="noreferrer">
                How fee sharing works
              </a>
            </p>
          </div>
          <div className="panel">
            <div className="panel-head">
              <span>Market · read from the chain</span>
              <span>Token-2022</span>
            </div>
            <div className="row">
              <span className="k">Pair</span>
              <span>{coin ? `${coin.symbol} and Solana` : later}</span>
            </div>
            <div className="row">
              <span className="k">Creator fees paid to</span>
              {coin?.feeRecipient ? (
                <a href={explorerAddr(coin.feeRecipient)} target="_blank" rel="noreferrer" className={coin.feesLocked ? "text-[var(--ok)] hover:text-[var(--ink)]" : "hover:text-[var(--ir-2)]"}>
                  {coin.feesLocked ? "the vault · " : ""}
                  {short(coin.feeRecipient)}
                </a>
              ) : (
                <span>{coin ? "…" : later}</span>
              )}
            </div>
            <div className="row">
              <span className="k">Trade fee</span>
              <span>{fee}</span>
            </div>
            <div className="row">
              <span className="k">Share reaching the vault</span>
              <span>{share} of volume</span>
            </div>
            <div className="row">
              <span className="k">Trades on</span>
              <span>{coin ? (coin.graduated ? "AMM pool" : "bonding curve") : later}</span>
            </div>
            <div className="row">
              <span className="k">Fee sharing config</span>
              {coin ? (
                <a href={explorerAddr(coin.sharing)} target="_blank" rel="noreferrer" className="hover:text-[var(--ir-2)]">
                  {short(coin.sharing)}
                </a>
              ) : (
                <span>{coin ? "…" : later}</span>
              )}
            </div>
            <div className="row">
              <span className="k">Price</span>
              <span>{coin ? priceLabel(coin.price) : later}</span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
