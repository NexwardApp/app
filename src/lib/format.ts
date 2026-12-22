import { COIN_DECIMALS, SOL_DECIMALS } from "./config";

export const short = (a?: string, n = 4) => (a ? `${a.slice(0, n)}…${a.slice(-n)}` : "");

/** An amount in base units as an exact decimal, and back. Digits past the last decimal are dropped. */
export function toDecimal(units: bigint, decimals: number): string {
  const s = units.toString().padStart(decimals + 1, "0");
  return `${s.slice(0, -decimals)}.${s.slice(-decimals)}`.replace(/\.?0+$/, "");
}
export function toUnits(text: string, decimals: number): bigint {
  const m = /^(\d*)(?:\.(\d*))?$/.exec(text);
  if (!m) return 0n;
  return BigInt((m[1] || "0") + (m[2] ?? "").slice(0, decimals).padEnd(decimals, "0"));
}

export function sol(lamports: bigint | undefined, digits = 4): string {
  if (lamports === undefined) return "…";
  const v = Number(lamports) / 10 ** SOL_DECIMALS;
  if (v === 0) return "0";
  if (v < 10 ** -digits) return `<${(10 ** -digits).toFixed(digits)}`;
  return v.toLocaleString("en-US", { maximumFractionDigits: digits });
}

export function tokens(units: bigint | undefined, digits = 0): string {
  if (units === undefined) return "…";
  const v = Number(units) / 10 ** COIN_DECIMALS;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 })}M`;
  return v.toLocaleString("en-US", { maximumFractionDigits: digits });
}

export const int = (n: number | bigint | undefined) => (n === undefined ? "…" : Number(n).toLocaleString("en-US"));

/** Basis points as a percentage. */
export const bps = (b: number | undefined, digits = 2) => (b === undefined ? "…" : `${(b / 100).toFixed(digits)}%`);

export const priceLabel = (solana: number | undefined) => (solana === undefined ? "…" : `${solana.toExponential(3)} Solana`);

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
