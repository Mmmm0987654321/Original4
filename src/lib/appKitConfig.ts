import { createAppKit } from "@reown/appkit/react";
import { EthersAdapter } from "@reown/appkit-adapter-ethers";
import { arbitrum, mainnet } from "@reown/appkit/networks";

const rawProjectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID;

// WalletConnect project IDs are public client configuration. Keep the known
// project ID as a preview fallback so a missing Vite env injection does not
// prevent the rest of the application from booting.
const projectId =
  typeof rawProjectId === "string" && rawProjectId.trim()
    ? rawProjectId.trim()
    : "e36f4642eb489923b516cbf3f0dfd68e";

export const networks = [arbitrum, mainnet];

export const appKit = createAppKit({
  adapters: [new EthersAdapter()],
  networks,
  defaultNetwork: arbitrum,
  projectId,
  metadata: {
    name: "Anonymous Liquid",
    description: "Trade on Hyperliquid",
    url: typeof window !== "undefined" ? window.location.origin : "",
    icons: [],
  },
  features: {
    email: false,
    socials: false,
    swaps: false,
    onramp: false,
  },
});

