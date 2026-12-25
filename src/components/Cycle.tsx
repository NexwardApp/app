"use client";
import { useMotionValueEvent, useScroll, useSpring } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useSnapshot } from "./Providers";
import { WeekDial } from "./viz/WeekDial";
import { CAUSE_NAME } from "@/lib/config";

const STEPS = [
  ["The swap pays.", "The trade program takes its fee on the Solana side of the swap, in the same instruction."],
  ["Fees reach the vault.", "The coin's fee sharing config names one shareholder: the vault. distribute pays it in lamports, and anyone may call it."],
  ["The vault splits.", "collect counts what arrived since the last split and books it in two halves, one for each side."],
  ["Monday, 14:00 UTC.", `weekly pays ${CAUSE_NAME} and opens a seven-day stream to lockers. The vault takes one run per week, from any wallet.`],
];

const stageLabel = (i: number) => `The vault's week as a dial, step ${i + 1} of 4: ${STEPS[i][0]}`;

/** One step on its own: it plays when it comes into view, rests, and plays again. */
function StepStage({ step }: { step: number }) {
  const { data } = useSnapshot();
  return (
    <div className="relative aspect-[10/11]">
      <WeekDial label={stageLabel(step)} now={data?.time} progress={(t, still) => step + (still ? 0.92 : Math.min(0.98, ((t % 6.5) / 4.5) * 0.98))} />
    </div>
  );
}

/** Pinned sequence on large screens with motion allowed; stacked steps everywhere else. */
export function Cycle() {
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [pinned, setPinned] = useState(false);
  const { data } = useSnapshot();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const eased = useSpring(scrollYProgress, { stiffness: 130, damping: 28, mass: 0.4 });

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)");
    const set = () => setPinned(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  useMotionValueEvent(scrollYProgress, "change", (p) => setStep(Math.min(3, Math.floor(p * 4))));

  if (!pinned) {
    return (
      <section id="cycle" ref={ref} className="section">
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
                  <StepStage step={i} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="cycle" ref={ref} className="relative border-t border-[var(--line)]" style={{ height: "460vh" }}>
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
          <div className="relative" style={{ height: "min(720px, calc(100vh - 108px))" }}>
            <WeekDial label={stageLabel(step)} now={data?.time} progress={() => eased.get() * 4} />
          </div>
        </div>
      </div>
    </section>
  );
}
