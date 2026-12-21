/** One calm line for a request that failed before it was sent. The raw wallet or RPC text never reaches the page. */

// Selectors of the router errors a visitor can meet.
const DEADLINE_PASSED = "5bf6f916"; // UniversalRouter: TransactionDeadlinePassed()
const TOO_LITTLE_RECEIVED = "8b063d73"; // V4Router: V4TooLittleReceived(uint256,uint256)
// Selectors of the vault errors the weekly run can meet.
const TOO_EARLY = "085de625"; // NexwardVault: TooEarly()
const NOT_BOUND = "179435b3"; // NexwardVault: NotBound()

/** Every message, detail and revert payload along the error's cause chain, as one lowercase string. */
function textOf(e: unknown, depth = 0): string {
  if (!e || depth > 6) return "";
  if (typeof e === "string") return e.toLowerCase();
  if (typeof e !== "object") return "";
  const o = e as Record<string, unknown>;
  const own = [o.shortMessage, o.message, o.details, o.data]
    .filter((x): x is string => typeof x === "string")
    .join(" ")
    .toLowerCase();
  const code = typeof o.code === "number" ? ` code ${o.code}` : "";
  const data = typeof o.data === "object" ? textOf(o.data, depth + 1) : "";
  return `${own}${code} ${data} ${textOf(o.cause, depth + 1)}`;
}

export function explain(e: unknown): string {
  const t = textOf(e);
  if (/code 4001\b|user rejected|user denied|rejected the request/.test(t)) return "Cancelled in the wallet.";
  if (t.includes(DEADLINE_PASSED)) return "The request waited too long. Press the button again.";
  if (t.includes(TOO_EARLY) || t.includes("tooearly"))
    return "This week's run has already been sent. The next one opens Monday at 14:00 UTC.";
  if (t.includes(NOT_BOUND) || t.includes("notbound")) return "The weekly run opens once the coin trades.";
  if (t.includes(TOO_LITTLE_RECEIVED)) return "The price moved before this landed. Check the new quote and send again.";
  if (/insufficient funds|insufficient balance|exceeds the balance/.test(t)) return "The wallet does not hold enough Ethereum for this.";
  if (/code 4901\b|chain mismatch|does not match the target chain|another network/.test(t))
    return "The wallet is on another network. Switch to Robinhood Chain and send again.";
  return "This could not be sent. Nothing moved.";
}
