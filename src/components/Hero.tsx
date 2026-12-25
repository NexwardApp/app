"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useScan, useSnapshot } from "./Providers";
import { CaPill } from "./CaPill";
import { useDeviceNow } from "./useNow";
import { loadIndex } from "@/lib/cameras";
import { CAUSE_NAME, MONDAY_1400, WEEK } from "@/lib/config";
import { waiting } from "@/lib/chain";
import { bps, dayLabel, int, sol, tokens } from "@/lib/format";

const MapView = dynamic(() => import("./MapView"), { ssr: false });

/** Opening view: Atlanta, one of the most densely mapped cities in the dataset. */
const START = { lat: 33.749, lon: -84.388, name: "Atlanta" };

/** The earliest time the next weekly run may happen: the Monday 14:00 UTC that opens the vault's next week. */
export function nextRunTs(now: number, epoch0?: number, nextWeek?: number) {
  if (epoch0 !== undefined && nextWeek !== undefined) return epoch0 + nextWeek * WEEK;
  const since = (now - MONDAY_1400) % WEEK;
  return now - since + WEEK;
}

export function Hero({ total }: { total: number }) {
  const { scan, place, scanAt, busy, search, error } = useScan();
  const { data } = useSnapshot();
  const [q, setQ] = useState("");
  const [generated, setGenerated] = useState("");

  useEffect(() => {
    if (!scan) void scanAt(START.lat, START.lon, START.name);
    void loadIndex().then((i) => setGenerated(i.generated.slice(0, 10)));
  }, [scan, scanAt]);

  const lat = scan?.lat ?? START.lat;
  const lon = scan?.lon ?? START.lon;
  const top = scan?.brands.slice(0, 3) ?? [];
  const device = useDeviceNow(30_000);
  const now = data?.time ?? device;

  return (
    <section id="top">
      <div className="relative">
      <div className="wrap grid gap-10 pb-0 pt-14 lg:block lg:pt-0">
        {/* On large screens the map runs to the edge of the window and under the headline, which stays clickable through. */}
        <div className="pointer-events-none relative z-10 flex flex-col justify-center [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_form]:pointer-events-auto lg:min-h-[max(660px,min(780px,calc(100vh-136px)))] lg:py-14">
          <div className="idx mb-6">01 / 10 · The map</div>
          <h1 className="display h-hero lg:whitespace-nowrap">
            Every plate reader,
            <br />
            pinned in public.
          </h1>
          <p className="lead mt-7">
            An open map of {int(total)} licence plate readers from OpenStreetMap. The Nexward coin is a Token-2022 mint on
            Solana, and a vault program splits its creator fees in code: half to {CAUSE_NAME}, half to lockers.
          </p>
          <form
            className="mt-8 flex max-w-[30rem] gap-2 md:hidden"
            onSubmit={(e) => {
              e.preventDefault();
              void search(q);
            }}
          >
            <input className="input" placeholder="City or postcode" value={q} onChange={(e) => setQ(e.target.value)} aria-label="City or postcode" />
            <button className="btn btn-ir" disabled={busy}>
              Scan
            </button>
          </form>
          <div className="mt-8 hidden flex-wrap gap-3 md:flex">
            <a className="btn btn-ir" href="#map" onClick={() => document.querySelector<HTMLInputElement>('input[role="search"], header input')?.focus()}>
              Search your area
            </a>
            <a className="btn" href="#fee">
              Read the vault
            </a>
          </div>
          <div className="mt-5">
            <CaPill />
          </div>
          {error ? <p className="mono mt-4 text-[13px] text-[var(--ir-2)]">{error}</p> : null}
        </div>

        <div id="map" className="relative -mx-[18px] h-[560px] scroll-mt-20 overflow-hidden border-y border-[var(--line)] sm:mx-0 sm:border lg:absolute lg:inset-y-0 lg:left-[34%] lg:right-0 lg:h-auto lg:border-0">
          <MapView lat={lat} lon={lon} radiusKm={10} />
          <div className="pointer-events-none absolute inset-y-0 left-0 z-[5] hidden w-[62%] bg-gradient-to-r from-[var(--ground)] from-[4%] via-[rgba(10,13,18,.62)] to-transparent lg:block" aria-hidden />
          <div className="panel absolute bottom-4 left-4 right-4 z-10 sm:left-auto sm:w-[330px] lg:bottom-11 lg:right-[max(28px,calc((100vw-1304px)/2))]">
            <div className="panel-head">
              <span>Area scan · {place || START.name} · 10 km</span>
              <span className="dot-ir mt-1" />
            </div>
            <div className="row">
              <span className="k">Plate readers</span>
              <span className="text-[var(--ir-2)]">{scan && !busy ? int(scan.cameras.length) : "…"}</span>
            </div>
            {top.map(([b, c]) => (
              <div className="row" key={b}>
                <span className="k truncate">{b}</span>
                <span>{int(c)}</span>
              </div>
            ))}
            <div className="row">
              <span className="k">Facing mapped</span>
              <span>{scan ? int(scan.directed) : "…"}</span>
            </div>
            <div className="row">
              <span className="k">Source</span>
              <span>OpenStreetMap{generated ? ` · ${generated}` : ""}</span>
            </div>
          </div>
        </div>
      </div>

      </div>

      <div className="relative z-10 mt-10 overflow-hidden border-y border-[var(--line)] bg-[var(--ground-2)] lg:mt-0">
        <div className="mono flex w-max gap-12 whitespace-nowrap py-3.5 text-[13px] text-[var(--ink-2)]" style={{ animation: "ticker 48s linear infinite" }}>
          {[0, 1].map((k) => (
            <div key={k} className="flex gap-12" aria-hidden={k === 1}>
              <span>VAULT {data ? sol(waiting(data), 5) : "…"} Solana</span>
              <span>PAID TO {CAUSE_NAME.replace("the ", "").toUpperCase()} {data ? sol(data.causePaidTotal, 5) : "…"} Solana</span>
              <span>STREAMED TO LOCKERS {data ? sol(data.potFundedTotal, 5) : "…"} Solana</span>
              <span>TRADE FEE {data ? bps(data.tradeFeeBps) : "…"}</span>
              <span>
                {data && !data.coin
                  ? "FIRST RUN AFTER THE LAUNCH"
                  : !now
                  ? "NEXT RUN MONDAY 14:00 UTC"
                  : nextRunTs(now, data?.epoch0, data?.nextWeek) <= now
                  ? "WEEKLY RUN OPEN NOW"
                  : `NEXT RUN ${dayLabel(nextRunTs(now, data?.epoch0, data?.nextWeek)).toUpperCase()} 14:00 UTC`}
              </span>
              <span>LOCKED {data?.coin ? `${tokens(data.totalLocked)} ${data.coin.symbol}` : "OPENS WITH THE COIN"}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
