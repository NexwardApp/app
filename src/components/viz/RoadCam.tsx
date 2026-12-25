"use client";
import { useRef } from "react";
import { C, clamp, light, mix, plate, ramp, seeded, text } from "./draw";
import { useCanvas } from "./useCanvas";
import type { SwapRow } from "@/lib/chain";
import { sol, tokens } from "@/lib/format";

type Ctx = CanvasRenderingContext2D;
/** Seconds each swap spends on the road, and the part of its drive at which its plate is read. */
const DRIVE = 4.4;
const READ = 0.5;

/** A car in infrared. A buy drives in with its headlights on; a sell drives off, tail lights lit. */
function car(ctx: Ctx, x: number, y: number, w: number, buy: boolean, label: string, sub: string, flash: number) {
  const h = w * 0.74;
  const top = y - h;
  const px = (a: number) => x + a * w;
  const py = (a: number) => top + a * h;
  // Light on the asphalt in front of the car.
  const pool = ctx.createRadialGradient(x, y + h * 0.1, 0, x, y + h * 0.1, w * 0.95);
  pool.addColorStop(0, buy ? "rgba(223,228,234,.22)" : "rgba(255,51,70,.2)");
  pool.addColorStop(1, "transparent");
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.08, w * 0.95, h * 0.24, 0, 0, 7);
  ctx.fill();

  const shape = (pts: [number, number][], fill: string, edge?: string) => {
    ctx.beginPath();
    pts.forEach(([a, b], i) => (i ? ctx.lineTo(px(a), py(b)) : ctx.moveTo(px(a), py(b))));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = Math.max(0.6, w * 0.006);
      ctx.stroke();
    }
  };
  const tone = (a: number) => {
    const v = clamp(a + flash * 0.35);
    return `rgb(${Math.round(mix(14, 150, v))},${Math.round(mix(19, 160, v))},${Math.round(mix(26, 172, v))})`;
  };
  // Tyres, cabin, glass, shoulders, bumper.
  for (const side of [-1, 1]) shape([[side * 0.46, 0.8], [side * 0.33, 0.8], [side * 0.33, 1], [side * 0.46, 1]], "#06080b");
  shape([[-0.3, 0], [0.3, 0], [0.42, 0.36], [-0.42, 0.36]], tone(0.12), tone(0.4));
  shape([[-0.27, 0.05], [0.27, 0.05], [0.37, 0.34], [-0.37, 0.34]], tone(0.03), tone(0.26));
  for (const side of [-1, 1]) shape([[side * 0.42, 0.24], [side * 0.54, 0.24], [side * 0.54, 0.35], [side * 0.43, 0.35]], tone(0.14), tone(0.3));
  shape([[-0.42, 0.36], [0.42, 0.36], [0.5, 0.52], [0.5, 0.84], [-0.5, 0.84], [-0.5, 0.52]], tone(0.16), tone(0.42));
  shape([[-0.5, 0.7], [0.5, 0.7], [0.48, 0.92], [-0.48, 0.92]], tone(0.1), tone(0.3));
  if (buy) for (let i = 0; i < 3; i++) shape([[-0.22, 0.5 + i * 0.045], [0.22, 0.5 + i * 0.045], [0.22, 0.52 + i * 0.045], [-0.22, 0.52 + i * 0.045]], tone(0.03));

  for (const side of [-1, 1]) {
    const lx = px(side * 0.385);
    const ly = py(0.575);
    if (buy) {
      ctx.fillStyle = "#f4f6f8";
      ctx.beginPath();
      ctx.ellipse(lx, ly, w * 0.075, w * 0.036, 0, 0, 7);
      ctx.fill();
      light(ctx, lx, ly, w * 0.022, "#ffffff", 0.75, 11);
    } else {
      ctx.fillStyle = C.ir;
      ctx.beginPath();
      ctx.roundRect(lx - w * 0.08, ly - w * 0.028, w * 0.16, w * 0.056, w * 0.012);
      ctx.fill();
      light(ctx, lx, ly, w * 0.018, C.ir, 0.55, 10);
    }
  }
  const pw = w * 0.42;
  plate(ctx, x - pw / 2, py(0.66), pw, pw * 0.46, label, { lit: clamp(0.35 + flash), sub: w > 170 ? sub : undefined, color: buy ? undefined : "#a3121f" });
}

