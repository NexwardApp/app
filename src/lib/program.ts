import { createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";
import idl from "@/idl/nexward.json";
import { AMM_PROGRAM, CAUSE, CURVE_PROGRAM, FEE_PROGRAM, PROGRAM } from "./config";

const id = new PublicKey(PROGRAM);
const enc = new TextEncoder();
export const pda = (program: PublicKey, ...seeds: (string | PublicKey | Uint8Array)[]) =>
  PublicKey.findProgramAddressSync(
    seeds.map((s) => (typeof s === "string" ? enc.encode(s) : s instanceof PublicKey ? s.toBytes() : s)),
    program,
  )[0];

export function u64(n: bigint): Uint8Array {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, n, true);
  return b;
}

export const VAULT = pda(id, "vault");
export const LOCKER = pda(id, "locker");
export const COINS = pda(id, "coins");
export const positionOf = (owner: PublicKey) => pda(id, "position", owner);
export const receiptAt = (index: number) => pda(id, "receipt", u64(BigInt(index)));

/** The accounts a launch keeps for one coin. */
const curveProgram = new PublicKey(CURVE_PROGRAM);
const ammProgram = new PublicKey(AMM_PROGRAM);
const feeProgram = new PublicKey(FEE_PROGRAM);
export const WSOL = new PublicKey("So11111111111111111111111111111111111111112");
/** The launch program's settings: what every bonding curve opens with. */
export const LAUNCH_GLOBAL = pda(curveProgram, "global");
export const curveOf = (mint: PublicKey) => pda(curveProgram, "bonding-curve", mint);
export const sharingOf = (mint: PublicKey) => pda(feeProgram, "sharing-config", mint);
/** The coin's one official pool: index 0, opened by the curve program's own authority. */
export const poolOf = (mint: PublicKey) => pda(ammProgram, "pool", new Uint8Array(2), pda(curveProgram, "pool-authority", mint), mint, WSOL);
export const curveFeeVault = (creator: PublicKey) => pda(curveProgram, "creator-vault", creator);
export const poolFeeVault = (creator: PublicKey) => getAssociatedTokenAddressSync(WSOL, pda(ammProgram, "creator_vault", creator), true);
export const feeConfigOf = (program: "curve" | "amm") => pda(feeProgram, "fee_config", program === "curve" ? curveProgram : ammProgram);

type Name = "initialize" | "bind" | "weekly" | "lock" | "request_unlock" | "cancel_unlock" | "withdraw" | "claim" | "close_position";

/** Builds one instruction from the program's own interface file: its discriminator, account order and flags. */
function ix(name: Name, accounts: Record<string, PublicKey>, arg?: bigint | PublicKey): TransactionInstruction {
  const def = idl.instructions.find((i) => i.name === name)!;
  const flags = def.accounts as { name: string; writable?: boolean; signer?: boolean }[];
  const data = new Uint8Array([...def.discriminator, ...(arg === undefined ? [] : arg instanceof PublicKey ? arg.toBytes() : u64(arg))]);
  return new TransactionInstruction({
    programId: id,
    keys: flags.map((a) => ({ pubkey: accounts[a.name], isWritable: !!a.writable, isSigner: !!a.signer })),
    data: data as unknown as Buffer,
  });
}

export type CoinKeys = { mint: PublicKey; tokenProgram: PublicKey };
export const walletCoins = (c: CoinKeys, owner: PublicKey) => getAssociatedTokenAddressSync(c.mint, owner, true, c.tokenProgram);

const shared = (c: CoinKeys, owner: PublicKey) => ({
  owner,
  vault: VAULT,
  mint: c.mint,
  locker: LOCKER,
  coins: COINS,
  position: positionOf(owner),
  owner_coins: walletCoins(c, owner),
  token_program: c.tokenProgram,
  system_program: SystemProgram.programId,
});
/** Coins going back need the wallet's coin account, which a holder who locked everything may have closed. */
const openCoins = (c: CoinKeys, owner: PublicKey) =>
  createAssociatedTokenAccountIdempotentInstruction(owner, walletCoins(c, owner), owner, c.mint, c.tokenProgram);

export const lock = (c: CoinKeys, owner: PublicKey, amount: bigint) => [ix("lock", shared(c, owner), amount)];
export const requestUnlock = (c: CoinKeys, owner: PublicKey, amount: bigint) => [openCoins(c, owner), ix("request_unlock", shared(c, owner), amount)];
export const cancelUnlock = (c: CoinKeys, owner: PublicKey) => [ix("cancel_unlock", shared(c, owner))];
export const withdraw = (c: CoinKeys, owner: PublicKey) => [openCoins(c, owner), ix("withdraw", shared(c, owner))];
export const claim = (c: CoinKeys, owner: PublicKey) => [ix("claim", shared(c, owner))];
/** Returns the rent of a position that holds nothing any more. */
export const closePosition = (c: CoinKeys, owner: PublicKey) => ix("close_position", shared(c, owner));
export const weekly = (payer: PublicKey, receiptCount: number) =>
  ix("weekly", { payer, vault: VAULT, locker: LOCKER, cause: new PublicKey(CAUSE), receipt: receiptAt(receiptCount), system_program: SystemProgram.programId });

/** The two launch steps: the deployer opens the vault for a launcher, and the launcher names the coin. */
export const PROGRAM_DATA = pda(new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111"), id);
export const initialize = (authority: PublicKey, launcher: PublicKey) =>
  ix("initialize", { authority, vault: VAULT, program: id, program_data: PROGRAM_DATA, system_program: SystemProgram.programId }, launcher);
export const bind = (launcher: PublicKey, c: CoinKeys) =>
  ix("bind", {
    launcher,
    vault: VAULT,
    mint: c.mint,
    bonding_curve: curveOf(c.mint),
    sharing_config: sharingOf(c.mint),
    locker: LOCKER,
    coins: COINS,
    token_program: c.tokenProgram,
    system_program: SystemProgram.programId,
  });
