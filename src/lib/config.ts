import idl from "@/idl/nexward.json";

export type Cluster = "mainnet" | "devnet" | "localnet";
export const CLUSTER = (process.env.NEXT_PUBLIC_CLUSTER || "mainnet") as Cluster;

/** What differs between the clusters. The program and every account it owns have the same addresses on each. */
const CLUSTERS: Record<Cluster, { rpcs: string; explorerQuery: string; walletChain: `solana:${string}` }> = {
  mainnet: { rpcs: "https://solana-rpc.publicnode.com,https://solana.api.pocket.network", explorerQuery: "", walletChain: "solana:mainnet" },
  devnet: {
    rpcs: "https://api.devnet.solana.com,https://solana-devnet.gateway.tatum.io",
    explorerQuery: "?cluster=devnet",
    walletChain: "solana:devnet",
  },
  localnet: { rpcs: "http://127.0.0.1:8899", explorerQuery: "?cluster=custom", walletChain: "solana:localnet" },
};
const facts = CLUSTERS[CLUSTER];
if (!facts) throw new Error(`The site is not set up for the cluster ${CLUSTER}.`);

export const WALLET_CHAIN = facts.walletChain;
/** Where a visitor gets Solana for the development network; empty elsewhere. */
export const FAUCET_URL = CLUSTER === "devnet" ? "https://faucet.solana.com" : "";

/**
 * The cluster's public RPCs, the preferred one first; a request moves on to the next when one refuses it.
 * NEXT_PUBLIC_RPC_URL may list several, separated by commas.
 */
export const RPC_URLS = (process.env.NEXT_PUBLIC_RPC_URL || facts.rpcs)
  .split(",")
  .map((u) => u.trim())
  .filter(Boolean);

export const PROGRAM = idl.address;
/** The programs a launch runs on: the bonding curve, the pool it moves to, and the fee sharing. */
export const CURVE_PROGRAM = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
export const AMM_PROGRAM = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA";
export const FEE_PROGRAM = "pfeeUxB6jkeY1Hxd7CsFCAjcbHA9rWtchMGdZ6VojVZ";
export const FEE_SHARING_DOCS = "https://github.com/pump-fun/pump-public-docs/blob/main/docs/instructions/CREATOR_FEE_SHARING.md";

/** The EFF's published Solana address (eff.org/pages/cryptocurrency-donations), a constant of the program. */
export const CAUSE = "7q6i7ohv1hkXTMk4maUSFkyBFTNivyQtvBxCEQnPR821";
export const EFF_SOURCE = "https://www.eff.org/pages/cryptocurrency-donations";
export const CAUSE_NAME = "the EFF";
export const CAUSE_NAME_TITLE = "EFF";

export const SITE_NAME = "Nexward";
/** The project's X account. A build may point the button elsewhere with NEXT_PUBLIC_X_URL and NEXT_PUBLIC_X_HANDLE. */
export const X_HANDLE = process.env.NEXT_PUBLIC_X_HANDLE || "@nexwardtech";
export const X_URL = process.env.NEXT_PUBLIC_X_URL || `https://x.com/${X_HANDLE.replace(/^@/, "")}`;

export const explorerAddr = (a: string) => `https://explorer.solana.com/address/${a}${facts.explorerQuery}`;
export const explorerTx = (h: string) => `https://explorer.solana.com/tx/${h}${facts.explorerQuery}`;

/** Program constants. */
export const WEEK = 7 * 24 * 3600;
export const MONDAY_1400 = 396_000;

/** Solana counts in lamports, nine decimals; a coin launched on the curve has six. */
export const SOL_DECIMALS = 9;
export const COIN_DECIMALS = 6;
