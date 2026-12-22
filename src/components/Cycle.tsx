"use client";
import { useEffect, useRef, useState } from "react";
import { CAUSE_NAME } from "@/lib/config";

const STEPS = [
  ["The swap pays.", "The trade program takes its fee on the Solana side of the swap, in the same instruction."],
  ["Fees reach the vault.", "The coin's fee sharing config names one shareholder: the vault. distribute pays it in lamports, and anyone may call it."],
  ["The vault splits.", "collect counts what arrived since the last split and books it in two halves, one for each side."],
  ["Monday, 14:00 UTC.", `weekly pays ${CAUSE_NAME} and opens a seven-day stream to lockers. The vault takes one run per week, from any wallet.`],
];

function Stage({ step }: { step: number }) {
  const lit = (i: number) => (i <= step ? "#ff3346" : "rgba(232,236,241,.18)");
  const dash = (i: number) => (step >= i ? "flow-dash" : "");
  const box = (x: number, y: number, t: string, i: number) => (
    <g>
      <rect x={x} y={y} width="150" height="56" rx="2" fill="#0f141c" stroke={lit(i)} strokeWidth={i === step ? 1.6 : 1} />
      <text x={x + 14} y={y + 34} fill={i <= step ? "#e8ecf1" : "#6b7685"} fontSize="15" fontFamily="var(--font-mono)">
        {t}
      </text>
    </g>
  );
  return (
    <svg viewBox="0 0 560 360" className="w-full" role="img" aria-label={`Step ${step + 1} of 4`}>
      {box(20, 30, "swap", 0)}
      {box(205, 30, "creator fee", 0)}
      {box(390, 30, "fee sharing", 1)}
      {box(205, 150, "vault collect", 2)}
      {box(20, 270, `→ ${CAUSE_NAME.replace("the ", "")}`, 3)}
      {box(205, 270, "weekly", 3)}
      {box(390, 270, "locker stream", 3)}
      <line x1="170" y1="58" x2="205" y2="58" stroke={lit(0)} strokeWidth="1.4" className={dash(0)} />
      <line x1="355" y1="58" x2="390" y2="58" stroke={lit(1)} strokeWidth="1.4" className={dash(1)} />
      <path d="M465 86 V 178 H 355" fill="none" stroke={lit(2)} strokeWidth="1.4" className={dash(2)} />
      <line x1="280" y1="206" x2="280" y2="270" stroke={lit(3)} strokeWidth="1.4" className={dash(3)} />
      <line x1="205" y1="298" x2="170" y2="298" stroke={lit(3)} strokeWidth="1.4" className={dash(3)} />
      <line x1="355" y1="298" x2="390" y2="298" stroke={lit(3)} strokeWidth="1.4" className={dash(3)} />
    </svg>
  );
}

/** Pinned sequence on large screens with motion allowed; stacked steps everywhere else. */
export function Cycle() {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)");
    const set = () => setPinned(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  useEffect(() => {
    if (!pinned) return;
    const on = () => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
      setStep(Math.min(3, Math.floor(p * 4)));
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [pinned]);

  if (!pinned) {
    return (
      <section id="cycle" className="section">
        <div className="wrap">
          <div className="idx mb-5">04 / 10 · The cycle</div>
          <h2 className="display h-sec max-w-[14ch]">From a swap to a Monday payout.</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {STEPS.map(([t, d], i) => (
              <div key={t} className="panel p-5">
                <div className="mono text-[12px] text-[var(--ir-2)]">0{i + 1} / 04</div>
                <h3 className="display mt-2 text-[34px]">{t}</h3>
                <p className="mt-2 text-[var(--ink-2)]">{d}</p>
                <div className="mt-4">
                  <Stage step={i} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="cycle" ref={ref} className="relative border-t border-[var(--line)]" style={{ height: "340vh" }}>
      <div className="sticky top-[68px] flex h-[calc(100vh-68px)] items-center">
        <div className="wrap grid w-full grid-cols-[5fr_7fr] items-center gap-14">
          <div>
            <div className="idx mb-5">04 / 10 · The cycle</div>
            <h2 className="display h-sec">From a swap to a Monday payout.</h2>
            <div className="mt-10 grid gap-1">
              {STEPS.map(([t, d], i) => (
                <div
                  key={t}
                  className="border-l-2 py-3 pl-5 transition-colors duration-300"
                  style={{ borderColor: i === step ? "var(--ir)" : "var(--line)", opacity: i === step ? 1 : 0.45 }}
                >
                  <div className="mono text-[12px] text-[var(--ink-2)]">0{i + 1} / 04</div>
                  <div className="display mt-1 text-[30px]">{t}</div>
                  {i === step ? <p className="mt-1 max-w-[30rem] text-[var(--ink-2)]">{d}</p> : null}
                </div>
              ))}
            </div>
          </div>
          <div className="panel p-6">
            <Stage step={step} />
          </div>
        </div>
      </div>
    </section>
  );
}
