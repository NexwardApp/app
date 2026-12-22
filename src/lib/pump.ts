/** Trading the coin and moving its creator fees along, through the launch's own programs. Loaded when first needed. */
import { OnlinePumpSdk, PUMP_SDK, getBuyV3TokenAmountFromQuoteAmount, getSellSolAmountFromTokenAmount } from "@pump-fun/pump-sdk";
import { OnlinePumpAmmSdk, PUMP_AMM_SDK, buyQuoteInput, sellBaseInput } from "@pump-fun/pump-swap-sdk";
import { PublicKey, TransactionMessage, VersionedTransaction, type TransactionInstruction } from "@solana/web3.js";
import BN from "bn.js";
import { connection, type Coin } from "./chain";
import { poolOf } from "./program";

const curveSdk = new OnlinePumpSdk(connection);
const poolSdk = new OnlinePumpAmmSdk(connection);
/** Whoever asks for a quote without a wallet: any address reads the same prices. */
const NOBODY = new PublicKey("11111111111111111111111111111112");
const bn = (n: bigint) => new BN(n.toString());
const big = (n: BN) => BigInt(n.toString());

type Trade = { out: bigint; instructions: (least: bigint) => Promise<TransactionInstruction[]> };

async function onCurve(coin: Coin, user: PublicKey, buy: boolean, amount: bigint): Promise<Trade> {
  const [global, feeConfig, state] = await Promise.all([
    curveSdk.fetchGlobal(),
    curveSdk.fetchFeeConfig(),
    curveSdk.fetchBuyState(coin.mint, user, coin.tokenProgram),
  ]);
  const { bondingCurve, associatedUserAccountInfo, curveBaseTokenBalance } = state;
  const known = { global, feeConfig, mintSupply: bn(coin.supply), bondingCurve, amount: bn(amount) };
  const out = buy ? getBuyV3TokenAmountFromQuoteAmount({ ...known, curveBaseTokenBalance }) : getSellSolAmountFromTokenAmount(known);
  // The minimum is given as it is, so the kit takes nothing more off it.
  const common = { bondingCurve, mint: coin.mint, user, slippage: 0, tokenProgram: coin.tokenProgram };
  return {
    out: big(out),
    instructions: (least) =>
      buy
        ? PUMP_SDK.buyExactQuoteInV3Instructions({ ...common, associatedUserAccountInfo, amount: bn(least), quoteAmount: bn(amount) })
        : PUMP_SDK.sellV3Instructions({ ...common, amount: bn(amount), quoteAmount: bn(least) }),
  };
}

async function onPool(coin: Coin, user: PublicKey, buy: boolean, amount: bigint): Promise<Trade> {
  const state = await poolSdk.swapSolanaState(poolOf(coin.mint), user);
  const { pool, globalConfig, feeConfig, baseMint, baseMintAccount, poolBaseAmount, poolQuoteAmount } = state;
  const known = {
    slippage: 0,
    baseReserve: poolBaseAmount,
    quoteReserve: poolQuoteAmount,
    virtualQuoteReserves: pool.virtualQuoteReserves,
    globalConfig,
    baseMint,
    baseMintAccount,
    coinCreator: pool.coinCreator,
    creator: pool.creator,
    feeConfig,
    quoteMint: pool.quoteMint,
    isMayhemMode: pool.isMayhemMode,
    creatorFeeBps: pool.creatorFeeBps,
  };
  if (buy) {
    const { base } = buyQuoteInput({ ...known, quote: bn(amount) });
    return { out: big(base), instructions: (least) => PUMP_AMM_SDK.buyExactQuoteInV2Instructions(state, bn(amount), bn(least)) };
  }
  const { uiQuote } = sellBaseInput({ ...known, base: bn(amount), feeBucketsTotal: pool.protocolFees.add(pool.creatorFees) });
  return { out: big(uiQuote), instructions: (least) => PUMP_AMM_SDK.sellV2Instructions(state, bn(amount), bn(least)) };
}

/** What `amount` buys or sells for now, and the instructions that do it for no less than the given minimum. */
export function trade(coin: Coin, user: PublicKey | null, buy: boolean, amount: bigint): Promise<Trade> {
  return (coin.graduated ? onPool : onCurve)(coin, user ?? NOBODY, buy, amount);
}

/**
 * Moves every creator fee the launch holds into the vault. Empty while there is less than the launch pays out, and when
 * the launch would refuse the payout: the week's run goes through without it.
 */
export async function feesToVault(coin: Coin, payer: PublicKey): Promise<TransactionInstruction[]> {
  if (!coin.feesLocked) return [];
  const { instructions } = await curveSdk.buildDistributeCreatorFeesInstructions(coin.mint, { payer });
  if (!instructions.length) return [];
  const { blockhash } = await connection.getLatestBlockhash();
  const message = new TransactionMessage({ payerKey: payer, recentBlockhash: blockhash, instructions }).compileToV0Message();
  const { value } = await connection.simulateTransaction(new VersionedTransaction(message), { sigVerify: false });
  return value.err ? [] : instructions;
}
