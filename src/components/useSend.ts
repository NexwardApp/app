"use client";
import { useQueryClient } from "@tanstack/react-query";
import { ComputeBudgetProgram, TransactionMessage, VersionedTransaction, type TransactionInstruction } from "@solana/web3.js";
import bs58 from "bs58";
import { useState } from "react";
import { useWallet } from "./useWallet";
import { connection } from "@/lib/chain";
import { explain } from "@/lib/errors";
import { sign } from "@/lib/wallet";

/** Price of a compute unit in millionths of a lamport: a few thousand lamports for the largest request here. */
const UNIT_PRICE = 20_000;
const MAX_UNITS = 1_400_000;
/** The network's limit on one transaction, in bytes. */
const MAX_BYTES = 1_232;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Sends instructions from the connected wallet and tells the visitor what became of them in one line. A request that
 * was never sent, a transaction that confirmed, and one that landed but did not go through are three different lines,
 * and the link shows only for the transaction the line is about.
 *
 * The request is simulated before the wallet is asked, so a request that cannot work never reaches it; the compute
 * limit is that measurement with headroom.
 *
 * Once the transaction confirms every chain read on the page is fetched again, so a balance shown in another panel is
 * never the one from before it. The lookups of past weekly runs are left alone: a run does not change.
 */
export function useSend() {
  const qc = useQueryClient();
  const { owner } = useWallet();
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [tx, setTx] = useState("");

  async function send(instructions: TransactionInstruction[]) {
    if (!owner) throw new Error("No wallet is connected.");
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
    const build = (units: number) =>
      new VersionedTransaction(
        new TransactionMessage({
          payerKey: owner,
          recentBlockhash: blockhash,
          instructions: [
            ComputeBudgetProgram.setComputeUnitLimit({ units }),
            ComputeBudgetProgram.setComputeUnitPrice({ microLamports: UNIT_PRICE }),
            ...instructions.filter((i) => !i.programId.equals(ComputeBudgetProgram.programId)),
          ],
        }).compileToV0Message(),
      );
    const probe = await connection.simulateTransaction(build(MAX_UNITS), { sigVerify: false });
    if (probe.value.err) throw Object.assign(new Error(JSON.stringify(probe.value.err)), { logs: probe.value.logs });
    const units = Math.min(MAX_UNITS, Math.ceil((probe.value.unitsConsumed ?? MAX_UNITS) * 1.3) + 5_000);
    const out = await sign(build(units));
    const raw = "signed" in out ? out.signed : null;
    const signature = "signed" in out ? bs58.encode(VersionedTransaction.deserialize(out.signed).signatures[0]) : out.signature;
    // Once it is signed it may land even when an RPC reports an error, so only its status on chain settles it.
    if (raw) await connection.sendRawTransaction(raw, { skipPreflight: true }).catch(() => undefined);
    return { signature, raw, lastValidBlockHeight };
  }

  /** True when it confirmed, false when it landed and failed, null when nobody can say yet. */
  async function settle({ signature, raw, lastValidBlockHeight }: Awaited<ReturnType<typeof send>>): Promise<boolean | null> {
    for (let i = 0; i < 90; i++) {
      await sleep(1_000);
      const status = await connection.getSignatureStatuses([signature]).then((r) => r.value[0], () => null);
      if (status?.err) return false;
      if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") return true;
      // The network may drop a transaction it was handed; the same signed bytes can only ever land once.
      if (raw && i % 4 === 3) await connection.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => undefined);
      if (i % 10 === 9 && (await connection.getBlockHeight().catch(() => 0)) > lastValidBlockHeight + 20) return null;
    }
    return null;
  }

  /** Resolves true when everything confirmed. `build` may return several groups: they go out one after the other. */
  async function run(label: string, build: () => Promise<TransactionInstruction[][]> | TransactionInstruction[][]): Promise<boolean> {
    setBusy(label);
    setMsg("");
    setTx("");
    let confirmed: boolean | null = false;
    try {
      const groups = fit(await build(), owner!);
      if (!groups.length) throw new Error("nothing to send");
      for (const group of groups) {
        const sent = await send(group);
        setTx(sent.signature);
        confirmed = await settle(sent);
        if (!confirmed) break;
      }
      setMsg(
        confirmed ? `${label} confirmed.` : confirmed === false ? `${label} did not go through on chain. Nothing moved.` : `${label} was sent. The link shows where it stands.`,
      );
    } catch (e) {
      setTx("");
      setMsg(explain(e));
      confirmed = false;
    }
    // The swaps list reads one transaction at a time, which can be slow; it refreshes on its own while the buttons wait.
    void qc.invalidateQueries({ queryKey: ["swaps"] });
    await qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "run" && q.queryKey[0] !== "swaps" }).catch(() => undefined);
    setBusy("");
    return confirmed === true;
  }

  return { busy, msg, tx, run };
}

/** Joins neighbouring groups into one transaction while they fit the network's size limit. */
function fit(groups: TransactionInstruction[][], payerKey: NonNullable<ReturnType<typeof useWallet>["owner"]>): TransactionInstruction[][] {
  const size = (instructions: TransactionInstruction[]) => {
    try {
      const m = new TransactionMessage({ payerKey, recentBlockhash: payerKey.toBase58(), instructions }).compileToV0Message();
      // One signature with its count, and the two compute budget instructions added when it is sent.
      return m.serialize().length + 65 + 55;
    } catch {
      return Infinity;
    }
  };
  return groups
    .filter((g) => g.length > 0)
    .reduce<TransactionInstruction[][]>((out, g) => {
      const last = out[out.length - 1];
      if (last && size([...last, ...g]) <= MAX_BYTES) out[out.length - 1] = [...last, ...g];
      else out.push(g);
      return out;
    }, []);
}
