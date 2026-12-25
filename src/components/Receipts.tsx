"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSnapshot } from "./Providers";
import { nextRunTs } from "./Hero";
import { useDeviceNow } from "./useNow";
import { useSend } from "./useSend";
import { useWallet } from "./useWallet";
import { Plate } from "./viz/Plate";
import { RoadCam } from "./viz/RoadCam";
import { NoWalletHint, WalletButton } from "./WalletButton";
import { findRunTx, readRecentSwaps, waiting, type Receipt, type Snapshot, type SwapRow } from "@/lib/chain";
import { CAUSE, CAUSE_NAME, CAUSE_NAME_TITLE, EFF_SOURCE, explorerAddr, explorerTx } from "@/lib/config";
import { countdown, dayLabel, int, short, sol, tokens, utc } from "@/lib/format";
import { weekly } from "@/lib/program";

function RunRow({ r }: { r: Receipt }) {
  const { data: tx } = useQuery({ queryKey: ["run", r.index], queryFn: () => findRunTx(r), staleTime: Infinity });
  return (
    <tr className="border-b border-[var(--line)]">
      <td className="py-3 pl-4 pr-3">Week {String(r.week + 1).padStart(2, "0")}</td>
      <td className="py-3 pr-3">{dayLabel(r.timestamp)}</td>
      <td className="py-3 pr-3 text-[var(--ir-2)]">{sol(r.causePaid, 6)}</td>
      <td className="py-3">{sol(r.potFunded, 6)}</td>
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

/** The newest receipt as a plate, with the slot it was written in. */
function RunPlate({ r }: { r: Receipt }) {
  return (
    <Plate
      head={`Receipt ${r.index + 1}`}
      side={`slot ${int(r.slot)}`}
      main={`WEEK ${String(r.week + 1).padStart(2, "0")}`}
      foot={
        <>
          <span>
            {CAUSE_NAME_TITLE} {sol(r.causePaid, 6)}
          </span>
          <span>Lockers {sol(r.potFunded, 6)}</span>
        </>
      }
    />
  );
}

/**
 * Sends the week's run from the visitor's own wallet, with the coin's waiting creator fees moved into the vault first.
 * The vault takes a run from any wallet once per week, from Monday 14:00 UTC; the sender pays the network and the rent
 * of the receipt account. Whether the week is open follows chain time, not this device's clock.
 */
function RunControl({ runAt, open, snap }: { runAt: number; open: boolean; snap: Snapshot }) {
  const { owner } = useWallet();
  const { busy, msg, tx, run } = useSend();
  const ready = !!owner;
  const send = () =>
    run("Weekly run", async () => {
      const { feesToVault } = await import("@/lib/pump");
      return [await feesToVault(snap.coin!, owner!), [weekly(owner!, snap.receiptCount)]];
    });
  // Between two runs any wallet can already bring the waiting creator fees in, so the next run pays them out whoever
  // sends it.
  const early = !open && snap.pending > 0n;
  const bring = () => run("Moving the fees", async () => [await (await import("@/lib/pump")).feesToVault(snap.coin!, owner!)]);
  return (
    <div className="mt-4 grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          className="btn btn-ir"
          disabled={!ready || !(open || early) || !!busy}
          onClick={early ? bring : send}
        >
          {busy ? "Sending" : early ? "Move the waiting fees to the vault" : "Send this week's run"}
        </button>
        {ready ? null : <WalletButton />}
      </div>
      <NoWalletHint />
      <p className="mono text-[12px] text-[var(--ink-3)]">
        {open
          ? `Any wallet can send it and pays the transaction fee and the receipt's storage. The week's Solana goes to ${CAUSE_NAME} and the lockers.`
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
  const now = useDeviceNow();
  const runAt = nextRunTs(now, data?.epoch0, data?.nextWeek);
  const receipts = data?.receipts ?? [];
  return (
    <section id="receipts" className="section scroll-mt-16">
      <div className="wrap grid gap-12 lg:grid-cols-[5fr_7fr]">
        <div>
          <div className="idx mb-5">05 / 10 · Receipts</div>
          <h2 className="display h-sec">Every Monday leaves a receipt on chain.</h2>
          <p className="lead mt-6">
            The vault writes each weekly run to a receipt account of its own: what {CAUSE_NAME} received and what went to the lockers.
            The transfer to {CAUSE_NAME} is the receipt.
          </p>
          <div className="panel mt-8">
            <div className="row">
              <span className="k">Paid to {CAUSE_NAME_TITLE}</span>
              <span className="text-[var(--ir-2)]">{data ? sol(data.causePaidTotal, 6) : "…"} Solana</span>
            </div>
            <div className="row">
              <span className="k">Streamed to lockers</span>
              <span>{data ? sol(data.potFundedTotal, 6) : "…"} Solana</span>
            </div>
            <div className="row">
              <span className="k">Taken in by the vault</span>
              <span>{data ? sol(data.receivedTotal, 6) : "…"} Solana</span>
            </div>
            <div className="row">
              <span className="k">Waiting for the next run</span>
              <span>{data ? sol(waiting(data), 6) : "…"} Solana</span>
            </div>
            <div className="row">
              <span className="k">Next run</span>
              <span>
                {data && !data.coin ? "after the launch" : !now ? "Monday 14:00 UTC" : runAt <= now ? "open now · anyone can send it" : `${dayLabel(runAt)} 14:00 UTC · ${countdown(runAt - now)}`}
              </span>
            </div>
            <div className="row">
              <span className="k">{CAUSE_NAME_TITLE} address</span>
              <a href={explorerAddr(CAUSE)} target="_blank" rel="noreferrer" className="hover:text-[var(--ir-2)]">
                {short(CAUSE)}
              </a>
            </div>
          </div>
          {data?.coin ? <RunControl runAt={runAt} open={data.time >= runAt} snap={data} /> : null}
          <p className="mono mt-4 text-[12px] text-[var(--ink-3)]">
            Address as published on{" "}
            <a href={EFF_SOURCE} target="_blank" rel="noreferrer" className="underline">
              eff.org
            </a>
            , a constant in the program.
          </p>
        </div>
        <div className="grid gap-6 self-start">
          {receipts[0] ? <RunPlate r={receipts[0]} /> : null}
          <div className={receipts.length > 1 ? "grid gap-6 sm:grid-cols-2" : ""}>
            {receipts[1] ? <RunPlate r={receipts[1]} /> : null}
            <Plate
              lit={false}
              head="Next run"
              side={!now ? "Monday" : runAt <= now ? "open" : dayLabel(runAt)}
              main={
                data?.coin && now ? (runAt <= now ? "OPEN NOW" : countdown(runAt - now).toUpperCase()) : `WEEK ${String((data?.nextWeek ?? 0) + 1).padStart(2, "0")}`
              }
              foot={
                <>
                  <span>waiting {data ? sol(waiting(data), 6) : "…"}</span>
                  <span>14:00 UTC</span>
                </>
              }
            />
          </div>
        <div className="panel overflow-x-auto">
          <div className="panel-head">
            <span>Weekly runs</span>
            <span>receipt accounts</span>
          </div>
          {receipts.length ? (
            <table className="mono w-full text-left text-[14px]">
              <thead className="text-[12px] text-[var(--ink-3)]">
                <tr className="border-b border-[var(--line)]">
                  <th className="py-2.5 pl-4 font-normal">Week</th>
                  <th className="py-2.5 font-normal">Run</th>
                  <th className="py-2.5 pr-3 font-normal">{CAUSE_NAME_TITLE}</th>
                  <th className="py-2.5 font-normal">Lockers</th>
                  <th className="py-2.5 pr-4 text-right font-normal">Tx</th>
                </tr>
              </thead>
              <tbody>
                {receipts.map((r) => (
                  <RunRow key={r.index} r={r} />
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mono p-5 text-[14px] text-[var(--ink-2)]">
              The first run lands {data && !data.coin ? "after the launch" : !now ? "on Monday at 14:00 UTC" : runAt <= now ? "as soon as anyone sends it" : `on ${utc(runAt)}`}.
            </p>
          )}
        </div>
        </div>
      </div>
    </section>
  );
}

const NO_SWAPS: SwapRow[] = [];
const moved = (rows: SwapRow[], buy: boolean) => rows.reduce((sum, r) => (r.buy === buy ? sum + r.sol : sum), 0n);

export function Activity() {
  const { data } = useSnapshot();
  const coin = data?.coin;
  const sym = data?.coin?.symbol ?? "";
  const [read, setRead] = useState<string | null>(null);
  const { data: rows } = useQuery({
    queryKey: ["swaps", coin?.market],
    queryFn: () => (coin ? readRecentSwaps(coin) : []),
    enabled: !!coin,
    refetchInterval: 15_000,
    staleTime: 10_000,
  });
  return (
    <section id="swaps" className="section scroll-mt-16">
      <div className="wrap grid gap-12 lg:grid-cols-[5fr_7fr]">
        <div>
          <div className="idx mb-5">06 / 10 · Swaps</div>
          <h2 className="display h-sec">Swaps as they land.</h2>
          <p className="lead mt-6">
            Read from what each transaction moved in and out of the coin&apos;s market. A buy drives in, a sell drives off, and
            the plate carries the Solana it moved. Each row links to its transaction.
          </p>
          {rows?.length ? (
            <div className="panel mt-8">
              <div className="row">
                <span className="k">Bought in these swaps</span>
                <span className="text-[var(--ok)]">{sol(moved(rows, true), 6)} Solana</span>
              </div>
              <div className="row">
                <span className="k">Sold in these swaps</span>
                <span className="text-[var(--ir-2)]">{sol(moved(rows, false), 6)} Solana</span>
              </div>
              <div className="row">
                <span className="k">Swaps on the road</span>
                <span>{rows.length}</span>
              </div>
              <div className="row">
                <span className="k">{coin?.graduated ? "AMM pool" : "Bonding curve"}</span>
                <a href={explorerAddr(coin!.market)} target="_blank" rel="noreferrer" className="hover:text-[var(--ir-2)]">
                  {short(coin!.market)}
                </a>
              </div>
            </div>
          ) : null}
        </div>
        <div className="panel self-start">
          <div className="panel-head">
            <span>{coin?.graduated ? "AMM pool" : "Bonding curve"} · swaps</span>
            <span>newest first</span>
          </div>
          <RoadCam rows={rows ?? NO_SWAPS} symbol={sym} onRead={setRead} />
          <div className="border-t border-[var(--line)]" />
          {rows && rows.length ? (
            rows.map((r) => (
              <a key={r.tx} href={explorerTx(r.tx)} target="_blank" rel="noreferrer" className="row no-underline transition-colors duration-200 hover:bg-[var(--ground-2)]" style={r.tx === read ? { background: "rgba(255,51,70,.1)", boxShadow: "inset 2px 0 var(--ir)" } : undefined}>
                <span className={r.buy ? "w-[44px] text-[var(--ok)]" : "w-[44px] text-[var(--ir-2)]"}>{r.buy ? "buy" : "sell"}</span>
                <span className="flex-1 text-right">{sol(r.sol, 6)} Solana</span>
                <span className="hidden w-[150px] text-right text-[var(--ink-2)] sm:inline">{tokens(r.tokens)} {sym}</span>
              </a>
            ))
          ) : (
            <p className="mono p-5 text-[14px] text-[var(--ink-2)]">{coin ? "New swaps appear here within a few seconds of landing." : "Swaps appear here once the coin trades."}</p>
          )}
        </div>
      </div>
    </section>
  );
}
