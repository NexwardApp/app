"use client";
import { useMemo } from "react";
import { C, clamp, light, mix, plate, ramp, seeded, text } from "./draw";
import { useCanvas } from "./useCanvas";
import { CAUSE_NAME_TITLE, MONDAY_1400, WEEK } from "@/lib/config";

const TAU = Math.PI * 2;
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
/** Week time (0 to 1, Monday 14:00 UTC to the next) at which each scene ends. */
const HAND = [0.42, 0.78, 1, 1.42];

/**
 * One week of the vault as a radar dial. `progress` runs from 0 to 4, one unit per step: swaps land and leave their fee,
 * the fees go to the vault, the vault splits, and the Monday run pays one half out and streams the other for seven days.
 */
export function WeekDial({ progress, now, label }: { progress: (t: number, still: boolean) => number; now?: number; label: string }) {
  const swaps = useMemo(() => {
    const r = seeded(29);
    return Array.from({ length: 54 }, (_, i) => ({ at: (i + r() * 0.8) / 54, a: r(), size: 1.5 + r() * 1.5 }));
  }, []);

  const ref = useCanvas(({ ctx, w, h, t, still }) => {
    const p = clamp(progress(t, still), 0, 4);
    const step = Math.min(3, Math.floor(p));
    const f = p - step;
    const hand = step === 0 ? HAND[0] * f : mix(HAND[step - 1], HAND[step], f);
    const plateW = Math.min(170, w * 0.27);
    const plateH = plateW * 0.46;
    const R = Math.min(w / 2 - (w < 560 ? 34 : 48), (h - plateH - 30) / 2 - 36);
    const [cx, cy] = [w / 2, R + 44];
    const dir = (x: number) => x * TAU - Math.PI / 2;
    const on = (x: number, r: number): [number, number] => [cx + Math.cos(dir(x)) * r, cy + Math.sin(dir(x)) * r];

    // Ground rings and hour ticks.
    ctx.strokeStyle = "#1c2430";
    ctx.lineWidth = 1;
    for (const r of [0.3, 0.52, 0.74]) {
      ctx.beginPath();
      ctx.arc(cx, cy, R * r, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 168; i++) {
      const day = (i + 14) % 24 === 0;
      const [x1, y1] = on(i / 168, R);
      const [x2, y2] = on(i / 168, R - (day ? 16 : i % 6 === 4 ? 9 : 5));
      ctx.strokeStyle = day ? "#6b7685" : "#2f3946";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.strokeStyle = C.street;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.stroke();
    // Each name sits at its day's noon; the dial starts at Monday 14:00.
    DAYS.forEach((d, i) => {
      if (!i) return;
      const [x, y] = on((i * 24 - 2) / 168, R + 20);
      text(ctx, d, x, y + 4, { size: 11, color: C.ink3, align: "center" });
    });

    // The sweep and its afterglow.
    const a = dir(hand);
    const sweep = ctx.createConicGradient(a - TAU * 0.16, cx, cy);
    sweep.addColorStop(0, "rgba(255,51,70,0)");
    sweep.addColorStop(0.16, "rgba(255,51,70,.24)");
    sweep.addColorStop(0.1601, "rgba(255,51,70,0)");
    ctx.fillStyle = sweep;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = C.ir;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(...on(hand, R * 0.3));
    ctx.lineTo(...on(hand, R + 6));
    ctx.stroke();

    // Monday 14:00.
    const run = ramp(p, 3, 3.12);
    ctx.fillStyle = run ? C.ir : C.ink2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - R + 14);
    ctx.lineTo(cx - 6, cy - R + 1);
    ctx.lineTo(cx + 6, cy - R + 1);
    ctx.fill();
    text(ctx, "MON 14:00 UTC", cx, cy - R - 12, { size: 11, align: "center", color: run ? C.ir2 : C.ink2 });

    // Swaps: each lands on the rim as the hand passes and leaves its creator fee waiting on the inner ring.
    const vaultR = R * 0.3;
    const collected = (at: number) => {
      // Fees that are waiting go to the vault in step two, the later ones as the Monday run opens.
      const early = at < HAND[0] + 0.02;
      return early ? ramp(p, 1.18 + at * 1.1, 1.5 + at * 1.1) : ramp(p, 2.02 + (at - 0.4) * 0.35, 2.2 + (at - 0.4) * 0.35);
    };
    let inside = 0;
    for (const s of swaps) {
      if (s.at > hand) continue;
      const land = ramp(hand - s.at, 0, 0.035);
      const gone = step === 3 ? ramp(f, 0, 0.2) : 0;
      const [x, y] = on(s.at, mix(R + 34, R - 1, land));
      ctx.globalAlpha = (0.35 + 0.65 * (1 - ramp(hand - s.at, 0.02, 0.4))) * (1 - gone * 0.8);
      light(ctx, x, y, s.size, "#cfd6de", 0.25);
      ctx.globalAlpha = 1;
      if (land < 1) continue;
      const c = collected(s.at);
      inside += c;
      if (c >= 1) continue;
      const settle = ramp(hand - s.at, 0.035, 0.07);
      const [fx, fy] = on(s.at + (still ? 0 : Math.sin(t * 0.8 + s.a * 9) * 0.002), mix(mix(R - 1, R * 0.74, settle), vaultR * 0.6 * s.a, c));
      light(ctx, fx, fy, 2, C.ir, 0.35);
    }
    const full = clamp(inside / swaps.length);

    // The vault in the middle: one body until collect, two halves after it.
    const split = ramp(p, 2.45, 2.8);
    const paid = ramp(p, 3.1, 3.5);
    const gap = split * 9;
    ctx.fillStyle = C.ground;
    ctx.beginPath();
    ctx.arc(cx, cy, vaultR, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = full ? "#7c2833" : C.street;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const bodyR = (vaultR - 8) * Math.sqrt(full);
    if (bodyR > 1) {
      for (const side of [-1, 1]) {
        const left = side < 0;
        const shrink = left ? 1 - paid : 1 - paid * 0.999;
        if (shrink <= 0.002) continue;
        ctx.fillStyle = left || split < 0.02 ? C.ir : mixInk(split);
        ctx.beginPath();
        ctx.arc(cx + side * gap, cy, bodyR * Math.sqrt(shrink), Math.PI / 2, -Math.PI / 2, !left);
        ctx.fill();
      }
    }
    if (split > 0.6 && paid < 0.4) {
      ctx.globalAlpha = ramp(split, 0.6, 1) * (1 - ramp(paid, 0, 0.4));
      text(ctx, "50%", cx - gap - bodyR * 0.42, cy + 5, { size: 14, align: "center", color: "#fff", weight: 600 });
      text(ctx, "50%", cx + gap + bodyR * 0.42, cy + 5, { size: 14, align: "center", color: C.plateInk, weight: 600 });
      ctx.globalAlpha = 1;
    }
    if (full < 0.05) text(ctx, "vault", cx, cy + 4, { size: 12, align: "center", color: C.ink3 });

    // Monday's run: one half goes out at once, the other becomes a seven-day stream around the rim.
    const [ex, ey] = [cx - R * 0.98 - (w < 560 ? 0 : plateW * 0.18), cy + R + 32];
    const lx = cx + R * 0.98 + (w < 560 ? 0 : plateW * 0.18) - plateW;
    const ribbon = (x1: number, y1: number, on1: number, color: string, n: number) => {
      if (on1 <= 0) return;
      for (let i = 0; i < n; i++) {
        const k = still ? i / n : (i / n + t * 0.34) % 1;
        if (k > on1) continue;
        const [mx, my] = [mix(cx, x1, 0.5), mix(cy, y1, 0.12)];
        const x = (1 - k) ** 2 * cx + 2 * k * (1 - k) * mx + k * k * x1;
        const y = (1 - k) ** 2 * cy + 2 * k * (1 - k) * my + k * k * y1;
        light(ctx, x, y, 2.2, color, 0.35);
      }
    };
    const leaving = ramp(p, 3.1, 3.3) * (1 - ramp(p, 3.62, 3.75));
    ctx.globalAlpha = leaving;
    ribbon(ex + plateW / 2, ey, leaving, C.ir, 22);
    ctx.globalAlpha = 1;
    if (p > 3) {
      const open = ramp(p, 3.12, 3.4);
      const spent = hand - 1;
      ctx.lineCap = "butt";
      ctx.lineWidth = 9;
      ctx.strokeStyle = "rgba(232,236,241,.16)";
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.87, dir(0), dir(open));
      ctx.stroke();
      ctx.strokeStyle = C.ink;
      if (open > spent) {
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.87, dir(spent), dir(open));
        ctx.stroke();
      }
      // What the hand has passed has been paid, second by second.
      const [hx, hy] = on(hand, R * 0.87);
      const n = 16;
      for (let i = 0; i < n; i++) {
        const k = still ? i / n : (i / n + t * 0.4) % 1;
        ctx.globalAlpha = ramp(p, 3.3, 3.5) * (1 - k * 0.3);
        light(ctx, mix(hx, lx + plateW / 2, k), mix(hy, ey, k * k), 2, C.ink, 0.3);
      }
      ctx.globalAlpha = 1;
    }
    plate(ctx, ex, ey, plateW, plateH, CAUSE_NAME_TITLE, { lit: ramp(p, 3.3, 3.55), sub: "paid on Monday" });
    plate(ctx, lx, ey, plateW, plateH, "LOCKERS", { lit: ramp(p, 3.45, 3.75), sub: "paid for 7 days" });

    // Where the chain's clock stands in the week right now.
    if (now) {
      const wk = (((now - MONDAY_1400) % WEEK) + WEEK) % WEEK;
      const [nx, ny] = on(wk / WEEK, R + 5);
      light(ctx, nx, ny, 3, "#3ddc97", 0.3);
      const [tx, ty] = on(wk / WEEK, R - 26);
      if (p < 3.1) text(ctx, "now", tx, ty + 4, { size: 11, align: "center", color: "#3ddc97" });
    }
  });
  return <canvas ref={ref} className="absolute inset-0 block h-full w-full" role="img" aria-label={label} />;
}

const mixInk = (k: number) => {
  const c = [
    [255, 232],
    [51, 236],
    [70, 241],
  ].map(([a, b]) => Math.round(mix(a, b, k)));
  return `rgb(${c.join(",")})`;
};
