import { formatUnits } from "viem";

export const short = (a?: string, n = 4) => (a ? `${a.slice(0, 2 + n)}…${a.slice(-n)}` : "");

export function eth(wei: bigint | undefined, digits = 4): string {
  if (wei === undefined) return "…";
  const v = Number(formatUnits(wei, 18));
  if (v === 0) return "0";
  if (v < 10 ** -digits) return `<${(10 ** -digits).toFixed(digits)}`;
  return v.toLocaleString("en-US", { maximumFractionDigits: digits });
}

export function tokens(wei: bigint | undefined, digits = 0): string {
  if (wei === undefined) return "…";
  const v = Number(formatUnits(wei, 18));
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 })}M`;
  return v.toLocaleString("en-US", { maximumFractionDigits: digits });
}

export const int = (n: number | bigint | undefined) => (n === undefined ? "…" : Number(n).toLocaleString("en-US"));

export const pct = (pips: number | undefined, digits = 2) =>
  pips === undefined ? "…" : `${(pips / 10_000).toFixed(digits)}%`;

/** Basis points as a percentage. */
export const bps = (b: number | undefined, digits = 2) => (b === undefined ? "…" : `${(b / 100).toFixed(digits)}%`);

export function utc(ts: number): string {
  const d = new Date(ts * 1000);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} UTC`;
}

export function dayLabel(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export function countdown(seconds: number): string {
  if (seconds <= 0) return "now";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m` : `${m}m ${seconds % 60}s`;
}
