import { useMemo, useCallback } from "react";
import { usePrivy, useWallets, getEmbeddedConnectedWallet } from "@privy-io/react-auth";
import { useAppKitAccount, useAppKitProvider } from "@reown/appkit/react";
import { getAddress } from "viem";
import type { Eip1193Provider } from "../lib/hyperliquid";

export type WalletAuthKind = "embedded" | "external" | null;

export interface ActiveEthereumWallet {
  address: `0x${string}` | null;
  normalizedAddress: string | null;
  kind: WalletAuthKind;
  isConnected: boolean;
  walletClientType: string | null;
  getProvider: () => Promise<Eip1193Provider>;
}

export function useActiveEthereumWallet(): ActiveEthereumWallet {
  const { ready: privyReady, authenticated: privyAuthenticated, user: privyUser } = usePrivy();
  const { wallets, ready: walletsReady } = useWallets();
  const { address: appKitAddress, isConnected: appKitConnected } = useAppKitAccount({
    namespace: "eip155",
  });
  const { walletProvider } = useAppKitProvider<Eip1193Provider>("eip155");

  const embeddedWallet = useMemo(() => {
    if (!walletsReady || !wallets || wallets.length === 0) return null;
    return getEmbeddedConnectedWallet(wallets);
  }, [wallets, walletsReady]);

  // Determine active wallet identity
  const activeIdentity = useMemo(() => {
    if (!privyReady || !privyAuthenticated) {
      return {
        kind: null as WalletAuthKind,
        address: null as `0x${string}` | null,
        walletClientType: null as string | null,
      };
    }

    // 1. External Reown wallet connected + verified via Privy SIWE + real walletProvider available
    if (appKitConnected && appKitAddress && walletProvider) {
      try {
        const normalizedAppKit = getAddress(appKitAddress);
        const linkedAddresses: string[] = [];
        for (const acc of privyUser?.linkedAccounts || []) {
          if (acc.type === "wallet" && typeof acc.address === "string" && acc.address) {
            try {
              linkedAddresses.push(getAddress(acc.address).toLowerCase());
            } catch {
              // ignore invalid format
            }
          }
        }
        if (linkedAddresses.includes(normalizedAppKit.toLowerCase())) {
          return {
            kind: "external" as WalletAuthKind,
            address: normalizedAppKit,
            walletClientType: "WalletConnect",
          };
        }
      } catch {
        // ignore
      }
    }

    // 2. Embedded Privy wallet (real connected embedded wallet object required)
    if (embeddedWallet && embeddedWallet.address) {
      try {
        const normalizedEmbedded = getAddress(embeddedWallet.address);
        return {
          kind: "embedded" as WalletAuthKind,
          address: normalizedEmbedded,
          walletClientType: embeddedWallet.walletClientType || "privy",
        };
      } catch {
        // ignore
      }
    }

    return {
      kind: null as WalletAuthKind,
      address: null as `0x${string}` | null,
      walletClientType: null as string | null,
    };
  }, [
    privyReady,
    privyAuthenticated,
    appKitConnected,
    appKitAddress,
    walletProvider,
    privyUser?.linkedAccounts,
    embeddedWallet,
  ]);

  const getProvider = useCallback(async (): Promise<Eip1193Provider> => {
    if (!activeIdentity.kind || !activeIdentity.address) {
      throw new Error("Wallet session expired. Reconnect your wallet and try again.");
    }

    if (activeIdentity.kind === "embedded") {
      if (!embeddedWallet) {
        throw new Error("Embedded wallet is not ready. Please refresh or reconnect.");
      }
      const provider = await embeddedWallet.getEthereumProvider();
      if (!provider) {
        throw new Error("Failed to obtain Ethereum provider from embedded wallet.");
      }
      return provider as Eip1193Provider;
    }

    if (activeIdentity.kind === "external") {
      if (!appKitConnected || !walletProvider) {
        throw new Error("External wallet session expired. Reconnect your wallet and try again.");
      }

      const accounts = (await walletProvider.request({
        method: "eth_accounts",
      })) as string[] | undefined;

      const first = accounts?.[0];
      if (!first) {
        throw new Error("External wallet session expired. Reconnect your wallet and try again.");
      }

      const signer = getAddress(first);
      if (signer.toLowerCase() !== activeIdentity.address.toLowerCase()) {
        throw new Error("Connected wallet account changed. Please reconnect your wallet and try again.");
      }

      return walletProvider;
    }

    throw new Error("No active wallet provider available.");
  }, [activeIdentity, embeddedWallet, appKitConnected, walletProvider]);

  return {
    address: activeIdentity.address,
    normalizedAddress: activeIdentity.address ? activeIdentity.address.toLowerCase() : null,
    kind: activeIdentity.kind,
    isConnected: !!activeIdentity.address && !!activeIdentity.kind,
    walletClientType: activeIdentity.walletClientType,
    getProvider,
  };
}
