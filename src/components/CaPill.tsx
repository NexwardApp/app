"use client";
import { useState } from "react";
import { useSnapshot } from "./Providers";
import { explorerAddr } from "@/lib/config";
import { short } from "@/lib/format";

/** The coin's address, read from the vault. Nothing is drawn until the vault names a coin. */
export function CaPill() {
  const [copied, setCopied] = useState(false);
  const { data } = useSnapshot();
  const ca = data?.coin?.address;
  if (!ca) return null;
  return (
    <div className="mono inline-flex h-[42px] items-stretch border border-[var(--line-2)] text-[14px]" style={{ borderRadius: 2 }}>
      <span className="flex items-center px-3 text-[var(--ink-3)]">CA</span>
      <a className="flex items-center px-1 no-underline hover:text-[var(--ir-2)]" href={explorerAddr(ca)} target="_blank" rel="noreferrer">
        {short(ca, 4)}
      </a>
      <button
        className="ml-2 flex items-center border-0 border-l border-[var(--line)] bg-transparent px-3 text-[var(--ink-2)] hover:text-[var(--ink)]"
        onClick={() => {
          void navigator.clipboard?.writeText(ca);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        }}
        aria-label="Copy contract address"
      >
        {copied ? "copied" : "copy"}
      </button>
    </div>
  );
}
