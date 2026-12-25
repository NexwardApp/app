"use client";
import { useState } from "react";
import type { Coin, Opening } from "@/lib/chain";
import { useNarrow } from "./useNarrow";

const PAD = { l: 18, r: 18, t: 46, b: 52 };

type Shape = {
  /** Solana added to the market, from the left edge to the right one, and where the market stands now. */
  from: number;
  to: number;
  now: number | undefined;
  price: (x: number) => number;
  /** Whole coins bought since the left edge of the curve. */
  bought: (x: number) => number;
};

/** The launch's constant-product curve: coins × Solana stays the same, so the price climbs with the square of the Solana. */
function curveShape(o: Opening, reserves?: Coin["reserves"]): Shape {
  const t0 = Number(o.tokens) / 1e6;
  const q0 = Number(o.quote) / 1e9;
  const k = t0 * q0;
  const to = k / (t0 - Number(o.forSale) / 1e6) - q0;
  return {
    from: 0,
    to,
    now: reserves ? Math.min(to, Math.max(0, Number(reserves.quote) / 1e9 - q0)) : undefined,
    price: (x) => (q0 + x) ** 2 / k,
    bought: (x) => t0 - k / (q0 + x),
  };
}

/** The pool around its present price: the same rule, on the pool's own reserves. */
function poolShape(r: NonNullable<Coin["reserves"]>): Shape {
  const t = Number(r.tokens) / 1e6;
  const q = Number(r.quote) / 1e9;
  const k = t * q;
  return { from: -q * 0.4, to: q * 0.8, now: 0, price: (x) => (q + x) ** 2 / k, bought: (x) => t - k / (q + x) };
}

const num = (x: number, d = 3) => x.toLocaleString("en-US", { maximumFractionDigits: d });
const coins = (x: number) => (Math.abs(x) >= 1e6 ? `${num(x / 1e6, 1)}M` : num(x, 0));

