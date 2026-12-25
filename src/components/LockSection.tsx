"use client";
import { useState } from "react";
import { useSnapshot } from "./Providers";
import { useDeviceNow } from "./useNow";
import { useSend } from "./useSend";
import { useHolding, useWallet } from "./useWallet";
import { StreamTape } from "./viz/StreamTape";
import { NoWalletHint, WalletButton } from "./WalletButton";
import { COIN_DECIMALS, explorerTx } from "@/lib/config";
import { countdown, sol, toDecimal, tokens, toUnits, utc } from "@/lib/format";
import { cancelUnlock, claim, closePosition, lock, requestUnlock, withdraw } from "@/lib/program";

export function LockSection() {
  const { data: snap } = useSnapshot();
  const { owner } = useWallet();
  const [amount, setAmount] = useState("");

  // Until the vault names a coin there is nothing to lock and the controls stay disabled.
  const coin = snap?.coin;
  const sym = coin?.symbol ?? "the coin";
  const { coins: bal, locked, unlocking, unlockAt, earned } = useHolding() ?? {};
  const { busy, msg, tx, run } = useSend();
  // Chain time decides what is unlocked; this device's clock only stands in until the first read.
  const device = useDeviceNow();
  const now = snap?.time ?? device;
  const streaming = snap && snap.periodFinish > now;
  const weekly = snap?.weekStream ?? 0n;
  const amt = toUnits(amount, COIN_DECIMALS);
  const shareAfter = snap && amt > 0n ? Number(amt) / Number(snap.totalLocked + amt) : 0;

  const shareNow = snap && locked && snap.totalLocked > 0n ? Number(locked) / Number(snap.totalLocked) : 0;
  const shareShown = amt > 0n ? shareAfter : shareNow;

  const ready = !!owner && !!coin;
  /** Sends, then clears the field only if it still holds the amount that was sent, not one typed since. */
  const sendThenClear = async (label: string, make: typeof lock) => {
    const typed = amount;
    if (await run(label, () => [make(coin!, owner!, amt)])) setAmount((now) => (now === typed ? "" : now));
  };
  // A position that ends up holding nothing is closed in the same request, which returns its rent.
  const empties = (rest: (bigint | undefined)[]) => (rest.every((n) => !n) ? [closePosition(coin!, owner!)] : []);
  const over = ready && amt > 0n && amt > (bal ?? 0n) && amt > (locked ?? 0n);

  return (
    <section id="lock" className="section scroll-mt-16">
      <div className="wrap grid gap-12 lg:grid-cols-[5fr_7fr]">
        <div className="min-w-0">
          <div className="idx mb-5">07 / 10 · Lock</div>
          <h2 className="display h-sec">Lock the coin. Earn the week&apos;s Solana.</h2>
          <p className="lead mt-6">
            Every Monday the vault funds a seven-day stream. The locker pays it out second by second to every wallet that has
            the coin locked, in proportion to its lock. Unlocking takes seven days and earns nothing meanwhile.
          </p>
          <div className="panel mt-8">
            <div className="row">
              <span className="k">Locked by everyone</span>
              <span>{snap ? (coin ? `${tokens(snap.totalLocked)} ${sym}` : "opens with the coin") : "…"}</span>
            </div>
            <div className="row">
              <span className="k">This week&apos;s stream</span>
              <span>{snap ? (streaming ? `${sol(weekly, 6)} Solana` : "starts at the next run") : "…"}</span>
            </div>
            <div className="row">
              <span className="k">Stream ends</span>
              <span>{snap ? (streaming ? `${utc(snap.periodFinish)} · ${countdown(snap.periodFinish - now)}` : "…") : "…"}</span>
            </div>
            <div className="row">
              <span className="k">Paid to lockers so far</span>
              <span>{snap ? sol(snap.rewardsPaid, 6) : "…"} Solana</span>
            </div>
          </div>
        </div>

        <div className="panel min-w-0 self-start">
          <div className="panel-head">
            <span>Weekly stream</span>
            <span>{streaming ? "running" : "Mondays 14:00 UTC"}</span>
          </div>
          <StreamTape time={now} finish={snap?.periodFinish ?? 0} week={Number(weekly) / 1e9} share={shareShown} preview={amt > 0n} />
          <div className="panel-head border-t border-t-[var(--line)]">
            <span>Locker</span>
            <span>{owner ? "connected" : "connect to lock"}</span>
          </div>
          <div className="grid gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <WalletButton />
              {ready ? (
                <span className="mono text-[13px] text-[var(--ink-2)]">wallet {tokens(bal)} {sym}</span>
              ) : null}
            </div>
            <NoWalletHint />
            <label className="grid gap-2">
              <span className="mono text-[13px] text-[var(--ink-2)]">Amount of {sym}</span>
              <div className="flex gap-2">
                <input className="input" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} />
                <button className="btn btn-sm h-[48px]" disabled={!ready || !bal} onClick={() => setAmount(toDecimal(bal ?? 0n, COIN_DECIMALS))}>
                  Max
                </button>
              </div>
            </label>
            {amt > 0n && snap ? (
              <p className="mono text-[13px] text-[var(--ink-2)]">
                Share after locking {(shareAfter * 100).toFixed(3)}%
                {streaming ? ` · about ${sol((weekly * BigInt(Math.round(shareAfter * 1e6))) / 1_000_000n, 6)} Solana a week at this stream` : ""}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-ir" disabled={!ready || amt === 0n || !!busy || amt > (bal ?? 0n)} onClick={() => sendThenClear("Lock", lock)}>
                {busy === "Lock" ? "Locking" : "Lock"}
              </button>
              <button className="btn" disabled={!ready || amt === 0n || !!busy || amt > (locked ?? 0n)} onClick={() => sendThenClear("Unlock request", requestUnlock)}>
                Request unlock
              </button>
            </div>
            {snap && !coin ? <p className="mono text-[13px] text-[var(--ink-2)]">Locking opens when the coin launches.</p> : null}
            {over ? <p className="mono text-[13px] text-[var(--ink-2)]">That is more {sym} than the wallet holds or has locked.</p> : null}
          </div>
          <div className="border-t border-[var(--line)]">
            <div className="row">
              <span className="k">Your lock</span>
              <span className="flex items-center gap-2">
                {ready ? `${tokens(locked)} ${sym}` : "…"}
                {ready && locked ? (
                  <button
                    type="button"
                    className="border-0 bg-transparent px-1 py-0 text-[var(--ink)] underline"
                    aria-label="Fill the amount with your whole lock"
                    onClick={() => setAmount(toDecimal(locked, COIN_DECIMALS))}
                  >
                    max
                  </button>
                ) : null}
              </span>
            </div>
            <div className="row">
              <span className="k">Unlocking</span>
              <span>
                {ready ? `${tokens(unlocking)} ${sym}` : "…"}
                {ready && unlocking && unlocking > 0n ? (Number(unlockAt) > now ? ` · free in ${countdown(Number(unlockAt) - now)}` : " · free now") : ""}
              </span>
            </div>
            <div className="row">
              <span className="k">Earned</span>
              <span className="text-[var(--ir-2)]">{ready ? sol(earned, 8) : "…"} Solana</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-[var(--line)] p-5">
            <button className="btn" disabled={!ready || !earned || !!busy} onClick={() => run("Claim", () => [[...claim(coin!, owner!), ...empties([locked, unlocking])]])}>
              Claim
            </button>
            <button className="btn" disabled={!ready || !unlocking || Number(unlockAt) > now || !!busy} onClick={() => run("Withdraw", () => [[...withdraw(coin!, owner!), ...empties([locked, earned])]])}>
              Withdraw
            </button>
            <button className="btn" disabled={!ready || !unlocking || !!busy} onClick={() => run("Cancel unlock", () => [cancelUnlock(coin!, owner!)])}>
              Cancel unlock
            </button>
          </div>
          {msg ? (
            <p role="status" className="mono border-t border-[var(--line)] p-4 text-[13px] text-[var(--ink-2)]">
              {msg}{" "}
              {tx ? (
                <a href={explorerTx(tx)} target="_blank" rel="noreferrer" className="underline">
                  view
                </a>
              ) : null}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
