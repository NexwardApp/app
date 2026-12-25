/** The Night Survey palette and the marks every drawing on the page shares. */
export const C = {
  ground: "#0a0d12",
  ground2: "#0e1219",
  block: "#10161f",
  casing: "#141b25",
  street: "#2a3340",
  ink: "#e8ecf1",
  ink2: "#a7b0bc",
  ink3: "#6b7685",
  ir: "#ff3346",
  ir2: "#ff6b78",
  plate: "#dfe4ea",
  plateInk: "#11161e",
};
export const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';
export const NARROW = '"Barlow Condensed", "Arial Narrow", sans-serif';

type Ctx = CanvasRenderingContext2D;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smooth progress of x from a to b. */
export const ramp = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** The same pseudo-random numbers on every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function text(ctx: Ctx, s: string, x: number, y: number, o: { size?: number; color?: string; font?: string; weight?: number; align?: CanvasTextAlign } = {}) {
  ctx.font = `${o.weight ?? 400} ${o.size ?? 12}px ${o.font ?? MONO}`;
  ctx.fillStyle = o.color ?? C.ink;
  ctx.textAlign = o.align ?? "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(s, x, y);
}

/** A point of light with its halo. */
export function light(ctx: Ctx, x: number, y: number, r: number, color: string, glow = 0.3, reach = 4.5) {
  if (glow > 0) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * reach);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.globalAlpha *= glow;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * reach, 0, 7);
    ctx.fill();
    ctx.globalAlpha /= glow;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
}

/** A number plate: retroreflective sheeting, a pressed rim and two bolts. `lit` is how much infrared it returns. */
export function plate(ctx: Ctx, x: number, y: number, w: number, h: number, label: string, o: { lit?: number; sub?: string; color?: string } = {}) {
  const lit = o.lit ?? 1;
  ctx.save();
  if (lit > 0.5) {
    ctx.shadowColor = "rgba(223,228,234,.35)";
    ctx.shadowBlur = 18 * (lit - 0.5) * 2;
  }
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, lerpColor("#39424f", "#f1f4f7", lit));
  g.addColorStop(1, lerpColor("#2a323d", "#c4cbd4", lit));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(5, h * 0.12));
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = `rgba(17,22,30,${0.25 + lit * 0.25})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 2.5, y + 2.5, w - 5, h - 5, Math.min(4, h * 0.09));
  ctx.stroke();
  ctx.fillStyle = "rgba(17,22,30,.45)";
  for (const bx of [x + h * 0.2, x + w - h * 0.2]) {
    ctx.beginPath();
    ctx.arc(bx, y + h * 0.17, Math.max(1, h * 0.035), 0, 7);
    ctx.fill();
  }
  const ink = o.color ?? C.plateInk;
  let size = h * (o.sub ? 0.46 : 0.6);
  ctx.font = `600 ${size}px ${NARROW}`;
  size *= Math.min(1, (w - 16) / ctx.measureText(label).width);
  text(ctx, label, x + w / 2, y + h * (o.sub ? 0.6 : 0.71), { size, font: NARROW, weight: 600, align: "center", color: ink });
  if (!o.sub) return;
  let small = Math.max(9, h * 0.17);
  ctx.font = `400 ${small}px ${MONO}`;
  small *= Math.min(1, (w - 14) / ctx.measureText(o.sub).width);
  text(ctx, o.sub, x + w / 2, y + h * 0.86, { size: small, align: "center", color: ink });
}

function lerpColor(a: string, b: string, t: number) {
  const n = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  return `rgb(${[1, 3, 5].map((i) => Math.round(mix(n(a, i), n(b, i), clamp(t)))).join(",")})`;
}

/** A drawn line walked by distance: where a light at `s` pixels along it is. */
export type Track = { d: string; path: Path2D; len: number; at: (s: number) => [number, number] };
export function track(d: string): Track {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", d);
  const len = p.getTotalLength();
  const n = Math.max(2, Math.ceil(len / 4));
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const q = p.getPointAtLength((i / n) * len);
    return [q.x, q.y] as [number, number];
  });
  return {
    d,
    len,
    path: new Path2D(d),
    at: (s) => {
      const k = clamp(s / len) * n;
      const i = Math.min(n - 1, Math.floor(k));
      return [mix(pts[i][0], pts[i + 1][0], k - i), mix(pts[i][1], pts[i + 1][1], k - i)];
    },
  };
}
