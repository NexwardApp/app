import { createConfig } from "wagmi";
import { injected } from "wagmi/connectors";
import { robinhoodChain, transport } from "./chain";

/**
 * Brand-neutral wallet connect (PROJECT-CONVENTIONS section 6): every EIP-6963 wallet the browser announces becomes
 * its own connector with its own name and icon; the untargeted injected connector covers a wallet that only writes
 * window.ethereum. No vendor target, no WalletConnect.
 */
export const wagmiConfig = createConfig({
  chains: [robinhoodChain],
  connectors: [injected({ shimDisconnect: true })],
  multiInjectedProviderDiscovery: true,
  ssr: true,
  transports: { [robinhoodChain.id]: transport },
});
