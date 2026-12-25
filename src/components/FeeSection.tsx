"use client";
import { useMemo, useState } from "react";
import { useSnapshot } from "./Providers";
import { Interchange } from "./viz/Interchange";
import { PriceCurve } from "./viz/PriceCurve";
import { CAUSE_NAME, FEE_SHARING_DOCS, explorerAddr } from "@/lib/config";
import { bps, priceLabel, short } from "@/lib/format";

/** Weekly volume on a slider that gives small and large weeks the same travel. */
const VOLUMES = [1, 10_000] as const;
const toVolume = (x: number) => Number((VOLUMES[0] * Math.pow(VOLUMES[1] / VOLUMES[0], x / 1000)).toPrecision(2));
const START = 675;

/** The junction and its calculator: one volume drives the drawing and the rows. */
function FeeModel({ feeBps, shareBps }: { feeBps: number; shareBps: number }) {
  const [x, setX] = useState(START);
  const split = useMemo(() => {
    const vol = toVolume(x);
    const fee = (vol * feeBps) / 10_000;
    const vault = (vol * shareBps) / 10_000;
    return { vol, fee, kept: fee - vault, vault, half: vault / 2 };
  }, [x, feeBps, shareBps]);
  const f = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return (
    <div className="panel mt-12 grid lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 border-b border-[var(--line)] lg:border-b-0 lg:border-r">
        <div className="panel-head">
          <span>Fee junction</span>
          <span>fee lanes to scale</span>
        </div>
        <Interchange split={split} feeBps={feeBps} shareBps={shareBps} />
      </div>
      <div className="flex flex-col">
        <div className="panel-head">
          <span>Fee calculator</span>
          <span>trade fee {bps(feeBps)}</span>
        </div>
        <label className="grid gap-3 p-5">
          <span className="mono text-[13px] text-[var(--ink-2)]">Weekly volume, buys and sells</span>
          <span className="display text-[56px]">
            {f(split.vol)} <span className="text-[26px] text-[var(--ink-2)]">Solana</span>
          </span>
          <input type="range" min={0} max={1000} value={x} aria-valuetext={`${f(split.vol)} Solana`} onChange={(e) => setX(+e.target.value)} className="slider" />
        </label>
        <div className="border-t border-[var(--line)]">
          <div className="row">
            <span className="k">Trade fee</span>
            <span>{f(split.fee)} Solana</span>
          </div>
          <div className="row">
            <span className="k">Kept by the trade programs</span>
            <span>{f(split.kept)} Solana</span>
          </div>
          <div className="row">
            <span className="k">To the vault</span>
            <span>{f(split.vault)} Solana</span>
          </div>
          <div className="row">
            <span className="k">To {CAUSE_NAME}</span>
            <span className="text-[var(--ir-2)]">{f(split.half)} Solana</span>
          </div>
          <div className="row">
            <span className="k">To lockers over 7 days</span>
            <span>{f(split.half)} Solana</span>
          </div>
        </div>
        <p className="mono mt-auto border-t border-[var(--line)] p-4 text-[12px] leading-6 text-[var(--ink-3)]">
          fee = volume × {bps(feeBps)}
          <br />
          vault = volume × {bps(shareBps)}
          <br />
          {CAUSE_NAME} = lockers = vault ÷ 2
        </p>
      </div>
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
        <div className="wrap">
          <div className="idx mb-5">02 / 10 · The fee</div>
          <div className="grid items-end gap-8 lg:grid-cols-[7fr_5fr] lg:gap-14">
            <h2 className="display h-sec">{fee} of every swap. The vault splits its share in code.</h2>
            <p className="lead">
              The coin trades against Solana. The trade program takes its fee on the Solana side of every swap, and the
              creator share, {share} of volume, belongs to the coin&apos;s fee sharing config. Its one shareholder is the vault,
              a program-derived address with no private key. The vault splits all Solana it receives evenly
              between {CAUSE_NAME} and the lockers&apos; pot.
            </p>
          </div>
          {data?.tradeFeeBps !== undefined && data.vaultShareBps !== undefined ? (
            <FeeModel feeBps={data.tradeFeeBps} shareBps={data.vaultShareBps} />
          ) : (
            <div className="panel mono mt-12 flex min-h-[560px] items-center justify-center p-5 text-[14px] text-[var(--ink-2)]">Reading the fee rates from the chain</div>
          )}
        </div>
      </section>
      <section id="pool" className="section scroll-mt-16">
        <div className="wrap grid gap-12 lg:grid-cols-[5fr_7fr]">
          <div>
            <div className="idx mb-5">03 / 10 · The market</div>
            <h2 className="display h-sec">One market. One address for the fees.</h2>
            <p className="lead mt-6">
              The coin opens on a constant-product bonding curve. Once the curve is sold out, the launch program moves its
              Solana and the remaining coins into one AMM pool. The same fee sharing config holds in both places, and its
              admin key is revoked.
            </p>
            <div className="panel mt-8">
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
            <p className="mono mt-6 text-[13px] text-[var(--ink-2)]">
              <a className="underline" href={FEE_SHARING_DOCS} target="_blank" rel="noreferrer">
                How fee sharing works
              </a>
            </p>
          </div>
          <div className="panel min-w-0 self-start lg:sticky lg:top-[92px]">
            <div className="panel-head">
              <span>{coin?.graduated ? "AMM pool" : "Bonding curve"} · price</span>
              <span>from the chain</span>
            </div>
            {data?.opening ? <PriceCurve opening={data.opening} coin={coin ?? null} /> : <div className="aspect-[760/600]" />}
          </div>
        </div>
      </section>
    </>
  );
}
