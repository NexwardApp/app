"use client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { useSnapshot } from "./Providers";
import { nextRunTs } from "./Hero";
import { useSend } from "./useSend";
import { NoWalletHint, WalletButton } from "./WalletButton";
import { VAULT_ABI, findRunTx, readRecentSwaps, waiting, type Receipt } from "@/lib/chain";
import { CAUSE_NAME, CAUSE_NAME_TITLE, CHAIN_ID, D, EFF_SOURCE, causeIsEff, explorerAddr, explorerTx } from "@/lib/config";
import { countdown, dayLabel, eth, short, tokens, utc } from "@/lib/format";

function RunRow({ r }: { r: Receipt }) {
  const { data: tx } = useQuery({ queryKey: ["run", r.week], queryFn: () => findRunTx(r), staleTime: Infinity });
  return (
    <tr className="border-b border-[var(--line)]">
      <td className="py-3 pl-4">Week {String(r.week + 1).padStart(2, "0")}</td>
      <td className="py-3">{dayLabel(r.timestamp)}</td>
      <td className="py-3 text-[var(--ir-2)]">{eth(r.causePaid, 6)}</td>
      <td className="py-3">{eth(r.potFunded, 6)}</td>
      <td className="py-3 pr-4 text-right">
        {tx ? (
          <a href={explorerTx(tx)} target="_blank" rel="noreferrer" className="text-[var(--ink-2)] hover:text-[var(--ink)]">
            {short(tx, 4)}
          </a>
        ) : (
          <span className="text-[var(--ink-3)]">…</span>
        )}
      </td>
    </tr>
  );
}

/**
 * Sends the week's run from the visitor's own wallet. The vault takes it from any wallet once per week, from Monday
 * 14:00 UTC; the sender pays only the gas. Whether the week is open follows chain time, not this device's clock.
 */
