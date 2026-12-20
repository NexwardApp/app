"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useSnapshot } from "./Providers";
import { loadIndex } from "@/lib/cameras";
import { bps, int } from "@/lib/format";

const never = () => () => {};
// Already seen in this tab, or the visitor asked for less motion.
const skipsIntro = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!sessionStorage.getItem("nx-boot");

/** First-load moment: the real steps the page takes, under three seconds, skippable, off with reduced motion. */
export function Boot() {
  const skip = useSyncExternalStore(never, skipsIntro, () => false);
  const [done, setDone] = useState(false);
  const [total, setTotal] = useState<number>();
  const { data } = useSnapshot();
  useEffect(() => {
    if (skip) return;
    void loadIndex().then((i) => setTotal(i.total));
    const t = setTimeout(() => {
      setDone(true);
      sessionStorage.setItem("nx-boot", "1");
    }, 2600);
    return () => clearTimeout(t);
  }, [skip]);
  if (skip || done) return null;
  const lines = [
    `> load camera nodes · OpenStreetMap · ${total ? int(total) : "…"}`,
    `> read vault · Robinhood Chain · ${data ? "ok" : "…"}`,
    `> trade fee · ${data ? bps(data.hookFeeBps + data.creatorTaxBps) : "…"}`,
    "> map ready",
  ];
  return (
    <button
      className="fixed inset-0 z-[60] flex cursor-pointer items-center justify-center border-0 bg-[var(--ground)] text-left"
      onClick={() => setDone(true)}
      aria-label="Skip intro"
    >
      <div className="mono w-[min(560px,88vw)] text-[14px] leading-7 text-[var(--ink-2)]">
        {lines.map((l, i) => (
          <div key={i} style={{ animation: `fadeIn 300ms ${i * 450}ms both` }}>
            {l}
          </div>
        ))}
        <div className="mt-6 text-[12px] text-[var(--ink-3)]">click to skip</div>
      </div>
      <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}`}</style>
    </button>
  );
}
