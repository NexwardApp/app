import idl from "@/idl/nexward.json";
import { PROGRAM } from "./config";

/** One calm line for a request that was not sent. The raw wallet or RPC text never reaches the page. */
const LINES: Record<string, string> = {
  TooEarly: "This week's run has already been sent. The next one opens Monday at 14:00 UTC.",
  NotBound: "The weekly run opens once the coin trades.",
  StillLocked: "The seven days are not over yet.",
  TooMuch: "That is more than this wallet has locked.",
};
const code = (name: string) => idl.errors.find((e) => e.name === name)?.code;

/** Every message and log along the error's cause chain, as one lowercase string. */
function textOf(e: unknown, depth = 0): string {
  if (!e || depth > 6) return "";
  if (typeof e !== "object") return String(e).toLowerCase();
  const o = e as Record<string, unknown>;
  const logs = Array.isArray(o.logs) ? o.logs.join(" ") : "";
  const number = typeof o.code === "number" ? ` code ${o.code}` : "";
  return `${String(o.message ?? "")} ${logs}${number} ${textOf(o.cause, depth + 1)}`.toLowerCase();
}

export function explain(e: unknown): string {
  const t = textOf(e);
  if (/code 4001\b|user rejected|user denied|rejected the request|request rejected|user declined/.test(t)) return "Cancelled in the wallet.";
  // The launch's programs number their errors from the same start, so the failing program has to be ours.
  const own = t.includes(`program ${PROGRAM} failed`.toLowerCase());
  for (const [name, line] of Object.entries(LINES)) {
    if (own && t.includes(`error number: ${code(name)}`)) return line;
  }
  if (/slippage|toolittlesolreceived|toomuchsolrequired|exceededslippage|toolittlequote/.test(t))
    return "The price moved before this landed. Check the new quote and send again.";
  if (/insufficient lamports|insufficient funds|no record of a prior credit|debit an account/.test(t))
    return "The wallet does not hold enough Solana for this.";
  if (/blockhash not found|block height exceeded/.test(t)) return "The request waited too long. Press the button again.";
  if (t.includes("nothing to send")) return "Too little is waiting to move yet.";
  return "This could not be sent. Nothing moved.";
}