function RunControl({ runAt, open }: { runAt: number; open: boolean }) {
  const { address, chainId } = useAccount();
  const { busy, msg, tx, run } = useSend();
  const ready = !!address && chainId === CHAIN_ID;
  return (
    <div className="mt-4 grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          className="btn btn-ir"
          disabled={!ready || !open || !!busy}
          onClick={() => D.vault && run("Weekly run", { address: D.vault, abi: VAULT_ABI, functionName: "weekly" })}
        >
          {busy ? "Sending" : "Send this week's run"}
        </button>
        {ready ? null : <WalletButton />}
      </div>
      <NoWalletHint />
      <p className="mono text-[12px] text-[var(--ink-3)]" suppressHydrationWarning>
        {open
          ? `Any wallet can send it and pays only the gas. The week's Ethereum goes to ${CAUSE_NAME} and the lockers.`
          : `Opens ${dayLabel(runAt)} 14:00 UTC, for any wallet.`}
      </p>
      {msg ? (
        <p role="status" className="mono text-[13px] text-[var(--ink-2)]">
          {msg}{" "}
          {tx ? (
            <a href={explorerTx(tx)} target="_blank" rel="noreferrer" className="underline">
              view
            </a>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

export function Receipts() {
  const { data } = useSnapshot();
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  const runAt = nextRunTs(now, data?.epoch0, data?.nextWeek);
  const receipts = data?.receipts ?? [];
  return (
    <section id="receipts" className="section scroll-mt-16">
      <div className="wrap grid gap-12 lg:grid-cols-[5fr_7fr]">
        <div>
          <div className="idx mb-5">05 / 10 · Receipts</div>
          <h2 className="display h-sec">Every Monday leaves a receipt on chain.</h2>
          <p className="lead mt-6">
            The vault records each weekly run in its own storage: what {CAUSE_NAME} received and what went to the lockers.
            The transfer to {CAUSE_NAME} is the receipt.
          </p>
          <div className="panel mt-8">
            <div className="row">
              <span className="k">Paid to {CAUSE_NAME_TITLE}</span>
              <span className="text-[var(--ir-2)]">{data ? eth(data.causePaidTotal, 6) : "…"} Ethereum</span>
            </div>
            <div className="row">
              <span className="k">Streamed to lockers</span>
              <span>{data ? eth(data.potFundedTotal, 6) : "…"} Ethereum</span>
            </div>
            <div className="row">
              <span className="k">Claimed from the fee escrow</span>
              <span>{data ? eth(data.claimedTotal, 6) : "…"} Ethereum</span>
            </div>
            <div className="row">
              <span className="k">Waiting for the next run</span>
              <span>{data ? eth(waiting(data), 6) : "…"} Ethereum</span>
            </div>
            <div className="row">
              <span className="k">Next run</span>
              {/* The countdown depends on the clock, so the prerendered text is allowed to differ until the first tick. */}
              <span suppressHydrationWarning>
                {data && !data.coin ? "after the launch" : runAt <= now ? "open now · anyone can send it" : `${dayLabel(runAt)} 14:00 UTC · ${countdown(runAt - now)}`}
              </span>
            </div>
            <div className="row">
              <span className="k">{CAUSE_NAME_TITLE} address</span>
              <a href={explorerAddr(D.cause)} target="_blank" rel="noreferrer" className="hover:text-[var(--ir-2)]">
                {short(D.cause)}
              </a>
            </div>
          </div>
          {data?.coin ? <RunControl runAt={runAt} open={data.time >= runAt} /> : null}
          {causeIsEff ? (
            <p className="mono mt-4 text-[12px] text-[var(--ink-3)]">
              Address as published on{" "}
              <a href={EFF_SOURCE} target="_blank" rel="noreferrer" className="underline">
                eff.org
              </a>
              , fixed in the vault at deployment.
            </p>
          ) : null}
        </div>
        <div className="panel self-start overflow-x-auto">
          <div className="panel-head">
            <span>Weekly runs</span>
            <span>vault.receipt(i)</span>
          </div>
          {receipts.length ? (
            <table className="mono w-full text-left text-[14px]">
              <thead className="text-[12px] text-[var(--ink-3)]">
                <tr className="border-b border-[var(--line)]">
                  <th className="py-2.5 pl-4 font-normal">Week</th>
                  <th className="py-2.5 font-normal">Run</th>
                  <th className="py-2.5 font-normal">{CAUSE_NAME_TITLE}</th>
                  <th className="py-2.5 font-normal">Lockers</th>
                  <th className="py-2.5 pr-4 text-right font-normal">Tx</th>
                </tr>
              </thead>
              <tbody>
                {receipts.map((r) => (
                  <RunRow key={r.week} r={r} />
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mono p-5 text-[14px] text-[var(--ink-2)]" suppressHydrationWarning>
              The first run lands {data && !data.coin ? "after the launch" : runAt <= now ? "as soon as anyone sends it" : `on ${utc(runAt)}`}.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export function Activity() {
  const { data } = useSnapshot();
  // Read on a clock of its own, so a chain with faster blocks does not mean more log queries.
  const poolId = data?.coin?.poolId;
  const sym = data?.coin?.symbol ?? "";
  const { data: rows } = useQuery({
    queryKey: ["swaps", poolId],
    queryFn: () => (poolId ? readRecentSwaps(poolId) : []),
    enabled: !!poolId,
    refetchInterval: 15_000,
    staleTime: 10_000,
  });
  return (
    <section className="section">
      <div className="wrap grid gap-12 lg:grid-cols-[5fr_7fr]">
        <div>
          <div className="idx mb-5">06 / 10 · Swaps</div>
          <h2 className="display h-sec">Swaps as they land.</h2>
          <p className="lead mt-6">
            Read from the PoolManager&apos;s own Swap events for the coin&apos;s pool, newest first. Each row links to its
            transaction.
          </p>
        </div>
        <div className="panel self-start">
          <div className="panel-head">
            <span>PoolManager · Swap</span>
            <span>newest first</span>
          </div>
          {rows && rows.length ? (
            rows.map((r) => (
              <a key={r.tx + r.block} href={explorerTx(r.tx)} target="_blank" rel="noreferrer" className="row no-underline hover:bg-[var(--ground-2)]">
                <span className={r.buy ? "w-[44px] text-[var(--ok)]" : "w-[44px] text-[var(--ir-2)]"}>{r.buy ? "buy" : "sell"}</span>
                <span className="flex-1 text-right">{eth(r.eth, 6)} Ethereum</span>
                <span className="hidden w-[150px] text-right text-[var(--ink-2)] sm:inline">{tokens(r.tokens)} {sym}</span>
              </a>
            ))
          ) : (
            <p className="mono p-5 text-[14px] text-[var(--ink-2)]">{poolId ? "New swaps appear here within a few seconds of landing." : "Swaps appear here once the coin trades."}</p>
          )}
        </div>
      </div>
    </section>
  );
}
