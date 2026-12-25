"use client";
import { useRef } from "react";
import { C, light, plate, ramp, seeded, text, track, type Track } from "./draw";
import { useCanvas } from "./useCanvas";
import { useNarrow } from "./useNarrow";
import { CAUSE_NAME, CAUSE_NAME_TITLE } from "@/lib/config";
import { bps } from "@/lib/format";

export type Split = { vol: number; fee: number; kept: number; vault: number; half: number };
type Props = { split: Split; feeBps: number; shareBps: number };

/** One drawing of the junction: roads by role, where the gantry stands, where the names go. */
type Plan = {
  w: number;
  h: number;
  feeWidth: number;
  main: Track;
  mainWidth: number;
  fee: Track;
  /** Lanes that leave the fee road, given how wide the vault's one is. */
  kept: Track;
  share: Track;
  cause: Track;
  lockers: Track;
  vault: [number, number, number];
  /** Centre and half length of the gantry over the main road, and whether it lies across a vertical road. */
  gantry: { x: number; y: number; half: number; flat: boolean };
  streets: Track[];
  names: Record<"main" | "gantry" | "fee" | "kept" | "share", [number, number, CanvasTextAlign]>;
  plates: Record<"cause" | "lockers", [number, number, number, number]>;
};

const WIDE = (v: number, k: number): Plan => ({
  w: 880,
  h: 560,
  feeWidth: 38,
  main: track("M-20 118 H900"),
  mainWidth: 58,
  fee: track("M236 126 C330 134 330 262 424 262 H500"),
  // The two lanes together are as wide as the road they leave.
  kept: track(`M500 ${262 - v / 2} H900`),
  share: track(`M500 ${262 + k / 2} C566 ${262 + k / 2} 572 300 572 372`),
  vault: [572, 418, 46],
  cause: track("M612 398 C656 372 656 356 704 356"),
  lockers: track("M612 440 C656 466 656 482 704 482"),
  gantry: { x: 206, y: 118, half: 44, flat: false },
  streets: ["M-20 40 L900 -30", "M-20 210 L160 560", "M60 -20 L210 560", "M380 -20 L330 560", "M-20 400 L520 560", "M-20 330 L430 420", "M640 -20 L690 220 L900 200", "M800 -20 L820 580", "M430 330 L420 560", "M-20 500 L900 540", "M900 420 L760 420"].map(track),
  names: { main: [28, 48, "left"], gantry: [206, 48, "center"], fee: [396, 218, "left"], kept: [620, 214, "left"], share: [548, 344, "right"] },
  plates: { cause: [700, 318, 150, 76], lockers: [700, 444, 150, 76] },
});

const TALL = (v: number, k: number): Plan => ({
  w: 390,
  h: 640,
  feeWidth: 32,
  main: track("M52 -20 V660"),
  mainWidth: 46,
  fee: track("M58 112 C62 176 192 170 192 240 V300"),
  kept: track(`M${192 - v / 2} 300 V660`),
  share: track(`M${192 + k / 2} 300 C${192 + k / 2} 362 292 330 292 382`),
  vault: [292, 422, 40],
  cause: track("M270 456 C256 490 256 500 256 534"),
  lockers: track("M314 456 C334 490 342 500 342 534"),
  gantry: { x: 52, y: 92, half: 36, flat: true },
  streets: ["M-20 40 L410 -10", "M-20 330 L410 230", "M230 -20 L250 200 L410 180", "M330 -20 L340 330", "M-20 480 L410 600", "M110 -20 L120 660", "M410 420 L-20 420", "M220 300 L210 660"].map(track),
  names: { main: [86, 28, "left"], gantry: [98, 88, "left"], fee: [218, 232, "left"], kept: [172, 590, "right"], share: [380, 330, "right"] },
  plates: { cause: [214, 534, 80, 60], lockers: [302, 534, 80, 60] },
});

const amount = (x: number) => (x >= 100 ? x.toLocaleString("en-US", { maximumFractionDigits: 0 }) : x.toLocaleString("en-US", { maximumFractionDigits: x < 1 ? 4 : 2 }));

/** The buildings between the streets, the same on every visit. */
function blocks(w: number, h: number) {
  const r = seeded(11);
  return Array.from({ length: 74 }, () => ({ x: r() * w, y: r() * h, w: 14 + r() * 40, h: 10 + r() * 30, a: (r() - 0.5) * 0.5 }));
}