/** The coin's last swaps, each driven past a camera that reads its plate. `onRead` names the row being read. */
export function RoadCam({ rows, symbol, onRead }: { rows: SwapRow[]; symbol: string; onRead: (tx: string | null) => void }) {
  const told = useRef<string | null>(null);
  const ref = useCanvas(({ ctx, w, h, t, still }) => {
    const [vx, vy] = [w * 0.5, h * 0.27];
    const floor = h * 1.02;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#080a0e");
    sky.addColorStop(0.27, "#111824");
    sky.addColorStop(0.2701, "#0c1017");
    sky.addColorStop(1, "#0b0e13");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // The town at the end of the road.
    const r = seeded(5);
    for (let i = 0; i < 46; i++) {
      const bw = 10 + r() * 34;
      const bh = 6 + r() * r() * h * 0.17;
      const x = r() * w;
      const tone = r() * 9;
      ctx.fillStyle = `rgb(${17 + tone},${23 + tone},${32 + tone})`;
      ctx.fillRect(x, vy - bh, bw, bh);
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = `rgba(200,208,218,${0.08 + r() * 0.3})`;
        ctx.fillRect(x + 3 + r() * (bw - 6), vy - 2 - r() * (bh - 3), 1.4, 1.4);
      }
    }
    // The road, its edges and its lane marks.
    const half = w * 0.62;
    ctx.fillStyle = "#141a23";
    ctx.beginPath();
    ctx.moveTo(vx - 5, vy);
    ctx.lineTo(vx + 5, vy);
    ctx.lineTo(vx + half, floor);
    ctx.lineTo(vx - half, floor);
    ctx.fill();
    ctx.strokeStyle = "rgba(232,236,241,.32)";
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(vx + side * 5, vy);
      ctx.lineTo(vx + side * half * 0.94, floor);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(232,236,241,.5)";
    for (let i = 1; i < 12; i++) {
      const near = (k: number) => 1 / (1 + k * 0.85);
      const [a, b] = [near(i - 0.55), near(i - 0.95)];
      const [y1, y2] = [mix(vy, floor, a), mix(vy, floor, b)];
      ctx.beginPath();
      ctx.moveTo(vx - 5 * a, y1);
      ctx.lineTo(vx + 5 * a, y1);
      ctx.lineTo(vx + 6 * b, y2);
      ctx.lineTo(vx - 6 * b, y2);
      ctx.fill();
    }

    let reading: string | null = null;
    if (rows.length) {
      const n = still ? 0 : Math.floor(t / DRIVE) % rows.length;
      const u = still ? READ + 0.04 : (t / DRIVE) % 1;
      const row = rows[n];
      // How close the car is: it slows down under the camera, in either direction.
      const drive = row.buy ? u : 1 - u;
      const close = drive < READ ? mix(0.04, 0.6, Math.pow(drive / READ, 2.1)) : mix(0.6, 1.9, Math.pow((drive - READ) / (1 - READ), 2.6));
      const flash = ramp(u, READ - 0.02, READ + 0.01) * (1 - ramp(u, READ + 0.03, READ + 0.26));
      const lane = row.buy ? -1 : 1;
      const cw = Math.min(w * 0.46, h * 0.86) * close;
      const cy = mix(vy, floor, clamp(close * 1.28, 0, 2));
      const cx = vx + lane * half * 0.43 * close * 1.1;
      car(ctx, cx, cy, cw, row.buy, row.buy ? "BUY" : "SELL", sol(row.sol, 4), clamp(flash + ramp(u, READ - 0.2, READ) * 0.35 * (1 - ramp(u, READ + 0.2, READ + 0.4))));

      // The camera locks on the plate.
      const lock = ramp(u, READ - 0.2, READ - 0.02) * (1 - ramp(u, READ + 0.24, READ + 0.32));
      if (lock > 0) {
        const pw = cw * 0.42;
        const grow = mix(60, 12, lock);
        const [x1, y1, x2, y2] = [cx - pw / 2 - grow, cy - cw * 0.74 * 0.34 - grow, cx + pw / 2 + grow, cy - cw * 0.74 * 0.34 + pw * 0.46 + grow];
        ctx.strokeStyle = C.ir;
        ctx.lineWidth = 2;
        ctx.globalAlpha = lock;
        const c = 16;
        for (const [x, y, sx, sy] of [[x1, y1, 1, 1], [x2, y1, -1, 1], [x1, y2, 1, -1], [x2, y2, -1, -1]]) {
          ctx.beginPath();
          ctx.moveTo(x + sx * c, y);
          ctx.lineTo(x, y);
          ctx.lineTo(x, y + sy * c);
          ctx.stroke();
        }
        if (u > READ) text(ctx, `${tokens(row.tokens)} ${symbol}`, (x1 + x2) / 2, y1 - 10, { size: 12, align: "center", color: C.ir2 });
        ctx.globalAlpha = 1;
      }
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,51,70,${flash * 0.1})`;
        ctx.fillRect(0, 0, w, h);
      }
      if (u > READ) reading = row.tx;
    }
    if (told.current !== reading && (reading || !rows.length)) {
      told.current = reading;
      onRead(reading);
    }
    // The gantry the camera hangs from, and the frame's corner marks.
    ctx.strokeStyle = "rgba(232,236,241,.35)";
    ctx.lineWidth = 1.2;
    for (const [x, y, sx, sy] of [[14, 14, 1, 1], [w - 14, 14, -1, 1], [14, h - 14, 1, -1], [w - 14, h - 14, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(x + sx * 18, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + sy * 18);
      ctx.stroke();
    }
  });
  return <canvas ref={ref} className="block w-full" style={{ aspectRatio: "16 / 10" }} role="img" aria-label="The coin's latest swaps as cars passing a plate reader: buys drive in, sells drive off, and each plate carries the amount" />;
}
