"use client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { encodeAbiParameters, encodePacked, formatUnits, parseUnits } from "viem";
import { useAccount, useBalance, useReadContracts } from "wagmi";
import { NoWalletHint, WalletButton } from "./WalletButton";
import { useSnapshot } from "./Providers";
import { useDeviceNow } from "./useNow";
import { useSend } from "./useSend";
import { client, TOKEN_ABI, type PoolKey } from "@/lib/chain";
import { CHAIN_ID, D, explorerTx } from "@/lib/config";
import { bps, eth, tokens } from "@/lib/format";

const KEY_T = {
  type: "tuple",
  components: [
    { name: "currency0", type: "address" },
    { name: "currency1", type: "address" },
    { name: "fee", type: "uint24" },
    { name: "tickSpacing", type: "int24" },
    { name: "hooks", type: "address" },
  ],
} as const;

const QUOTER_ABI = [
  {
    type: "function",
    name: "quoteExactInputSingle",
    stateMutability: "nonpayable",
    inputs: [
      {
        name: "params",
        type: "tuple",
        components: [
          { name: "poolKey", ...KEY_T },
          { name: "zeroForOne", type: "bool" },
          { name: "exactAmount", type: "uint128" },
          { name: "hookData", type: "bytes" },
        ],
      },
    ],
    outputs: [
      { name: "amountOut", type: "uint256" },
      { name: "gasEstimate", type: "uint256" },
    ],
  },
] as const;

const UR_ABI = [
  {
    type: "function",
    name: "execute",
    stateMutability: "payable",
    inputs: [
      { name: "commands", type: "bytes" },
      { name: "inputs", type: "bytes[]" },
      { name: "deadline", type: "uint256" },
    ],
    outputs: [],
  },
] as const;

const PERMIT2_ABI = [
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "token", type: "address" },
      { name: "spender", type: "address" },
      { name: "amount", type: "uint160" },
      { name: "expiration", type: "uint48" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "allowance",
    stateMutability: "view",
    inputs: [
      { name: "user", type: "address" },
      { name: "token", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [
      { name: "amount", type: "uint160" },
      { name: "expiration", type: "uint48" },
      { name: "nonce", type: "uint48" },
    ],
  },
] as const;

// v4-periphery Actions and the UniversalRouter V4_SWAP command
const SWAP_EXACT_IN_SINGLE = 0x06;
const SETTLE_ALL = 0x0c;
const TAKE_ALL = 0x0f;
const V4_SWAP = 0x10;
const SLIPPAGE_BPS = 200n;

function swapInput(poolKey: PoolKey, buy: boolean, amountIn: bigint, minOut: bigint) {
  const actions = encodePacked(["uint8", "uint8", "uint8"], [SWAP_EXACT_IN_SINGLE, SETTLE_ALL, TAKE_ALL]);
  const swap = encodeAbiParameters(
    [
      {
        type: "tuple",
        components: [
          { name: "poolKey", ...KEY_T },
          { name: "zeroForOne", type: "bool" },
          { name: "amountIn", type: "uint128" },
          { name: "amountOutMinimum", type: "uint128" },
          { name: "minHopPriceX36", type: "uint256" },
          { name: "hookData", type: "bytes" },
        ],
      },
    ],
    [{ poolKey, zeroForOne: buy, amountIn, amountOutMinimum: minOut, minHopPriceX36: 0n, hookData: "0x" }],
  );
  const [inC, outC] = buy ? [poolKey.currency0, poolKey.currency1] : [poolKey.currency1, poolKey.currency0];
  const settle = encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [inC, amountIn]);
  const take = encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [outC, minOut]);
  return encodeAbiParameters([{ type: "bytes" }, { type: "bytes[]" }], [actions, [swap, settle, take]]);
}

