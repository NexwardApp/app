"use client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { NoWalletHint, WalletButton } from "./WalletButton";
import { useSnapshot } from "./Providers";
import { useSend } from "./useSend";
import { useHolding, useWallet } from "./useWallet";
import { COIN_DECIMALS, FAUCET_URL, SOL_DECIMALS, explorerTx } from "@/lib/config";
import { bps, sol, toDecimal, tokens, toUnits } from "@/lib/format";

/** In whole percent. */
const SLIPPAGE = 2;

export function SwapPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [buy, setBuy] = useState(true);
  const [amount, setAmount] = useState("");
  const { owner } = useWallet();
  const { data: snap } = useSnapshot();
  const holding = useHolding();
  const coin = snap?.coin;
  const sym = coin?.symbol ?? "the coin";
  const { busy, msg, tx, run } = useSend();

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const amt = toUnits(amount, buy ? SOL_DECIMALS : COIN_DECIMALS);

  // The trade code is loaded with the first quote, not with the page.
  const { data: quote, isFetching } = useQuery({
    queryKey: ["quote", coin?.market, buy, amt.toString()],
    enabled: open && amt > 0n && !!coin?.trading,
    refetchInterval: 6_000,
    queryFn: async () => (await (await import("@/lib/pump")).trade(coin!, null, buy, amt)).out,
  });

  const ready = !!owner && !!coin;
  const have = (buy ? holding?.sol : holding?.coins) ?? 0n;

  if (!open) return null;
  const minOut = quote ? (quote * BigInt(100 - SLIPPAGE)) / 100n : 0n;
  const over = ready && !!holding && amt > have;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(5,7,10,0.72)] sm:items-center" onClick={onClose}>
      <div className="panel w-full max-w-[460px]" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Swap the coin">
        <div className="panel-head">
          <span>Swap · {coin?.graduated ? "AMM pool" : "bonding curve"} · Solana</span>
          <button className="border-0 bg-transparent text-[var(--ink-2)]" onClick={onClose} aria-label="Close">
            close
          </button>
        </div>
        <div className="grid grid-cols-2 border-b border-[var(--line)]">
          {[true, false].map((b) => (
            <button
              key={String(b)}
              className="mono h-11 border-0 text-[13px]"
              style={{ background: buy === b ? "var(--ground-2)" : "transparent", color: buy === b ? "var(--ink)" : "var(--ink-3)", borderBottom: buy === b ? "2px solid var(--ir)" : "2px solid transparent" }}
              onClick={() => (setBuy(b), setAmount(""))}
            >
              {b ? `Buy ${sym}` : `Sell ${sym}`}
            </button>
          ))}
        </div>
        <div className="grid gap-4 p-5">
          <div className="flex justify-between">
            <WalletButton />
          </div>
          <NoWalletHint />
          {FAUCET_URL ? (
            <p className="mono text-[12px] text-[var(--ink-3)]">
              Runs on Solana&apos;s development network.{" "}
              <a className="underline" href={FAUCET_URL} target="_blank" rel="noreferrer">
                Get Solana for it
              </a>
            </p>
          ) : null}
          <label className="grid gap-2">
            <span className="mono flex justify-between text-[13px] text-[var(--ink-2)]">
              <span>{buy ? "You pay (Solana)" : `You sell (${sym})`}</span>
              <span className="flex items-center gap-2">
                balance {buy ? sol(holding?.sol, 5) : tokens(holding?.coins)}
                {!buy && have ? (
                  <button
                    type="button"
                    className="border-0 bg-transparent px-1 py-1 text-[var(--ink)] underline"
                    aria-label="Fill the amount with the whole balance"
                    onClick={(e) => (e.preventDefault(), setAmount(toDecimal(have, COIN_DECIMALS)))}
                  >
                    max
                  </button>
                ) : null}
              </span>
            </span>
            <input className="input" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} />
          </label>
          <div className="panel">
            <div className="row">
              <span className="k">You receive</span>
              <span>{amt > 0n ? (isFetching && !quote ? "quoting" : quote !== undefined ? (buy ? `${tokens(quote)} ${sym}` : `${sol(quote, 6)} Solana`) : "…") : "…"}</span>
            </div>
            <div className="row">
              <span className="k">Trade fee now</span>
              <span>{snap ? bps(snap.tradeFeeBps) : "…"}</span>
            </div>
            <div className="row">
              <span className="k">Minimum after {SLIPPAGE}% slippage</span>
              <span>{quote ? (buy ? tokens(minOut) : sol(minOut, 6)) : "…"}</span>
            </div>
          </div>
          <button
            className="btn btn-ir"
            disabled={!ready || !quote || !coin?.trading || !!busy || amt > have}
            onClick={async () => {
              const typed = amount;
              const done = await run(buy ? "Buy" : "Sell", async () => {
                const { trade } = await import("@/lib/pump");
                // The minimum on screen when the button was pressed is the one that is sent.
                return [await (await trade(coin!, owner!, buy, amt)).instructions(minOut)];
              });
              // Clear the field only if it still holds the amount that was sent, not one typed since.
              if (done) setAmount((now) => (now === typed ? "" : now));
            }}
          >
            {busy ? "Sending" : buy ? "Buy" : "Sell"}
          </button>
          {snap && !coin ? <p className="mono text-[13px] text-[var(--ink-2)]">Trading opens when the coin launches.</p> : null}
          {coin?.soldOut ? <p className="mono text-[13px] text-[var(--ink-2)]">The curve is sold out and the pool opens in a moment.</p> : null}
          {over ? (
            <p className="mono text-[13px] text-[var(--ink-2)]">That is more {buy ? "Solana" : sym} than the wallet holds.</p>
          ) : null}
          {msg ? (
            <p role="status" className="mono text-[13px] text-[var(--ink-2)]">
              {msg}{" "}
              {tx ? (
                <a className="underline" href={explorerTx(tx)} target="_blank" rel="noreferrer">
                  view
                </a>
              ) : null}
            </p>
          ) : null}
          <p className="mono text-[12px] text-[var(--ink-3)]">
            Goes straight to the coin&apos;s own market on chain. The swap fills at no less than {100 - SLIPPAGE}% of this quote.
          </p>
        </div>
      </div>
    </div>
  );
}
