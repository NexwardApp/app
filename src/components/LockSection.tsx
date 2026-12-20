"use client";
import { useState } from "react";
import { formatUnits, parseUnits } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { useSnapshot } from "./Providers";
import { useDeviceNow } from "./useNow";
import { useSend, type Write } from "./useSend";
import { NoWalletHint, WalletButton } from "./WalletButton";
import { LOCKER_ABI, TOKEN_ABI } from "@/lib/chain";
import { CHAIN_ID, explorerTx } from "@/lib/config";
import { countdown, eth, tokens, utc } from "@/lib/format";

const WEEK = 604_800;

export function LockSection() {
  const { data: snap } = useSnapshot();
  const { address, chainId } = useAccount();
  const [amount, setAmount] = useState("");

  const ZERO = "0x0000000000000000000000000000000000000000" as const;
  const me = address ?? ZERO;
  const coin = snap?.coin;
  // Until the vault names a coin there is nothing to lock; the reads below stay off and the controls stay disabled.
  const T = { token: coin?.address ?? ZERO, locker: coin?.locker ?? ZERO };
  const sym = coin?.symbol ?? "the coin";
  const { data: reads } = useReadContracts({
    allowFailure: false,
    query: { enabled: !!address && !!coin, refetchInterval: 10_000 },
    contracts: [
      { address: T.token, abi: TOKEN_ABI, functionName: "balanceOf", args: [me] },
      { address: T.token, abi: TOKEN_ABI, functionName: "allowance", args: [me, T.locker] },
      { address: T.locker, abi: LOCKER_ABI, functionName: "locked", args: [me] },
      { address: T.locker, abi: LOCKER_ABI, functionName: "unlocking", args: [me] },
      { address: T.locker, abi: LOCKER_ABI, functionName: "unlockAt", args: [me] },
      { address: T.locker, abi: LOCKER_ABI, functionName: "earned", args: [me] },
    ] as const,
  });
  const [bal, allowance, locked, unlocking, unlockAt, earned] = (reads ?? []) as unknown as bigint[];
  const { busy, msg, tx, run } = useSend();
  // Chain time decides what is unlocked; this device's clock only stands in until the first read.
  const device = useDeviceNow();
  const now = snap?.time ?? device;
  const streaming = snap && snap.periodFinish > now;
  // reward rate is wei per second; a week of it is what the pot pays this week
  const weekly = snap ? snap.rewardRate * BigInt(WEEK) : 0n;
  const amt = (() => {
    try {
      return amount ? parseUnits(amount, 18) : 0n;
    } catch {
      return 0n;
    }
  })();
  const shareAfter = snap && amt > 0n ? Number(amt) / Number(snap.totalLocked + amt) : 0;

  const call = (functionName: string, args: readonly unknown[], address: `0x${string}` = T.locker, abi = LOCKER_ABI): Write => ({ address, abi, functionName, args });

  const ready = !!address && chainId === CHAIN_ID && !!coin;
  /** Sends, then clears the field only if it still holds the amount that was sent, not one typed since. */
  const sendThenClear = async (label: string, write: Write) => {
    const typed = amount;
    if (await run(label, write)) setAmount((now) => (now === typed ? "" : now));
  };
  const over = ready && amt > 0n && amt > (bal ?? 0n) && amt > (locked ?? 0n);

  return (
    <section id="lock" className="section scroll-mt-16">
      <div className="wrap grid gap-12 lg:grid-cols-[5fr_7fr]">
        <div>
          <div className="idx mb-5">07 / 10 · Lock</div>
          <h2 className="display h-sec">Lock the coin. Earn the week&apos;s Ethereum.</h2>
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
              <span>{snap ? (streaming ? `${eth(weekly, 6)} Ethereum` : "starts at the next run") : "…"}</span>
            </div>
            <div className="row">
              <span className="k">Stream ends</span>
              <span>{snap ? (streaming ? `${utc(snap.periodFinish)} · ${countdown(snap.periodFinish - now)}` : "…") : "…"}</span>
            </div>
            <div className="row">
              <span className="k">Paid to lockers so far</span>
              <span>{snap ? eth(snap.rewardsPaid, 6) : "…"} Ethereum</span>
            </div>
          </div>
        </div>

        <div className="panel self-start">
          <div className="panel-head">
            <span>Locker</span>
            <span>{address ? "connected" : "connect to lock"}</span>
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
                <button className="btn btn-sm h-[48px]" disabled={!ready || !bal} onClick={() => setAmount(formatUnits(bal ?? 0n, 18))}>
                  Max
                </button>
              </div>
            </label>
            {amt > 0n && snap ? (
              <p className="mono text-[13px] text-[var(--ink-2)]">
                Share after locking {(shareAfter * 100).toFixed(3)}%
                {streaming ? ` · about ${eth((weekly * BigInt(Math.round(shareAfter * 1e6))) / 1_000_000n, 6)} Ethereum a week at this stream` : ""}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {ready && amt > 0n && (allowance ?? 0n) < amt ? (
                <button className="btn btn-ir" disabled={!!busy} onClick={() => run("Approval", call("approve", [T.locker, amt], T.token, TOKEN_ABI))}>
                  {busy === "Approval" ? "Approving" : "Approve"}
                </button>
              ) : (
                <button className="btn btn-ir" disabled={!ready || amt === 0n || !!busy || amt > (bal ?? 0n)} onClick={() => sendThenClear("Lock", call("lock", [amt]))}>
                  {busy === "Lock" ? "Locking" : "Lock"}
                </button>
              )}
              <button className="btn" disabled={!ready || amt === 0n || !!busy || amt > (locked ?? 0n)} onClick={() => sendThenClear("Unlock request", call("requestUnlock", [amt]))}>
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
                    onClick={() => setAmount(formatUnits(locked, 18))}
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
              <span className="text-[var(--ir-2)]">{ready ? eth(earned, 8) : "…"} Ethereum</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-[var(--line)] p-5">
            <button className="btn" disabled={!ready || !earned || !!busy} onClick={() => run("Claim", call("claim", []))}>
              Claim
            </button>
            <button className="btn" disabled={!ready || !unlocking || Number(unlockAt) > now || !!busy} onClick={() => run("Withdraw", call("withdraw", []))}>
              Withdraw
            </button>
            <button className="btn" disabled={!ready || !unlocking || !!busy} onClick={() => run("Cancel unlock", call("cancelUnlock", []))}>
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