/**
 * The fee as a road junction seen from above. The fee road and every lane that leaves it are drawn to scale, and the
 * traffic follows the volume set beside it.
 */
export function Interchange({ split, feeBps, shareBps }: Props) {
  const plan = useRef<{ key: string; p: Plan; b: ReturnType<typeof blocks> } | null>(null);
  const tall = useNarrow();

  const ref = useCanvas(({ ctx, w, h, t, still }) => {
    const narrow = tall;
    const key = `${narrow}-${feeBps}-${shareBps}`;
    if (plan.current?.key !== key) {
      const width = narrow ? 32 : 38;
      const v = (width * shareBps) / feeBps;
      const p = (narrow ? TALL : WIDE)(v, width - v);
      plan.current = { key, p, b: blocks(p.w, p.h) };
    }
    const { p, b } = plan.current;
    const vaultWidth = (p.feeWidth * shareBps) / feeBps;
    const s = w / p.w;
    ctx.scale(s, s);
    if (h / s > p.h) ctx.translate(0, (h / s - p.h) / 2);

    ctx.fillStyle = C.block;
    for (const k of b) {
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(k.a);
      ctx.fillRect(0, 0, k.w, k.h);
      ctx.restore();
    }
    const road = (r: Track, width: number, fill: string = C.street) => {
      ctx.lineCap = "butt";
      ctx.strokeStyle = C.ground;
      ctx.lineWidth = width + 8;
      ctx.stroke(r.path);
      ctx.strokeStyle = fill;
      ctx.lineWidth = width;
      ctx.stroke(r.path);
    };
    ctx.strokeStyle = "#19212c";
    for (const st of p.streets) {
      ctx.lineWidth = 5;
      ctx.stroke(st.path);
    }
    road(p.share, vaultWidth, "#5a2430");
    road(p.cause, Math.max(3, vaultWidth / 2), "#5a2430");
    road(p.lockers, Math.max(3, vaultWidth / 2), "#46505e");
    road(p.kept, p.feeWidth - vaultWidth, "#252d39");
    road(p.fee, p.feeWidth);
    road(p.main, p.mainWidth, "#303a48");
    // Lane markings.
    ctx.strokeStyle = "rgba(232,236,241,.22)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([14, 16]);
    ctx.stroke(p.main.path);
    ctx.setLineDash([]);

    // Traffic. One light more for every doubling of the volume, so a busier week looks busier.
    const busy = 5 + Math.log2(1 + split.vol) * 2.6;
    const run = (r: Track, n: number, speed: number, spread: number, size: number, color: string, seed: number, tail = 16) => {
      const rnd = seeded(seed);
      for (let i = 0; i < n; i++) {
        const side = (rnd() - 0.5) * spread;
        const pace = speed * (0.85 + rnd() * 0.3);
        const at = (((i + rnd() * 0.6) / n) * r.len + (still ? 0 : t * pace)) % r.len;
        const [x, y] = r.at(at);
        const [px, py] = r.at(Math.max(0, at - tail));
        const [nx, ny] = [py - y, x - px];
        const l = Math.hypot(nx, ny) || 1;
        const [ox, oy] = [(nx / l) * side, (ny / l) * side];
        const g = ctx.createLinearGradient(px + ox, py + oy, x + ox, y + oy);
        g.addColorStop(0, "transparent");
        g.addColorStop(1, color);
        ctx.strokeStyle = g;
        ctx.lineWidth = size * 1.3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(px + ox, py + oy);
        ctx.lineTo(x + ox, y + oy);
        ctx.stroke();
        light(ctx, x + ox, y + oy, size, color, 0.28, 4);
      }
    };
    run(p.main, busy * 1.5, 120, p.mainWidth - 14, 2, "#cfd6de", 3, 26);
    run(p.fee, busy * 0.62, 76, p.feeWidth - 10, 1.9, C.ir2, 5);
    run(p.kept, busy * 0.5, 76, p.feeWidth - vaultWidth - 8, 1.7, "#8d97a5", 7);
    run(p.share, Math.max(2, busy * 0.24), 62, vaultWidth * 0.4, 2.1, C.ir, 9);
    run(p.cause, Math.max(1, busy * 0.12), 56, 0, 2.1, C.ir, 13);
    run(p.lockers, Math.max(1, busy * 0.12), 56, 0, 2.1, C.ink, 15);

    // The trade program: a gantry over the road whose cameras flash as traffic passes under it.
    const G = p.gantry;
    const flash = still ? 0.5 : Math.pow(Math.max(0, Math.sin(t * 5.2)), 6);
    ctx.save();
    ctx.translate(G.x, G.y);
    if (G.flat) ctx.rotate(Math.PI / 2);
    for (const lane of [-1, 1]) {
      const cone = ctx.createLinearGradient(0, 0, -92, 0);
      cone.addColorStop(0, `rgba(255,51,70,${0.16 + flash * 0.3})`);
      cone.addColorStop(1, "rgba(255,51,70,0)");
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(0, lane * 14 - 2);
      ctx.lineTo(-92, lane * 14 - 15);
      ctx.lineTo(-92, lane * 14 + 15);
      ctx.lineTo(0, lane * 14 + 2);
      ctx.fill();
    }
    ctx.fillStyle = "#4b5768";
    ctx.fillRect(-4, -G.half, 8, G.half * 2);
    ctx.fillStyle = "#6b7685";
    for (const end of [-1, 1]) ctx.fillRect(-7, end * G.half - 5, 14, 10);
    for (const lane of [-1, 1]) {
      ctx.fillStyle = C.ground;
      ctx.fillRect(-9, lane * 14 - 6, 14, 12);
      light(ctx, -6, lane * 14, 2.4, C.ir, 0.35 + flash * 0.5, 6);
    }
    ctx.restore();

    // The vault: a roundabout with two exits.
    const [vx, vy, vr] = p.vault;
    ctx.fillStyle = C.ground;
    ctx.beginPath();
    ctx.arc(vx, vy, vr + 5, 0, 7);
    ctx.fill();
    ctx.strokeStyle = C.street;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(vx, vy, vr - 6, 0, 7);
    ctx.stroke();
    const spin = still ? 0 : t * 0.9;
    for (let i = 0; i < 6; i++) {
      const a = spin + (i / 6) * Math.PI * 2;
      light(ctx, vx + Math.cos(a) * (vr - 6), vy + Math.sin(a) * (vr - 6), 1.9, i % 2 ? C.ir : C.ink, 0.3, 4);
    }
    text(ctx, "Vault", vx, vy + 1, { size: 17, font: '"Barlow Condensed", sans-serif', weight: 600, align: "center" });
    text(ctx, amount(split.vault), vx, vy + 15, { size: 10.5, align: "center", color: C.ir2 });

    // Names and amounts.
    const name = (at: [number, number, CanvasTextAlign], a: string, bText: string, tint: string = C.ink2) => {
      ctx.save();
      ctx.shadowColor = C.ground;
      ctx.shadowBlur = 8;
      for (let i = 0; i < 2; i++) {
        text(ctx, a, at[0], at[1], { size: narrow ? 11.5 : 13, align: at[2] });
        text(ctx, bText, at[0], at[1] + 16, { size: narrow ? 11 : 12, align: at[2], color: tint });
      }
      ctx.restore();
    };
    name(p.names.main, "Swap volume", `${amount(split.vol)} Solana`);
    name(p.names.gantry, "Trade program", "reads every swap");
    name(p.names.fee, `Trade fee ${bps(feeBps)}`, `${amount(split.fee)} Solana`, C.ir2);
    name(p.names.kept, "Trade programs", `${amount(split.kept)} Solana`);
    name(p.names.share, "Creator share", bps(shareBps), C.ir2);

    // Both ends of the vault's road are plates that light up as Solana arrives.
    const glow = (seed: number) => (still ? 1 : 0.78 + 0.22 * ramp(Math.sin(t * 1.7 + seed), -0.2, 1));
    const [ax, ay, aw, ah] = p.plates.cause;
    plate(ctx, ax, ay, aw, ah, CAUSE_NAME_TITLE, { lit: glow(0), sub: narrow ? amount(split.half) : `${amount(split.half)} Solana` });
    const [bx, by, bw, bh] = p.plates.lockers;
    plate(ctx, bx, by, bw, bh, "LOCKERS", { lit: glow(2.4), sub: narrow ? amount(split.half) : `${amount(split.half)} Solana` });
  });

  return (
    <canvas
      ref={ref}
      className="block w-full"
      style={{ aspectRatio: tall ? "390 / 640" : "880 / 560" }}
      role="img"
      aria-label={`Road junction of the fee: of ${amount(split.vol)} Solana traded, ${amount(split.fee)} is the trade fee, ${amount(split.vault)} reaches the vault, and ${CAUSE_NAME} and the lockers get ${amount(split.half)} each`}
    />
  );
}