export function SwapPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [buy, setBuy] = useState(true);
  const [amount, setAmount] = useState("");
  const { address, chainId } = useAccount();
  const { data: snap } = useSnapshot();
  const device = useDeviceNow();
  const { data: ethBal } = useBalance({ address, chainId: CHAIN_ID, query: { enabled: !!address } });
  const ZERO = "0x0000000000000000000000000000000000000000" as const;
  const me = address ?? ZERO;
  const coin = snap?.coin;
  const token = coin?.address ?? ZERO;
  const poolKey = coin?.poolKey;
  const sym = coin?.symbol ?? "the coin";
  const { data: reads } = useReadContracts({
    allowFailure: false,
    query: { enabled: !!address && open && !!coin },
    contracts: [
      { address: token, abi: TOKEN_ABI, functionName: "balanceOf", args: [me] },
      { address: token, abi: TOKEN_ABI, functionName: "allowance", args: [me, D.permit2] },
      { address: D.permit2, abi: PERMIT2_ABI, functionName: "allowance", args: [me, token, D.universalRouter] },
    ] as const,
  });
  const tokBal = reads?.[0] as bigint | undefined;
  const erc20Allow = reads?.[1] as bigint | undefined;
  const p2 = reads?.[2] as readonly [bigint, number, number] | undefined;
  const { busy, msg, tx, run } = useSend();

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const amt = (() => {
    try {
      return amount ? parseUnits(amount, 18) : 0n;
    } catch {
      return 0n;
    }
  })();

  const { data: quote, isFetching } = useQuery({
    queryKey: ["quote", coin?.poolId, buy, amt.toString(), snap?.block ? Math.floor(snap.block / 20) : 0],
    enabled: open && amt > 0n && !!poolKey,
    queryFn: async () => {
      if (!poolKey) return 0n;
      const r = await client.simulateContract({
        address: D.v4Quoter,
        abi: QUOTER_ABI,
        functionName: "quoteExactInputSingle",
        args: [{ poolKey, zeroForOne: buy, exactAmount: amt, hookData: "0x" }],
      });
      return r.result[0];
    },
  });

  const ready = !!address && chainId === CHAIN_ID && !!coin;
  const needsErc20 = !buy && (erc20Allow ?? 0n) < amt;
  // Deadlines and allowance expiries are checked against chain time, so they are counted from it whenever it is
  // ahead of this device's clock.
  const now = Math.max(snap?.time ?? 0, device);
  const needsP2 = !buy && !needsErc20 && (!p2 || p2[0] < amt || p2[1] < now + 60);

  if (!open) return null;
  const minOut = quote ? (quote * (10_000n - SLIPPAGE_BPS)) / 10_000n : 0n;
  const over = ready && amt > 0n && (buy ? amt > (ethBal?.value ?? 0n) : amt > (tokBal ?? 0n));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(5,7,10,0.72)] sm:items-center" onClick={onClose}>
      <div className="panel w-full max-w-[460px]" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Swap the coin">
        <div className="panel-head">
          <span>Swap · Uniswap v4 · Robinhood Chain</span>
          <button className="border-0 bg-transparent text-[var(--ink-2)]" onClick={onClose} aria-label="Close">
            close
          </button>
        </div>
        <div className="grid grid-cols-2 border-b border-[var(--line)]">
          {[true, false].map((b) => (
            <button
              key={String(b)}
              className="mono h-11 border-0 text-[13px]"
              style={{ background: buy === b ? "var(--ground-2)" : "transparent", color: buy === b ? "var(--ink)" : "var(--ink-3)", borderBottom: buy === b ? "2px solid var(--ir)" : "2px solid transparent" }}
              onClick={() => (setBuy(b), setAmount(""))}
            >
              {b ? `Buy ${sym}` : `Sell ${sym}`}
            </button>
          ))}
        </div>
        <div className="grid gap-4 p-5">
          <div className="flex justify-between">
            <WalletButton />
          </div>
          <NoWalletHint />
          <label className="grid gap-2">
            <span className="mono flex justify-between text-[13px] text-[var(--ink-2)]">
              <span>{buy ? "You pay (Ethereum)" : `You sell (${sym})`}</span>
              <span className="flex items-center gap-2">
                balance {buy ? eth(ethBal?.value, 5) : tokens(tokBal)}
                {!buy && tokBal ? (
                  <button
                    type="button"
                    className="border-0 bg-transparent px-1 py-1 text-[var(--ink)] underline"
                    aria-label="Fill the amount with the whole balance"
                    onClick={(e) => (e.preventDefault(), setAmount(formatUnits(tokBal, 18)))}
                  >
                    max
                  </button>
                ) : null}
              </span>
            </span>
            <input className="input" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} />
          </label>
          <div className="panel">
            <div className="row">
              <span className="k">You receive</span>
              <span>{amt > 0n ? (isFetching && !quote ? "quoting" : quote !== undefined ? (buy ? `${tokens(quote)} ${sym}` : `${eth(quote, 6)} Ethereum`) : "…") : "…"}</span>
            </div>
            <div className="row">
              <span className="k">Trade fee now</span>
              <span>{snap ? bps(snap.hookFeeBps + snap.creatorTaxBps + (buy ? (coin?.openingTaxBps ?? 0) : 0)) : "…"}</span>
            </div>
            <div className="row">
              <span className="k">Minimum after 2% slippage</span>
              <span>{quote ? (buy ? tokens(minOut) : eth(minOut, 6)) : "…"}</span>
            </div>
          </div>
          {needsErc20 && ready ? (
            <button className="btn btn-ir" disabled={!!busy || amt === 0n} onClick={() => run("Approval", { address: token, abi: TOKEN_ABI, functionName: "approve", args: [D.permit2, amt] })}>
              {busy ? "Approving" : `Approve ${sym} for Permit2`}
            </button>
          ) : needsP2 && ready ? (
            <button
              className="btn btn-ir"
              disabled={!!busy || amt === 0n}
              onClick={() =>
                run("Permit2 approval", { address: D.permit2, abi: PERMIT2_ABI, functionName: "approve", args: [token, D.universalRouter, amt, now + 3600] })
              }
            >
              {busy ? "Approving" : "Allow the router to spend it"}
            </button>
          ) : (
            <button
              className="btn btn-ir"
              disabled={!ready || !quote || !poolKey || !!busy || (buy ? amt > (ethBal?.value ?? 0n) : amt > (tokBal ?? 0n))}
              onClick={async () => {
                if (!poolKey) return;
                const typed = amount;
                const done = await run(buy ? "Buy" : "Sell", {
                  address: D.universalRouter,
                  abi: UR_ABI,
                  functionName: "execute",
                  args: [encodePacked(["uint8"], [V4_SWAP]), [swapInput(poolKey, buy, amt, minOut)], BigInt(now + 600)],
                  value: buy ? amt : 0n,
                });
                // Clear the field only if it still holds the amount that was sent, not one typed since.
                if (done) setAmount((now) => (now === typed ? "" : now));
              }}
            >
              {busy ? "Sending" : buy ? "Buy" : "Sell"}
            </button>
          )}
          {snap && !coin ? <p className="mono text-[13px] text-[var(--ink-2)]">Trading opens when the coin launches.</p> : null}
          {over ? (
            <p className="mono text-[13px] text-[var(--ink-2)]">That is more {buy ? "Ethereum" : sym} than the wallet holds.</p>
          ) : null}
          {msg ? (
            <p role="status" className="mono text-[13px] text-[var(--ink-2)]">
              {msg}{" "}
              {tx ? (
                <a className="underline" href={explorerTx(tx)} target="_blank" rel="noreferrer">
                  view
                </a>
              ) : null}
            </p>
          ) : null}
          <p className="mono text-[12px] text-[var(--ink-3)]">
            Routed through Uniswap&apos;s UniversalRouter to the coin&apos;s Uniswap v4 pool on Pons. The swap fills at no less than {100 - Number(formatUnits(SLIPPAGE_BPS, 2))}% of this quote.
          </p>
        </div>
      </div>
    </div>
  );
}
