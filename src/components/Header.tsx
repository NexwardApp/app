"use client";
import { useState } from "react";
import { Mark } from "./Mark";
import { useScan } from "./Providers";
import { X_URL } from "@/lib/config";

const LINKS = [
  ["Map", "#map"],
  ["Fee", "#fee"],
  ["Receipts", "#receipts"],
  ["Lock", "#lock"],
  ["Records", "#records"],
  ["Contracts", "#contracts"],
];

export function Header({ onBuy }: { onBuy: () => void }) {
  const { search, busy } = useScan();
  const [q, setQ] = useState("");
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[rgba(10,13,18,0.86)] backdrop-blur">
      <div className="wrap flex h-[68px] items-center gap-5">
        <a href="#top" className="flex shrink-0 items-center gap-2.5 no-underline" aria-label="Nexward home">
          <Mark size={30} />
          <span className="display text-[30px] tracking-[-0.01em]">Nexward</span>
        </a>
        <form
          className="relative hidden min-w-0 flex-1 md:block"
          onSubmit={(e) => {
            e.preventDefault();
            void search(q);
          }}
          role="search"
        >
          <input
            className="input h-[42px] pl-10"
            placeholder="Search a city or postcode"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search a city or postcode"
          />
          <svg className="pointer-events-none absolute left-3 top-[13px]" width="16" height="16" viewBox="0 0 16 16" aria-hidden>
            <circle cx="7" cy="7" r="5" fill="none" stroke="#6b7685" strokeWidth="1.5" />
            <path d="M11 11l3.5 3.5" stroke="#6b7685" strokeWidth="1.5" />
          </svg>
          <span className="mono absolute right-3 top-[11px] text-[12px] text-[var(--ink-3)]">{busy ? "scanning" : "enter"}</span>
        </form>
        <nav className="hidden items-center gap-5 lg:flex" aria-label="Sections">
          {LINKS.map(([t, h]) => (
            <a key={h} href={h} className="mono text-[13px] text-[var(--ink-2)] no-underline hover:text-[var(--ink)]">
              {t}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          {X_URL ? (
            <a className="btn btn-sm w-[38px] px-0" href={X_URL} target="_blank" rel="noreferrer" aria-label="Nexward on X">
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                <path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.8-6.3L6.4 22H3.3l7.3-8.3L1 2h6.3l4.4 5.8L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" />
              </svg>
            </a>
          ) : null}
          <button className="btn btn-ir btn-sm" onClick={onBuy}>
            Buy
          </button>
        </div>
      </div>
    </header>
  );
}
