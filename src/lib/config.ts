import { DEPLOYMENTS } from "@/deployments";

export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 4663);

type Address = `0x${string}`;

/** What the site needs to know about a chain before anything of its own is deployed there. */
type ChainFacts = {
  explorer: string;
  rpcs: string;
  /** How many blocks one event-log query may span. The mainnet RPC answers a query filtered by pool over 5,000,000. */
  logSpan: number;
  cause: Address;
  ponsFactory: Address;
  poolManager: Address;
  universalRouter: Address;
  permit2: Address;
  multicall3: Address;
  v4Quoter: Address;
};

const CHAINS: Record<number, ChainFacts> = {
  4663: {
    explorer: "https://robinhoodchain.blockscout.com",
    rpcs: "https://rpc.mainnet.chain.robinhood.com,https://robinhood-rpc.publicnode.com",
    logSpan: 2_000_000,
    cause: "0x1ca9EB2a5C213d417269134b80111F57e1644105",
    ponsFactory: "0x134216dE473810945cD63d6c874e7a5c42E64ced",
    poolManager: "0x8366a39CC670B4001A1121B8F6A443A643e40951",
    universalRouter: "0x8876789976dEcBfCbBbe364623C63652db8C0904",
    permit2: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
    multicall3: "0xcA11bde05977b3631167028862bE2a173976CA11",
    v4Quoter: "0x8Dc178eFB8111BB0973Dd9d722ebeFF267c98F94",
  },
};

const facts = CHAINS[CHAIN_ID];
if (!facts) throw new Error(`The site is not set up for chain ${CHAIN_ID}.`);

/** The part of a recorded deployment the site reads. The coin, its locker and its pool are read from the vault. */
type Recorded = { chainId: number; vault: Address; cause: Address; ponsFactory: Address; deployBlock: number };

/**
 * The vault's address comes from the deployment file the deploy tooling recorded for this chain. A build for a chain
 * with no record stops here unless it is a build from before the deployment (NEXT_PUBLIC_BEFORE_DEPLOY=1), which
 * shows the coin sections in their waiting state.
 */
const recorded = DEPLOYMENTS[CHAIN_ID] as Recorded | undefined;
if (!recorded && process.env.NEXT_PUBLIC_BEFORE_DEPLOY !== "1") {
  throw new Error(`No recorded deployment for chain ${CHAIN_ID}. Record it, then run scripts/sync-deployments.mjs.`);
}
if (recorded && recorded.ponsFactory.toLowerCase() !== facts.ponsFactory.toLowerCase()) {
  throw new Error(`The recorded deployment for chain ${CHAIN_ID} was built on another factory.`);
}

export const D = {
  chainId: CHAIN_ID,
  explorer: facts.explorer,
  cause: recorded?.cause ?? facts.cause,
  ponsFactory: facts.ponsFactory,
  poolManager: facts.poolManager,
  universalRouter: facts.universalRouter,
  permit2: facts.permit2,
  multicall3: facts.multicall3,
  v4Quoter: facts.v4Quoter,
  /** Null in a build from before the deployment. */
  vault: (recorded?.vault ?? null) as Address | null,
  deployBlock: recorded?.deployBlock ?? 0,
};

/**
 * The chain's public RPCs, the preferred one first; reads move on to the next when one fails. NEXT_PUBLIC_RPC_URL may
 * list several, separated by commas.
 */
export const RPC_URLS = (process.env.NEXT_PUBLIC_RPC_URL || facts.rpcs)
  .split(",")
  .map((u) => u.trim())
  .filter(Boolean);

export const LOG_SPAN = facts.logSpan;

/** The EFF's published Ethereum address (eff.org/pages/cryptocurrency-donations), the cause. */
export const EFF = "0x1ca9EB2a5C213d417269134b80111F57e1644105";
export const EFF_SOURCE = "https://www.eff.org/pages/cryptocurrency-donations";
export const causeIsEff = D.cause.toLowerCase() === EFF.toLowerCase();
export const CAUSE_NAME = causeIsEff ? "the EFF" : "the cause";
export const CAUSE_NAME_TITLE = causeIsEff ? "EFF" : "Cause";

export const SITE_NAME = "Nexward";
/** The project's X account. A build may point the button elsewhere with NEXT_PUBLIC_X_URL and NEXT_PUBLIC_X_HANDLE. */
export const X_HANDLE = process.env.NEXT_PUBLIC_X_HANDLE || "@nexwardtech";
export const X_URL = process.env.NEXT_PUBLIC_X_URL || `https://x.com/${X_HANDLE.replace(/^@/, "")}`;

export const PONS_DOCS = "https://docs.ponsfamily.com/v3/overview";

export const explorerAddr = (a: string) => `${D.explorer}/address/${a}`;
export const explorerTx = (h: string) => `${D.explorer}/tx/${h}`;

/** Contract constants (also read live in the contracts section). */
export const WEEK = 7 * 24 * 3600;
export const MONDAY_1400 = 396_000;
