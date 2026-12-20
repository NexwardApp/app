"use client";
import { useMemo, useState } from "react";
import { useSnapshot } from "./Providers";
import { vaultShareBps } from "@/lib/chain";
import { CAUSE_NAME, CAUSE_NAME_TITLE, D, PONS_DOCS, explorerAddr } from "@/lib/config";
import { bps, short } from "@/lib/format";

function Flow({ fee, share }: { fee: string; share: string }) {
  // Two rows: the swap's path to the escrow on top, the vault and its two payouts underneath.
  const boxes = [
    { x: 0, y: 10, t: "Swap", s: "any wallet or router" },
    { x: 200, y: 10, t: "Pool hook", s: `${fee} of the Ethereum` },
    { x: 400, y: 10, t: "Fee escrow", s: `${share} credited` },
    { x: 400, y: 140, t: "Vault", s: "collect() · split" },
    { x: 200, y: 140, t: `${CAUSE_NAME_TITLE} · 50%`, s: "paid every Monday" },
    { x: 0, y: 140, t: "Locker pot · 50%", s: "streamed for 7 days" },
  ];
  const lines = ["M160 38 H 200", "M360 38 H 400", "M480 66 V 140", "M400 168 H 360", "M480 196 V 222 H 80 V 196"];
  return (
    <svg viewBox="0 0 560 232" className="w-full" role="img" aria-label="Fee flow from a swap through the pool's hook to the vault, then to the cause and the locker">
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

function Calculator({ feeBps, taxBps, ponsBps }: { feeBps: number; taxBps: number; ponsBps: number }) {
  const [vol, setVol] = useState(20); // Ethereum per week
  const r = useMemo(() => {
    const fee = (vol * feeBps) / 10_000;
    const pons = (fee * ponsBps) / 10_000;
    const tax = (vol * taxBps) / 10_000;
    const vault = fee - pons + tax;
    return { fee: fee + tax, pons, vault, cause: vault - vault / 2, pot: vault / 2 };
  }, [vol, feeBps, taxBps, ponsBps]);
  const f = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return (
    <div className="panel self-start">
      <div className="panel-head">
        <span>Fee calculator</span>
        <span>trade fee {bps(feeBps + taxBps)}</span>
      </div>
      <div className="grid gap-6 p-5">
        <label className="grid gap-2">
          <span className="mono flex justify-between text-[13px] text-[var(--ink-2)]">
            <span>Weekly volume, buys and sells</span>
            <span className="text-[var(--ink)]">{f(vol)} Ethereum</span>
          </span>
          <input type="range" min={1} max={500} value={vol} onChange={(e) => setVol(+e.target.value)} className="accent-[#ff3346]" />
        </label>
      </div>
      <div className="border-t border-[var(--line)]">
        <div className="row">
          <span className="k">Trade fee</span>
          <span>{f(r.fee)} Ethereum</span>
        </div>
        <div className="row">
          <span className="k">Kept by the hook</span>
          <span>{f(r.pons)} Ethereum</span>
        </div>
        <div className="row">
          <span className="k">To the vault</span>
          <span>{f(r.vault)} Ethereum</span>
        </div>
        <div className="row">
          <span className="k">To {CAUSE_NAME}</span>
          <span className="text-[var(--ir-2)]">{f(r.cause)} Ethereum</span>
        </div>
        <div className="row">
          <span className="k">To lockers over 7 days</span>
          <span>{f(r.pot)} Ethereum</span>
        </div>
      </div>
      <p className="mono border-t border-[var(--line)] p-4 text-[12px] leading-6 text-[var(--ink-3)]">
        fee = volume × {bps(feeBps + taxBps)} · vault = volume × {bps(vaultShareBps({ hookFeeBps: feeBps, creatorTaxBps: taxBps, ponsShareBps: ponsBps }))} · {CAUSE_NAME} = lockers = vault ÷ 2
      </p>
    </div>
  );
}

export function FeeSection() {
  const { data } = useSnapshot();
  const coin = data?.coin;
  const fee = data ? bps(data.hookFeeBps + data.creatorTaxBps) : "…";
  const share = data ? bps(vaultShareBps(data)) : "…";
  const paysVault = !!coin && !!D.vault && coin.feeRecipient.toLowerCase() === D.vault.toLowerCase();
  const later = "after the launch";
  return (
    <>
      <section id="fee" className="section scroll-mt-16">
        <div className="wrap grid gap-12 lg:grid-cols-2">
          <div>
            <div className="idx mb-5">02 / 10 · The fee</div>
            <h2 className="display h-sec">{fee} of every swap. The vault splits its share in code.</h2>
            <p className="lead mt-6">
              The coin trades in a Uniswap v4 pool. The pool&apos;s hook takes its fee on the Ethereum side of
              every swap and credits the creator share, {share} of volume, to the vault contract in the hook&apos;s fee escrow. The
              vault splits every Ethereum it receives evenly between {CAUSE_NAME} and the lockers&apos; pot.
            </p>
            <div className="mt-10">
              <Flow fee={fee} share={share} />
            </div>
          </div>
          {data ? <Calculator feeBps={data.hookFeeBps} taxBps={data.creatorTaxBps} ponsBps={data.ponsShareBps} /> : <div className="panel p-5 mono text-[14px] text-[var(--ink-2)]">Reading the fee rates from the pool&apos;s hook</div>}
        </div>
      </section>
      <section id="pool" className="section scroll-mt-16">
        <div className="wrap grid items-center gap-12 lg:grid-cols-[5fr_7fr]">
          <div>
            <div className="idx mb-5">03 / 10 · The pool</div>
            <h2 className="display h-sec">One Uniswap v4 pool. One address for the fees.</h2>
            <p className="lead mt-6">
              The launch places the coin&apos;s whole supply in a single Uniswap v4 position and opens trading in the
              same transaction. The pool charges no LP fee. The creator fee recipient is a field of the pool&apos;s hook, and for
              this coin it holds the vault&apos;s address.
            </p>
            <p className="mono mt-6 text-[13px] text-[var(--ink-2)]">
              <a className="underline" href={PONS_DOCS} target="_blank" rel="noreferrer">
                How the launch is built
              </a>
            </p>
          </div>
          <div className="panel">
            <div className="panel-head">
              <span>Pool · read from its hook</span>
              <span>Uniswap v4</span>
            </div>
            <div className="row">
              <span className="k">Pair</span>
              <span>{coin ? `${coin.symbol} and Ethereum` : later}</span>
            </div>
            <div className="row">
              <span className="k">Creator fees paid to</span>
              {coin ? (
                <a href={explorerAddr(coin.feeRecipient)} target="_blank" rel="noreferrer" className={paysVault ? "text-[var(--ok)] hover:text-[var(--ink)]" : "hover:text-[var(--ir-2)]"}>
                  {paysVault ? "the vault · " : ""}
                  {short(coin.feeRecipient)}
                </a>
              ) : (
                <span>{later}</span>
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
              <span className="k">LP fee · tick spacing</span>
              <span>{coin ? `${coin.poolKey.fee} · ${coin.poolKey.tickSpacing}` : later}</span>
            </div>
            <div className="row">
              <span className="k">Hook</span>
              {coin ? (
                <a href={explorerAddr(coin.hook)} target="_blank" rel="noreferrer" className="hover:text-[var(--ir-2)]">
                  {short(coin.hook)}
                </a>
              ) : (
                <span>{later}</span>
              )}
            </div>
            <div className="row">
              <span className="k">Price</span>
              <span>{coin ? `${coin.price.toExponential(3)} Ethereum` : later}</span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
