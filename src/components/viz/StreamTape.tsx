"use client";
import { useEffect, useRef } from "react";
import { C, NARROW, clamp, light, mix, ramp, seeded, text } from "./draw";
import { useCanvas } from "./useCanvas";
import { WEEK } from "@/lib/config";

type Props = {
  /** Chain time of the last read, when the stream ends and what it pays over the week, in Solana. */
  time: number;
  finish: number;
  week: number;
  /** The visitor's part of everything locked, 0 to 1, and whether it is a preview of an amount being typed. */
  share: number;
  preview: boolean;
};

/** The seven-day stream as a tape that runs out second by second, falling on every lock in proportion to its size. */
export function StreamTape({ time, finish, week, share, preview }: Props) {
  // The chain's clock runs on between two reads.
  const ahead = useRef(0);
  useEffect(() => {
    ahead.current = time - Date.now() / 1000;
  }, [time]);
  const drops = useRef(Array.from({ length: 46 }, ((r) => () => ({ x: r(), at: r(), v: 0.55 + r() * 0.35 }))(seeded(17))));

  const ref = useCanvas(({ ctx, w, h, t, still }) => {
    const now = Date.now() / 1000 + ahead.current;
    const on = finish > now;
    const start = finish - WEEK;
    const done = on ? clamp((now - start) / WEEK) : 0;
    const pad = 20;
    const W = w - pad * 2;
    const [top, tall] = [96, 74];

    text(ctx, on ? "Streamed to lockers this week" : "Seven days, paid by the second", pad, 30, { size: 12.5, color: C.ink2 });
    text(ctx, on ? `${(week * done).toFixed(9)} Solana` : "opens with the next run", pad, 66, { size: 34, font: NARROW, weight: 600 });

    // The tape: one cell per day, one notch per six hours.
    ctx.fillStyle = C.ground;
    ctx.fillRect(pad, top, W, tall);
    if (on) {
      const x = pad + W * done;
      const g = ctx.createLinearGradient(x, 0, pad + W, 0);
      g.addColorStop(0, "#f1f4f7");
      g.addColorStop(1, "#aeb7c2");
      ctx.fillStyle = g;
      ctx.fillRect(x, top, pad + W - x, tall);
      if (share > 0) {
        ctx.fillStyle = C.ir;
        const part = Math.max(2, tall * share);
        ctx.fillRect(x, top + tall - part, pad + W - x, part);
      }
    }
    for (let i = 0; i <= 28; i++) {
      const x = pad + (W * i) / 28;
      const day = i % 4 === 0;
      ctx.strokeStyle = on && i / 28 > done ? "rgba(17,22,30,.35)" : "rgba(232,236,241,.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, day ? top : top + tall - 9);
      ctx.lineTo(x, top + tall);
      ctx.stroke();
      if (day && i < 28) {
        const from = on ? start : 0;
        const label = on ? new Date((from + (i / 28) * WEEK) * 1000).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }) : `Day ${i / 4 + 1}`;
        const passed = i / 28 < done;
        text(ctx, W / 7 < 52 ? label.replace("Day ", "") : label, x + 7, top + 18, { size: 11, color: on && !passed ? C.plateInk : C.ink3 });
      }
    }
    ctx.strokeStyle = C.street;
    ctx.strokeRect(pad, top, W, tall);

    // Everything locked, the visitor's part first.
    const base = h - 62;
    const mine = share > 0 ? Math.max(3, W * share) : 0;
    ctx.fillStyle = "#222b37";
    ctx.fillRect(pad, base, W, 20);
    ctx.fillStyle = C.ir;
    ctx.fillRect(pad, base, mine, 20);
    ctx.strokeStyle = C.ground;
    for (let i = 1; i < 40; i++) {
      const x = pad + (W * i) / 40;
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.lineTo(x, base + 20);
      ctx.stroke();
    }

    // Each second falls from the tape's edge on all locks at once.
    const edge = pad + W * done;
    if (on) {
      for (const d of drops.current) {
        const k = still ? d.at : (d.at + t * d.v * 0.5) % 1;
        const fall = ramp(k, 0, 1);
        const target = pad + d.x * W;
        const x = mix(edge, target, Math.pow(fall, 1.2));
        const y = mix(top + tall, base, k * k * 0.75 + k * 0.25);
        ctx.globalAlpha = Math.min(1, k * 5) * (1 - ramp(k, 0.94, 1));
        light(ctx, x, y, 1.8, target - pad <= mine ? C.ir : "#cfd6de", 0.28);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = C.ir;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(edge, top - 8);
      ctx.lineTo(edge, top + tall + 8);
      ctx.stroke();
      light(ctx, edge, top - 8, 3, C.ir, 0.4);
    }
    text(ctx, share > 0 ? `${preview ? "after locking" : "your lock"} ${(share * 100).toFixed(share < 0.001 ? 4 : 2)}%` : "every lock, by size", pad, base + 40, { size: 12, color: share > 0 ? C.ir2 : C.ink2 });
    if (share > 0) text(ctx, on ? `${(week * share).toFixed(6)} Solana a week` : "", pad + W, base + 40, { size: 12, align: "right", color: C.ink2 });
  });
  return <canvas ref={ref} className="block h-[330px] w-full" role="img" aria-label="The week's stream to lockers as a tape of seven days, and how it falls on every lock by size" />;
}
