"use client";
import { useState } from "react";
import idl from "@/idl/nexward.json";

/** What each instruction of the program does, in one line. The list itself comes from the program's interface file. */
const DOES: Record<string, string> = {
  initialize: "Opens the vault account at deployment.",
  bind: "Names the coin and opens its locker.",
  collect: "Splits the Solana that arrived in two halves.",
  weekly: "Pays the EFF, starts the stream, writes the receipt.",
  top_up: "Adds Solana to the next stream.",
  lock: "Locks coins from the signer's wallet.",
  request_unlock: "Starts the seven-day unlock.",
  cancel_unlock: "Puts unlocking coins back to locked.",
  withdraw: "Returns unlocked coins to their owner.",
  claim: "Pays the owner what the lock has earned.",
  close_position: "Closes an empty position, returns its rent.",
};
const COLUMNS = ["Any wallet", "Lock owner", "Launch day"] as const;

type Ix = { name: string; accounts: { name: string; signer?: boolean }[] };
const column = (ix: Ix) => {
  const signer = ix.accounts.find((a) => a.signer)?.name;
  return signer === "owner" ? 1 : signer === "launcher" || signer === "authority" ? 2 : 0;
};
const rows = (idl.instructions as Ix[]).map((ix) => ({ name: ix.name, col: column(ix) })).sort((a, b) => a.col - b.col);

/** Every instruction of the program against who may sign it, as a lamp board. */
export function InstructionBoard() {
  const [open, setOpen] = useState("weekly");
  return (
    <div className="panel">
      <div className="panel-head">
        <span>Instructions</span>
        <span>{rows.length} in the program</span>
      </div>
      <div className="mono grid grid-cols-[minmax(0,1fr)_repeat(3,64px)] border-b border-[var(--line)] px-4 py-2.5 text-[11px] text-[var(--ink-3)] sm:grid-cols-[minmax(0,1fr)_repeat(3,96px)]">
        <span>who may sign it</span>
        {COLUMNS.map((c) => (
          <span key={c} className="text-center">
            {c}
          </span>
        ))}
      </div>
      {rows.map((r) => (
        <button
          key={r.name}
          type="button"
          onMouseEnter={() => setOpen(r.name)}
          onFocus={() => setOpen(r.name)}
          onClick={() => setOpen(r.name)}
          aria-expanded={open === r.name}
          className="mono grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_repeat(3,64px)] items-center border-0 border-b border-solid border-[var(--line)] bg-transparent px-4 py-[9px] text-left text-[14px] text-[var(--ink)] last:border-b-0 sm:grid-cols-[minmax(0,1fr)_repeat(3,96px)]"
          style={open === r.name ? { background: "var(--ground-2)" } : undefined}
        >
          <span className="min-w-0">
            {r.name}
            <span className="grid transition-[grid-template-rows] duration-300" style={{ gridTemplateRows: open === r.name ? "1fr" : "0fr" }}>
              <span className="overflow-hidden text-[12px] leading-5 text-[var(--ink-2)]">{DOES[r.name]}</span>
            </span>
          </span>
          {COLUMNS.map((c, i) => (
            <span key={c} className="grid place-items-center">
              {i === r.col ? <i className="lamp lamp-on" style={{ animationDelay: `${(rows.indexOf(r) * 0.31) % 2.6}s` }} /> : <i className="lamp" />}
              {i === r.col ? <span className="sr-only">{c}</span> : null}
            </span>
          ))}
        </button>
      ))}
    </div>
  );
}
