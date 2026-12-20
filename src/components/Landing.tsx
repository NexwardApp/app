"use client";
import { useState } from "react";
import { Header } from "./Header";
import { Boot } from "./Boot";
import { Hero } from "./Hero";
import { FeeSection } from "./FeeSection";
import { Cycle } from "./Cycle";
import { Activity, Receipts } from "./Receipts";
import { LockSection } from "./LockSection";
import { Poster, Records } from "./Records";
import { Closing, Contracts, Footer } from "./Contracts";
import { SwapPanel } from "./SwapPanel";

export function Landing({ total, generated }: { total: number; generated: string }) {
  const [buy, setBuy] = useState(false);
  return (
    <>
      <Boot />
      <Header onBuy={() => setBuy(true)} />
      <main id="main">
        <Hero total={total} />
        <FeeSection />
        <Cycle />
        <Receipts />
        <Activity />
        <LockSection />
        <Records />
        <Poster />
        <Contracts />
        <Closing onBuy={() => setBuy(true)} />
      </main>
      <Footer total={total} generated={generated} />
      <SwapPanel open={buy} onClose={() => setBuy(false)} />
    </>
  );
}
