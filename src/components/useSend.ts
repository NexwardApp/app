"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { waitForTransactionReceipt } from "viem/actions";
import { useAccount, useWriteContract } from "wagmi";
import { client } from "@/lib/chain";
import { CHAIN_ID } from "@/lib/config";
import { explain } from "@/lib/errors";

export type Write = {
  address: `0x${string}`;
  abi: readonly unknown[];
  functionName: string;
  args?: readonly unknown[];
  value?: bigint;
};

/**
 * Sends one contract call from the connected wallet and tells the visitor what became of it in one line. A request
 * that was never sent, a transaction that confirmed, and one that was mined but did not go through are three
 * different lines, and the link shows only for the transaction the line is about.
 *
 * The gas limit is measured here and sent with headroom. The locker's reward accounting costs more once a second has
 * passed since the measurement, so a wallet that sends its own bare estimate can run out; gas that is not used is
 * not charged.
 *
 * Once the transaction is mined every chain read on the page is fetched again, so a balance shown in another panel
 * is never the one from before it. The lookups of past weekly runs are left alone: a mined run does not change.
 */
export function useSend() {
  const qc = useQueryClient();
  const { address } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [tx, setTx] = useState("");

  /** Resolves true when the transaction confirmed. */
  async function run(label: string, call: Write): Promise<boolean> {
    setBusy(label);
    setMsg("");
    setTx("");
    let hash: `0x${string}`;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const measured = await client.estimateContractGas({ ...call, account: address } as any);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      hash = await writeContractAsync({ ...call, chainId: CHAIN_ID, gas: measured + measured / 2n + 40_000n } as any);
    } catch (e) {
      setMsg(explain(e));
      setBusy("");
      return false;
    }
    setTx(hash);
    let confirmed = false;
    try {
      const receipt = await waitForTransactionReceipt(client, { hash });
      confirmed = receipt.status === "success";
      setMsg(confirmed ? `${label} confirmed.` : `${label} did not go through on chain. Nothing moved.`);
    } catch {
      setMsg(`${label} was sent. The link shows where it stands.`);
    }
    // The swaps list reads event logs, which can be slow; it refreshes on its own while the buttons wait for the rest.
    void qc.invalidateQueries({ queryKey: ["swaps"] });
    await qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "run" && q.queryKey[0] !== "swaps" }).catch(() => undefined);
    setBusy("");
    return confirmed;
  }

  return { busy, msg, tx, run };
}