/** The market's price curve as a survey profile. The light is where it trades now; the slider walks along it. */
export function PriceCurve({ opening, coin }: { opening: Opening; coin: Coin | null }) {
  const narrow = useNarrow();
  const [W, H] = narrow ? [380, 330] : [760, 480];
  const pool = !!coin?.graduated && !!coin.reserves;
  const s = pool ? poolShape(coin!.reserves!) : curveShape(opening, coin?.reserves);
  const [walk, setWalk] = useState<number | null>(null);
  const at = walk === null ? (s.now ?? s.to * 0.35) : s.from + (s.to - s.from) * walk;

  const top = s.price(s.to);
  const X = (x: number) => PAD.l + ((x - s.from) / (s.to - s.from)) * (W - PAD.l - PAD.r);
  const Y = (p: number) => H - PAD.b - (p / top) * (H - PAD.t - PAD.b);
  const line = (end: number, scale = 1) =>
    Array.from({ length: 73 }, (_, i) => {
      const x = s.from + ((end - s.from) * i) / 72;
      return `${i ? "L" : "M"}${X(x).toFixed(1)} ${Y(s.price(x) * scale).toFixed(1)}`;
    }).join(" ");
  const [ax, ay] = [X(at), Y(s.price(at))];
  const flip = ax > W * 0.62;
  const sym = coin?.symbol ?? "coins";

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full touch-pan-y" role="img" aria-label={`Price curve: at ${num(at)} Solana in the market one million coins cost ${num(s.price(at) * 1e6)} Solana`}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          setWalk(Math.min(1, Math.max(0, (((e.clientX - r.left) / r.width) * W - PAD.l) / (W - PAD.l - PAD.r))));
        }}
        onPointerLeave={(e) => e.pointerType === "mouse" && setWalk(null)}
      >
        <defs>
          <linearGradient id="px-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff3346" stopOpacity=".34" />
            <stop offset="1" stopColor="#ff3346" stopOpacity=".02" />
          </linearGradient>
          <clipPath id="px-done">
            <rect x="0" y="0" width={ax} height={H} />
          </clipPath>
        </defs>
        {/* Contour lines under the profile, as on a survey sheet. */}
        {Array.from({ length: 11 }, (_, i) => (
          <path key={i} d={line(s.to, (i + 1) / 12)} fill="none" stroke={i % 4 === 3 ? "#253040" : "#1a222d"} strokeWidth="1" />
        ))}
        {(narrow ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map((q) => {
          const x = s.from + (s.to - s.from) * q;
          return (
            <g key={q}>
              <line x1={X(x)} x2={X(x)} y1={H - PAD.b} y2={H - PAD.b + 6} stroke="#6b7685" />
              <text x={X(x)} y={H - PAD.b + 24} textAnchor={q === 0 ? "start" : q === 1 ? "end" : "middle"} fill="#6b7685" fontFamily="var(--font-mono)" fontSize="12">
                {pool && x > 0 ? "+" : ""}
                {num(x, Math.abs(s.to) < 5 ? 3 : 1)}
              </text>
            </g>
          );
        })}
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="#2a3340" />
        <path d={`${line(s.to)} L${X(s.to)} ${H - PAD.b} L${X(s.from)} ${H - PAD.b} Z`} fill="url(#px-fill)" clipPath="url(#px-done)" />
        <path d={line(s.to)} fill="none" stroke="#3a4655" strokeWidth="2.5" />
        <path d={line(s.to)} fill="none" stroke="#ff3346" strokeWidth="2.5" clipPath="url(#px-done)" />
        {!pool ? (
          <g>
            <line x1={X(s.to)} x2={X(s.to)} y1={Y(top)} y2={H - PAD.b} stroke="#3a4655" strokeDasharray="3 5" />
            <text x={X(s.to) - 10} y={Y(top) - 12} textAnchor="end" fill="#a7b0bc" fontFamily="var(--font-mono)" fontSize="12">
              the AMM pool opens here
            </text>
          </g>
        ) : null}
        <line x1={ax} x2={ax} y1={ay} y2={H - PAD.b} stroke="#ff6b78" strokeDasharray="2 4" />
        {s.now !== undefined ? (
          <g transform={`translate(${X(s.now)} ${Y(s.price(s.now))})`}>
            <circle r="9" fill="#ff3346" opacity=".5" style={{ animation: "halo 2.4s ease-out infinite" }} />
            <circle r="5" fill="#ff3346" stroke="#ffd0d4" strokeWidth="1.2" />
          </g>
        ) : null}
        <circle cx={ax} cy={ay} r="4" fill="#e8ecf1" />
        <g transform={`translate(${ax + (flip ? -14 : 14)} ${Math.max(PAD.t + 34, ay - 24)})`} textAnchor={flip ? "end" : "start"} style={{ paintOrder: "stroke" }} stroke="#0f141c" strokeWidth="5" strokeLinejoin="round">
          <text fill="#e8ecf1" fontFamily="var(--font-display)" fontWeight="600" fontSize="30">
            {num(s.price(at) * 1e6, 6)} Solana
          </text>
          <text y="19" fill="#a7b0bc" fontFamily="var(--font-mono)" fontSize="12.5">
            per million {sym}
          </text>
        </g>
      </svg>
      <div className="grid gap-1 border-t border-[var(--line)] px-5 pb-5 pt-4">
        <label className="grid gap-1">
          <span className="mono flex flex-wrap justify-between gap-x-4 text-[13px] text-[var(--ink-2)]">
            <span>{pool ? "Solana traded from here" : "Solana in the curve"}</span>
            <span className="text-[var(--ink)]">
              {num(at, 4)} · {coins(s.bought(at))} {sym} {pool ? "out" : "sold"}
            </span>
          </span>
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(((at - s.from) / (s.to - s.from)) * 1000)}
            aria-valuetext={`${num(at, 4)} Solana, ${num(s.price(at) * 1e6, 6)} Solana per million coins`}
            onChange={(e) => setWalk(+e.target.value / 1000)}
            onBlur={() => setWalk(null)}
            className="slider"
          />
        </label>
        <p className="mono text-[12px] leading-6 text-[var(--ink-3)]">coins × Solana = constant · price = Solana ÷ coins</p>
      </div>
    </div>
  );
}
