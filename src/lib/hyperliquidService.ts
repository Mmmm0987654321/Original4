/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ethers } from "ethers";
import { writeContract, waitForTransactionReceipt } from "wagmi/actions";
import { parseUnits, formatEther } from "viem";
import { wagmiConfig } from "./wagmi";
import { web3Manager } from "./web3";
import { AuthenticationLayer } from "./exchange/AuthenticationLayer";
import {
  PortfolioManager,
  PortfolioTransaction,
  type PortfolioAccountMode,
} from "./exchange/PortfolioManager";
import { hyperliquidSDK } from "./exchange/HyperliquidSDK";
import { PositionManager } from "./exchange/PositionManager";
import { OrderManager } from "./exchange/OrderManager";
import { MarketRegistryService } from "./exchange/MarketRegistry";
import { hyperliquidExchangeClient } from "./exchange/HyperliquidExchangeClient";
import type { TradeHistoryItem } from "../types";
import { TradeHistoryManager } from "./exchange/TradeHistoryManager";

export interface HyperliquidNetwork {
  id: string;
  name: string;
  chainId: number;
  logoUrl?: string;
  isMainnet: boolean;
  explorerUrl: string;
  depositContractAddress: string;
}

export interface HyperliquidToken {
  symbol: string;
  name: string;
  decimals: number;
  minDeposit: number;
  logoUrl?: string;
  supportedNetworkIds: string[];
}

export interface HyperliquidAccountStatus {
  isActivated: boolean;
  walletAddress: string;
  activatedAt?: string;
  tradingKey?: string;
}

export interface HyperliquidTransaction {
  id: string;
  type: "DEPOSIT" | "WITHDRAW" | "TRANSFER";
  symbol: string;
  networkId?: string;
  amount: number;
  estimatedReceive: number;
  fee: number;
  status: "PENDING" | "CONFIRMED" | "FAILED" | "SIGNING" | "BROADCASTING";
  txHash?: string;
  confirmationCount: number;
  totalConfirmationsRequired: number;
  timestamp: string;
  destinationAddress?: string;
}

export interface HyperliquidService {
  getNetworks(): Promise<HyperliquidNetwork[]>;
  getTokens(): Promise<HyperliquidToken[]>;
  checkAccountStatus(walletAddress: string): Promise<HyperliquidAccountStatus>;
  activateAccount(walletAddress: string): Promise<{ status: "success" | "error"; account: HyperliquidAccountStatus; message: string }>;

  executeDeposit(params: {
    walletAddress: string;
    networkId?: string;
    tokenSymbol?: string;
    amount: number;
    onStateChange?: (tx: HyperliquidTransaction) => void;
  }): Promise<{
    status: "success" | "error";
    tx: HyperliquidTransaction;
    message: string;
  }>;

  executeWithdrawal(params: {
    walletAddress: string;
    networkId?: string;
    tokenSymbol?: string;
    destinationAddress: string;
    amount: number;
    onStateChange?: (tx: HyperliquidTransaction) => void;
  }): Promise<{
    status: "success" | "error";
    tx: HyperliquidTransaction;
    message: string;
  }>;

  executeTransfer(params: {
    amount: number;
    direction: "spot_to_perp" | "perp_to_spot";
  }): Promise<{ status: "success" | "error"; message: string }>;

  getTransactionHistory(): Promise<HyperliquidTransaction[]>;
}

class FreshExchangeService implements HyperliquidService {
  private lastAccountSyncAt = 0;

  private lastAccountSyncResult: {
    perpUsdc: number;
    spotUsdc: number;
    altcoins: Record<string, number>;
    accountMode: PortfolioAccountMode;
  } = {
    perpUsdc: 0,
    spotUsdc: 0,
    altcoins: {},
    accountMode: "UNKNOWN",
  };

  private accountSyncInFlight: Promise<{
    perpUsdc: number;
    spotUsdc: number;
    altcoins: Record<string, number>;
    accountMode: PortfolioAccountMode;
  }> | null = null;

  private cachedPerpDexNames: string[] = [];
  private lastPerpDexListRefreshAt = 0;

  private cachedHip3Positions: any[] = [];
  private cachedHip3OpenOrders: any[] = [];
  private lastHip3AccountSyncAt = 0;
  private isHip3SyncDegraded = false;
  private lastHip3SyncError: string | null = null;

  public getHip3SyncStatus(): {
    isDegraded: boolean;
    lastError: string | null;
    lastSyncAt: number;
  } {
    return {
      isDegraded:
        this.isHip3SyncDegraded,
      lastError:
        this.lastHip3SyncError,
      lastSyncAt:
        this.lastHip3AccountSyncAt,
    };
  }

  private activeSyncedWallet: string | null = null;

  private readonly ACCOUNT_SYNC_THROTTLE_MS = 3500;
  private readonly PERP_DEX_CACHE_MS = 5 * 60 * 1000;
  private readonly HIP3_ACCOUNT_SYNC_MS = 60 * 1000;
  private readonly USER_FILLS_SYNC_MS =
    5000;

  private lastUserFillsSyncAt =
    0;

  private userFillsInitializedWallet =
    "";

  private userFillsCursorTime =
    0;

  private cachedTradeHistory:
    TradeHistoryItem[] = [];

  private userFillsSyncPromise:
    Promise<void> | null = null;

  private userFillsSyncWallet =
    "";

  private userFillsSyncGeneration =
    0;

  private networks: HyperliquidNetwork[] = [
    {
      id: "arbitrum",
      name: "Arbitrum One",
      chainId: 42161,
      isMainnet: true,
      explorerUrl: "https://arbiscan.io",
      depositContractAddress: "0x2df1c51e09aecf9cacb7bc98cb1742757f163df7"
    }
  ];

  private tokens: HyperliquidToken[] = [
    {
      symbol: "USDC",
      name: "USD Coin (Arbitrum Native)",
      decimals: 6,
      minDeposit: 6,
      supportedNetworkIds: ["arbitrum"]
    }
  ];

  public async getNetworks(): Promise<HyperliquidNetwork[]> {
    return [...this.networks];
  }

  public async getTokens(): Promise<HyperliquidToken[]> {
    return [...this.tokens];
  }

  public async checkAccountStatus(walletAddress: string): Promise<HyperliquidAccountStatus> {
    const session = await AuthenticationLayer.checkAccountStatus(walletAddress);
    return {
      isActivated: session.isActivated,
      walletAddress: session.walletAddress,
      activatedAt: session.activatedAt,
      tradingKey: session.tradingSessionKey
    };
  }

  public async activateAccount(walletAddress: string): Promise<{ status: "success" | "error"; account: HyperliquidAccountStatus; message: string }> {
    const result = await AuthenticationLayer.activateAccount(walletAddress);
    return {
      status: result.status,
      account: {
        isActivated: result.session.isActivated,
        walletAddress: result.session.walletAddress,
        activatedAt: result.session.activatedAt,
        tradingKey: result.session.tradingSessionKey
      },
      message: result.message
    };
  }

  public async executeDeposit(params: {
    walletAddress: string;
    networkId?: string;
    tokenSymbol?: string;
    amount: number;
    onStateChange?: (tx: HyperliquidTransaction) => void;
  }): Promise<{
    status: "success" | "error";
    tx: HyperliquidTransaction;
    message: string;
  }> {
    const { walletAddress, amount } = params;

    const BRIDGE2_CONTRACT =
      "0x2df1c51e09aecf9cacb7bc98cb1742757f163df7" as `0x${string}`;

    const ARBITRUM_NATIVE_USDC =
      "0xaf88d065e77c8cC2239327C5EDb3A432268e5831" as `0x${string}`;

    const erc20TransferAbi = [
      {
        name: "transfer",
        type: "function",
        stateMutability: "nonpayable",
        inputs: [
          { name: "to", type: "address" },
          { name: "amount", type: "uint256" }
        ],
        outputs: [{ name: "", type: "bool" }]
      }
    ] as const;

    const txId = "tx-dep-" + Math.random().toString(36).slice(2, 10);
    const tx: HyperliquidTransaction = {
      id: txId,
      type: "DEPOSIT",
      symbol: params.tokenSymbol || "USDC",
      networkId: params.networkId || "arbitrum",
      amount: params.amount,
      estimatedReceive: params.amount,
      fee: 0,
      status: "SIGNING",
      confirmationCount: 0,
      totalConfirmationsRequired: 1,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      destinationAddress: BRIDGE2_CONTRACT
    };

    if (!walletAddress || !walletAddress.startsWith("0x")) {
      tx.status = "FAILED";
      if (params.onStateChange) params.onStateChange(tx);
      return {
        status: "error",
        tx,
        message: "Please connect a valid Web3 wallet to deposit."
      };
    }

    if (amount < 6) {
      tx.status = "FAILED";
      if (params.onStateChange) params.onStateChange(tx);
      return {
        status: "error",
        tx,
        message: "Minimum deposit amount is 6 USDC."
      };
    }

    const currentChainId = web3Manager.getState().chainId;
    if (currentChainId !== 42161) {
      const switched = await web3Manager.switchNetwork(42161);
      if (!switched) {
        tx.status = "FAILED";
        if (params.onStateChange) params.onStateChange(tx);
        return {
          status: "error",
          tx,
          message: "Please switch your wallet network to Arbitrum One (Chain ID 42161) to deposit."
        };
      }
    }

    try {
      const amountUnits = parseUnits(amount.toString(), 6);

      tx.status = "BROADCASTING";
      if (params.onStateChange) params.onStateChange(tx);

      const txHash = await writeContract(wagmiConfig, {
        address: ARBITRUM_NATIVE_USDC,
        abi: erc20TransferAbi,
        functionName: "transfer",
        args: [BRIDGE2_CONTRACT, amountUnits],
        chainId: 42161,
        account: walletAddress as `0x${string}`
      } as any);

      tx.txHash = txHash;
      tx.status = "PENDING";
      if (params.onStateChange) params.onStateChange(tx);

      const receipt = await waitForTransactionReceipt(wagmiConfig, {
        hash: txHash,
        chainId: 42161
      });

      if (receipt.status === "success") {
        tx.status = "CONFIRMED";
        tx.confirmationCount = 1;
        if (receipt.gasUsed && receipt.effectiveGasPrice) {
          try {
            const totalGasWei = BigInt(receipt.gasUsed) * BigInt(receipt.effectiveGasPrice);
            tx.fee = parseFloat(formatEther(totalGasWei));
          } catch {
            tx.fee = 0;
          }
        }
        if (params.onStateChange) params.onStateChange(tx);

        PortfolioManager.addTransaction({
          id: tx.id,
          type: "DEPOSIT",
          symbol: tx.symbol,
          networkId: tx.networkId,
          amount: tx.amount,
          estimatedReceive: tx.estimatedReceive,
          fee: tx.fee,
          status: "CONFIRMED",
          txHash: tx.txHash,
          confirmationCount: 1,
          totalConfirmationsRequired: 1,
          timestamp: tx.timestamp,
          destinationAddress: tx.destinationAddress
        });

        return {
          status: "success",
          tx,
          message: "Deposit confirmed successfully on Arbitrum Mainnet."
        };
      } else {
        tx.status = "FAILED";
        if (params.onStateChange) params.onStateChange(tx);
        return {
          status: "error",
          tx,
          message: "Deposit transaction failed on Arbitrum Mainnet."
        };
      }
    } catch (err: any) {
      tx.status = "FAILED";
      if (params.onStateChange) params.onStateChange(tx);
      const errMsg = err?.shortMessage || err?.message || "Deposit transaction rejected or failed.";
      return {
        status: "error",
        tx,
        message: errMsg
      };
    }
  }

  public async executeWithdrawal(params: {
    walletAddress: string;
    networkId?: string;
    tokenSymbol?: string;
    destinationAddress: string;
    amount: number;
    onStateChange?: (tx: HyperliquidTransaction) => void;
  }): Promise<{
    status: "success" | "error";
    tx: HyperliquidTransaction;
    message: string;
  }> {
    const { walletAddress, destinationAddress, amount } = params;

    const fee = 1.0;
    const estimatedReceive = Math.max(0, amount - fee);

    const txId = "tx-wd-" + Math.random().toString(36).slice(2, 10);
    const tx: HyperliquidTransaction = {
      id: txId,
      type: "WITHDRAW",
      symbol: params.tokenSymbol || "USDC",
      networkId: params.networkId || "arbitrum",
      amount: params.amount,
      estimatedReceive: estimatedReceive,
      fee: fee,
      status: "SIGNING",
      confirmationCount: 0,
      totalConfirmationsRequired: 1,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      destinationAddress: destinationAddress
    };

    if (!walletAddress || !walletAddress.startsWith("0x")) {
      tx.status = "FAILED";
      if (params.onStateChange) params.onStateChange(tx);
      return {
        status: "error",
        tx,
        message: "Please connect a valid Web3 wallet to withdraw."
      };
    }

    if (!destinationAddress || !destinationAddress.startsWith("0x") || destinationAddress.length !== 42) {
      tx.status = "FAILED";
      if (params.onStateChange) params.onStateChange(tx);
      return {
        status: "error",
        tx,
        message: "Please enter a valid destination EVM address starting with 0x (42 characters)."
      };
    }

    if (amount < 6) {
      tx.status = "FAILED";
      if (params.onStateChange) params.onStateChange(tx);
      return {
        status: "error",
        tx,
        message: "Minimum withdrawal amount is 6 USDC."
      };
    }

    const timeMs = Date.now();
    const activeChainId = web3Manager.getState().chainId || 42161;
    const signatureChainId = "0x" + Number(activeChainId).toString(16);

    const domain = {
      name: "HyperliquidSignTransaction",
      version: "1",
      chainId: activeChainId,
      verifyingContract:
        "0x0000000000000000000000000000000000000000" as `0x${string}`
    };

    const types = {
      "HyperliquidTransaction:Withdraw": [
        { name: "hyperliquidChain", type: "string" },
        { name: "destination", type: "string" },
        { name: "amount", type: "string" },
        { name: "time", type: "uint64" }
      ]
    };

    const message = {
      hyperliquidChain: "Mainnet",
      destination: destinationAddress.toLowerCase(),
      amount: amount.toString(),
      time: BigInt(timeMs)
    };

    try {
      tx.status = "SIGNING";
      if (params.onStateChange) params.onStateChange(tx);

      const sigHex = await web3Manager.signEIP712TypedData(
        domain,
        types,
        "HyperliquidTransaction:Withdraw",
        message
      );

      if (!sigHex) {
        tx.status = "FAILED";
        if (params.onStateChange) params.onStateChange(tx);
        return {
          status: "error",
          tx,
          message: "Signature was rejected or failed."
        };
      }

      const cleanSig = sigHex.slice(2);
      const r = "0x" + cleanSig.slice(0, 64);
      const s = "0x" + cleanSig.slice(64, 128);

      let v = parseInt(cleanSig.slice(128, 130), 16);
      if (v < 27) v += 27;

      const payload = {
        action: {
          type: "withdraw3",
          signatureChainId: signatureChainId,
          hyperliquidChain: "Mainnet",
          destination: destinationAddress.toLowerCase(),
          amount: amount.toString(),
          time: timeMs
        },
        nonce: timeMs,
        signature: { r, s, v }
      };

      tx.status = "BROADCASTING";
      if (params.onStateChange) params.onStateChange(tx);

      const res = await fetch("/api/hyperliquid/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || (data && data.status === "err") || (data && data.error)) {
        tx.status = "FAILED";
        if (params.onStateChange) params.onStateChange(tx);
        let errorMsg = "Hyperliquid withdrawal request failed.";
        if (data) {
          if (typeof data.response === "string") {
            errorMsg = data.response;
          } else if (data.response && typeof data.response.data === "string") {
            errorMsg = data.response.data;
          } else if (typeof data.error === "string") {
            errorMsg = data.error;
          } else if (typeof data.message === "string") {
            errorMsg = data.message;
          } else if (data.response && typeof data.response === "object") {
            errorMsg = JSON.stringify(data.response);
          }
        }
        return {
          status: "error",
          tx,
          message: errorMsg
        };
      }

      tx.status = "PENDING";
      tx.confirmationCount = 0;
      if (params.onStateChange) params.onStateChange(tx);

      PortfolioManager.addTransaction({
        id: tx.id,
        type: "WITHDRAW",
        symbol: tx.symbol,
        networkId: tx.networkId,
        amount: tx.amount,
        estimatedReceive: tx.estimatedReceive,
        fee: tx.fee,
        status: "PENDING",
        confirmationCount: 0,
        totalConfirmationsRequired: 1,
        timestamp: tx.timestamp,
        destinationAddress: tx.destinationAddress
      });

      return {
        status: "success",
        tx,
        message: "Withdrawal request submitted successfully to Hyperliquid Mainnet."
      };
    } catch (err: any) {
      tx.status = "FAILED";
      if (params.onStateChange) params.onStateChange(tx);
      const errMsg = err?.message || "Withdrawal failed or signature was cancelled.";
      return {
        status: "error",
        tx,
        message: errMsg
      };
    }
  }

  public async executeTransfer(params: {
    amount: number;
    direction: "spot_to_perp" | "perp_to_spot";
  }): Promise<{ status: "success" | "error"; message: string }> {
    const { amount, direction } = params;

    const account = web3Manager.getState().address;
    if (!account || !account.startsWith("0x")) {
      return {
        status: "error",
        message: "Please connect an active Web3 wallet (MetaMask / Rabby / WalletConnect) to execute real on-chain transfers on Hyperliquid."
      };
    }

    if (amount <= 0) {
      return {
        status: "error",
        message: "Please enter a valid transfer amount greater than 0 USDC."
      };
    }

    const nonce = Date.now();
    const toPerp = direction === "spot_to_perp";
    const activeChainId = web3Manager.getState().chainId || 42161;
    const signatureChainId = "0x" + Number(activeChainId).toString(16);

    const domain = {
      name: "HyperliquidSignTransaction",
      version: "1",
      chainId: activeChainId,
      verifyingContract: "0x0000000000000000000000000000000000000000" as `0x${string}`
    };

    const types = {
      "HyperliquidTransaction:UsdClassTransfer": [
        { name: "hyperliquidChain", type: "string" },
        { name: "amount", type: "string" },
        { name: "toPerp", type: "bool" },
        { name: "nonce", type: "uint64" }
      ]
    };

    const message = {
      hyperliquidChain: "Mainnet",
      amount: amount.toString(),
      toPerp: toPerp,
      nonce: BigInt(nonce)
    };

    try {
      const sigHex = await web3Manager.signEIP712TypedData(
        domain,
        types,
        "HyperliquidTransaction:UsdClassTransfer",
        message
      );

      if (!sigHex) {
        return {
          status: "error",
          message: "Transfer signature request was rejected or failed."
        };
      }

      const cleanSig = sigHex.slice(2);
      const r = "0x" + cleanSig.slice(0, 64);
      const s = "0x" + cleanSig.slice(64, 128);
      let v = parseInt(cleanSig.slice(128, 130), 16);
      if (v < 27) v += 27;

      const payload = {
        action: {
          type: "usdClassTransfer",
          signatureChainId: signatureChainId,
          hyperliquidChain: "Mainnet",
          amount: amount.toString(),
          toPerp: toPerp,
          nonce: nonce
        },
        nonce: nonce,
        signature: { r, s, v }
      };

      const res = await fetch("/api/hyperliquid/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || (data && data.status === "err") || (data && data.error)) {
        let errorMsg = "Hyperliquid transfer request failed.";
        if (data) {
          if (typeof data.response === "string") {
            errorMsg = data.response;
          } else if (data.response && typeof data.response.data === "string") {
            errorMsg = data.response.data;
          } else if (typeof data.error === "string") {
            errorMsg = data.error;
          } else if (typeof data.message === "string") {
            errorMsg = data.message;
          } else if (data.response && typeof data.response === "object") {
            errorMsg = JSON.stringify(data.response);
          }
        }
        if (errorMsg.toLowerCase().includes("unified account")) {
          await this.syncRealTimeHyperliquidState(account);
        }
        return {
          status: "error",
          message: errorMsg
        };
      }

      // Sync real on-chain clearinghouse balances immediately
      await this.syncRealTimeHyperliquidState(account);

      const txId = "tx-trans-" + Math.random().toString(36).slice(2, 8);
      PortfolioManager.addTransaction({
        id: txId,
        type: "TRANSFER",
        symbol: "USDC",
        amount,
        estimatedReceive: amount,
        fee: 0,
        status: "CONFIRMED",
        confirmationCount: 1,
        totalConfirmationsRequired: 1,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      });

      return {
        status: "success",
        message: `Successfully transferred ${amount} USDC from ${toPerp ? "Spot" : "Perp"} to ${toPerp ? "Perp" : "Spot"} on Hyperliquid Mainnet!`
      };
    } catch (err: any) {
      console.error("[hyperliquidService] Transfer execution error:", err);
      const errMsg = err?.message || "Transfer signature was rejected or failed.";
      return {
        status: "error",
        message: errMsg
      };
    }
  }

  private resolveAccountSymbol(coin: string, dex: string = ""): string {
    const rawCoin = String(coin || "").trim();

    if (!rawCoin) return "UNKNOWN";

    if (rawCoin.startsWith("@")) {
      const spotPairIndex =
        Number(rawCoin.slice(1));

      if (
        Number.isInteger(spotPairIndex) &&
        spotPairIndex >= 0
      ) {
        const spotWireAssetId =
          10000 + spotPairIndex;

        const spotMeta =
          MarketRegistryService
            .getMarketsByType("SPOT")
            .find(
              (market) =>
                market.wireAssetId ===
                spotWireAssetId
            );

        if (spotMeta?.symbol) {
          return spotMeta.symbol;
        }
      }
    }

    if (dex) {
      const normalizedCoin =
        rawCoin.toUpperCase();

      const normalizedDex =
        dex.trim();

      const dexMarkets =
        MarketRegistryService
          .getMarketsByType("PERPS")
          .filter(
            (market) =>
              market.dex ===
              normalizedDex
          );

      const matched =
        dexMarkets.find(
          (market) => {
            const marketSymbol =
              String(
                market.symbol || ""
              ).toUpperCase();

            return (
              marketSymbol ===
                normalizedCoin ||
              marketSymbol ===
                `${normalizedCoin}-PERP` ||
              marketSymbol.endsWith(
                `:${normalizedCoin}`
              )
            );
          }
        );

      if (matched?.symbol) {
        return matched.symbol;
      }
    }

    const spotMeta =
      MarketRegistryService
        .getSpotMarket(rawCoin);

    if (spotMeta?.symbol) {
      return spotMeta.symbol;
    }

    const perpMeta =
      MarketRegistryService
        .getPerpMarket(rawCoin);

    if (perpMeta?.symbol) {
      return perpMeta.symbol;
    }

    return rawCoin.toUpperCase();
  }

  private resolveFillSymbol(
    coin: string
  ): string {
    const rawCoin =
      String(coin || "").trim();

    if (!rawCoin) {
      return "UNKNOWN";
    }

    if (
      !rawCoin.startsWith("@") &&
      rawCoin.includes(":")
    ) {
      const separatorIndex =
        rawCoin.indexOf(":");

      const dex =
        rawCoin
          .slice(
            0,
            separatorIndex
          )
          .trim();

      const dexCoin =
        rawCoin
          .slice(
            separatorIndex + 1
          )
          .trim();

      if (
        dex &&
        dexCoin
      ) {
        return this
          .resolveAccountSymbol(
            dexCoin,
            dex
          );
      }
    }

    return this
      .resolveAccountSymbol(
        rawCoin,
        ""
      );
  }

  private mapHyperliquidUserFills(
    fills: any[]
  ): TradeHistoryItem[] {
    if (!Array.isArray(fills)) {
      return [];
    }

    return fills
      .map((fill: any): TradeHistoryItem | null => {
        const rawCoin =
          String(
            fill?.coin || ""
          ).trim();

        const timestampMs =
          Number(fill?.time);

        const price =
          Number.parseFloat(
            String(
              fill?.px ?? "0"
            )
          );

        const size =
          Number.parseFloat(
            String(
              fill?.sz ?? "0"
            )
          );

        const fee =
          Number.parseFloat(
            String(
              fill?.fee ?? "0"
            )
          );

        const closedPnl =
          Number.parseFloat(
            String(
              fill?.closedPnl ??
                "0"
            )
          );

        if (
          !Number.isFinite(
            timestampMs
          ) ||
          timestampMs <= 0 ||
          !Number.isFinite(price) ||
          price <= 0 ||
          !Number.isFinite(size) ||
          size <= 0
        ) {
          return null;
        }

        let side:
          "BUY" | "SELL";

        if (fill?.side === "B") {
          side = "BUY";
        } else if (
          fill?.side === "A"
        ) {
          side = "SELL";
        } else {
          return null;
        }

        const hash =
          String(
            fill?.hash || ""
          ).trim();

        const tid =
          String(
            fill?.tid ?? ""
          ).trim();

        const oid =
          String(
            fill?.oid ?? ""
          ).trim();

        const uniqueId =
          hash && tid
            ? `${hash}:${tid}`
            : tid
              ? `tid:${tid}`
              : hash
                ? `hash:${hash}`
                : `oid:${oid}:${timestampMs}:${price}:${size}`;

        const isSpot:
          boolean | undefined =
          rawCoin.startsWith("@")
            ? true
            : rawCoin.includes(":")
              ? false
              : undefined;

        return {
          id: uniqueId,
          symbol:
            this.resolveFillSymbol(
              rawCoin
            ),
          side,
          price,
          size,
          value:
            price * size,
          fee:
            Number.isFinite(fee)
              ? fee
              : 0,
          timestamp:
            new Date(
              timestampMs
            ).toLocaleTimeString(
              [],
              {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              }
            ),
          timestampMs,
          pnl:
            Number.isFinite(
              closedPnl
            )
              ? closedPnl
              : 0,
          isSpot,
        } satisfies TradeHistoryItem;
      })
      .filter(
        (
          item
        ): item is TradeHistoryItem =>
          item !== null
      )
      .sort(
        (a, b) =>
          Number(
            b.timestampMs || 0
          ) -
          Number(
            a.timestampMs || 0
          )
      );
  }

  private mergeTradeHistory(
    existing:
      TradeHistoryItem[],
    incoming:
      TradeHistoryItem[]
  ): TradeHistoryItem[] {
    const byId =
      new Map<
        string,
        TradeHistoryItem
      >();

    existing.forEach(
      (item) => {
        byId.set(
          item.id,
          item
        );
      }
    );

    incoming.forEach(
      (item) => {
        byId.set(
          item.id,
          item
        );
      }
    );

    return Array
      .from(
        byId.values()
      )
      .sort(
        (a, b) =>
          Number(
            b.timestampMs || 0
          ) -
          Number(
            a.timestampMs || 0
          )
      )
      .slice(0, 2000);
  }

  private async refreshRealTradeHistory(
    walletAddress: string,
    force: boolean = false
  ): Promise<void> {
    const normalizedWallet =
      String(
        walletAddress || ""
      )
        .trim()
        .toLowerCase();

    if (
      !/^0x[a-f0-9]{40}$/.test(
        normalizedWallet
      )
    ) {
      this.userFillsSyncGeneration +=
        1;

      this.userFillsSyncWallet =
        "";

      this.lastUserFillsSyncAt =
        0;

      this.userFillsInitializedWallet =
        "";

      this.userFillsCursorTime =
        0;

      this.cachedTradeHistory =
        [];

      TradeHistoryManager
        .clearAll();

      return;
    }

    if (
      this.userFillsSyncPromise &&
      this.userFillsSyncWallet ===
        normalizedWallet
    ) {
      await this
        .userFillsSyncPromise;

      return;
    }

    const now =
      Date.now();

    if (
      !force &&
      now -
        this.lastUserFillsSyncAt <
        this.USER_FILLS_SYNC_MS
    ) {
      return;
    }

    const requestWallet =
      normalizedWallet;

    const requestGeneration =
      this.userFillsSyncGeneration;

    const task =
      (async () => {
        const requestStartedAt =
          Date.now();

        const infoClient =
          hyperliquidExchangeClient
            .getInfoClient();

        const isCurrentRequest =
          () =>
            this
              .userFillsSyncGeneration ===
            requestGeneration &&
            this.activeSyncedWallet ===
              requestWallet;

        try {
          if (
            this
              .userFillsInitializedWallet !==
            requestWallet
          ) {
            const initialFills =
              await infoClient
                .userFills({
                  user:
                    requestWallet as `0x${string}`,
                });

            if (
              !isCurrentRequest()
            ) {
              return;
            }

            const mapped =
              this
                .mapHyperliquidUserFills(
                  initialFills as any[]
                );

            if (
              !isCurrentRequest()
            ) {
              return;
            }

            this.cachedTradeHistory =
              this.mergeTradeHistory(
                [],
                mapped
              );

            this
              .userFillsInitializedWallet =
              requestWallet;

            this.userFillsCursorTime =
              requestStartedAt;
          } else {
            const cursorStart =
              Math.max(
                0,
                this
                  .userFillsCursorTime -
                  2000
              );

            const incrementalFills =
              await infoClient
                .userFillsByTime({
                  user:
                    requestWallet as `0x${string}`,
                  startTime:
                    cursorStart,
                });

            if (
              !isCurrentRequest()
            ) {
              return;
            }

            const mapped =
              this
                .mapHyperliquidUserFills(
                  incrementalFills as any[]
                );

            if (
              !isCurrentRequest()
            ) {
              return;
            }

            this.cachedTradeHistory =
              this.mergeTradeHistory(
                this
                  .cachedTradeHistory,
                mapped
              );

            const newestFillTime =
              mapped.reduce(
                (
                  latest,
                  item
                ) =>
                  Math.max(
                    latest,
                    Number(
                      item.timestampMs ||
                        0
                    )
                  ),
                0
              );

            this.userFillsCursorTime =
              Math.max(
                this
                  .userFillsCursorTime,
                requestStartedAt,
                newestFillTime
              );
          }

          if (
            !isCurrentRequest()
          ) {
            return;
          }

          this.lastUserFillsSyncAt =
            Date.now();

          TradeHistoryManager
            .replaceAllFromHyperliquid(
              this
                .cachedTradeHistory
            );
        } catch (err) {
          if (
            !isCurrentRequest()
          ) {
            return;
          }

          this.lastUserFillsSyncAt =
            Date.now();

          console.warn(
            "[hyperliquidService] Error syncing verified Hyperliquid user fills:",
            err
          );

          TradeHistoryManager
            .replaceAllFromHyperliquid(
              this
                .cachedTradeHistory
            );
        }
      })();

    this.userFillsSyncPromise =
      task;

    this.userFillsSyncWallet =
      requestWallet;

    try {
      await task;
    } finally {
      if (
        this
          .userFillsSyncPromise ===
        task
      ) {
        this
          .userFillsSyncPromise =
          null;

        if (
          this
            .userFillsSyncWallet ===
          requestWallet
        ) {
          this.userFillsSyncWallet =
            "";
        }
      }
    }
  }

  private mapHyperliquidPositions(
    clearinghouseState: any,
    dex: string = ""
  ): any[] {
    const assetPositions =
      Array.isArray(clearinghouseState?.assetPositions)
        ? clearinghouseState.assetPositions
        : [];

    return assetPositions
      .map((assetPosition: any) => {
        const position =
          assetPosition?.position;

        if (!position) {
          return null;
        }

        const signedSize =
          Number.parseFloat(
            String(position.szi ?? "0")
          );

        if (
          !Number.isFinite(signedSize) ||
          signedSize === 0
        ) {
          return null;
        }

        const size =
          Math.abs(signedSize);

        const entryPrice =
          Number.parseFloat(
            String(position.entryPx ?? "0")
          ) || 0;

        const positionValue =
          Math.abs(
            Number.parseFloat(
              String(position.positionValue ?? "0")
            ) || 0
          );

        const markPrice =
          size > 0 && positionValue > 0
            ? positionValue / size
            : entryPrice;

        const unrealizedPnl =
          Number.parseFloat(
            String(position.unrealizedPnl ?? "0")
          ) || 0;

        const returnOnEquity =
          Number.parseFloat(
            String(position.returnOnEquity ?? "0")
          ) || 0;

        const leverage =
          Number(position.leverage?.value) > 0
            ? Number(position.leverage.value)
            : 1;

        const margin =
          Number.parseFloat(
            String(position.marginUsed ?? "0")
          ) || 0;

        const liquidationPrice =
          position.liquidationPx === null ||
          position.liquidationPx === undefined
            ? 0
            : Number.parseFloat(
                String(position.liquidationPx)
              ) || 0;

        const symbol =
          this.resolveAccountSymbol(
            String(position.coin || ""),
            dex
          );

        const side =
          signedSize > 0 ? "LONG" : "SHORT";

        return {
          id: `${dex || "default"}:${String(
            position.coin || symbol
          )}`,
          symbol,
          type: side,
          side,
          size,
          entryPrice,
          markPrice,
          liqPrice: liquidationPrice,
          liquidationPrice,
          unrealizedPnl,
          unrealizedPnlPercent:
            returnOnEquity * 100,
          leverage,
          margin,
          marginType:
            position.leverage?.type === "isolated"
              ? "Isolated"
              : "Cross",
          marginMode:
            position.leverage?.type === "isolated"
              ? "Isolated"
              : "Cross",
          dex: dex || "",
          coin: String(position.coin || ""),
        } as any;
      })
      .filter(Boolean);
  }

  private mapHyperliquidOpenOrders(
    orders: any[],
    dex: string = ""
  ): any[] {
    if (!Array.isArray(orders)) {
      return [];
    }

    return orders.map((order: any) => {
      const price =
        Number.parseFloat(
          String(order.limitPx ?? "0")
        ) || 0;

      const size =
        Number.parseFloat(
          String(order.sz ?? "0")
        ) || 0;

      const originalSize =
        Number.parseFloat(
          String(order.origSz ?? order.sz ?? "0")
        ) || size;

      const filled =
        Math.max(0, originalSize - size);

      const symbol =
        this.resolveAccountSymbol(
          String(order.coin || ""),
          dex
        );

      let type:
        | "LIMIT"
        | "STOP_LIMIT"
        | "TAKE_PROFIT" =
        "LIMIT";

      const exchangeOrderType =
        String(order.orderType || "");

      if (
        exchangeOrderType.startsWith(
          "Take Profit"
        )
      ) {
        type = "TAKE_PROFIT";
      } else if (
        exchangeOrderType.startsWith("Stop")
      ) {
        type = "STOP_LIMIT";
      }

      const triggerPrice =
        Number.parseFloat(
          String(order.triggerPx ?? "0")
        );

      const tif =
        order.tif === "Ioc"
          ? "IOC"
          : order.tif === "Alo"
            ? "ALO"
            : "GTC";

      return {
        id: String(order.oid),
        symbol,
        side:
          order.side === "B"
            ? "BUY"
            : "SELL",
        type,
        price,
        size,
        filled,
        total: size * price,
        triggerPrice:
          Number.isFinite(triggerPrice) &&
          triggerPrice > 0
            ? triggerPrice
            : undefined,
        time: new Date(
          Number(order.timestamp) || Date.now()
        ).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        timestamp:
          Number(order.timestamp) || 0,
        reduceOnly:
          Boolean(order.reduceOnly),
        timeInForce: tif,
        status: "OPEN",
        dex: dex || "",
        coin: String(order.coin || ""),
        cloid: order.cloid ?? undefined,
        exchangeOrderType,
      } as any;
    });
  }

  private async getCachedPerpDexNames(
    forceRefresh: boolean = false
  ): Promise<string[]> {
    const now = Date.now();

    if (
      !forceRefresh &&
      this.cachedPerpDexNames.length > 0 &&
      now - this.lastPerpDexListRefreshAt <
        this.PERP_DEX_CACHE_MS
    ) {
      return [...this.cachedPerpDexNames];
    }

    const infoClient =
      hyperliquidExchangeClient.getInfoClient();

    const perpDexs =
      await infoClient.perpDexs();

    this.cachedPerpDexNames =
      Array.from(
        new Set(
          perpDexs
            .filter(
              (dex: any) =>
                dex &&
                typeof dex.name === "string" &&
                dex.name.trim().length > 0
            )
            .map(
              (dex: any) =>
                String(dex.name).trim()
            )
        )
      );

    this.lastPerpDexListRefreshAt = now;

    return [...this.cachedPerpDexNames];
  }

  public async syncRealTimeHyperliquidState(
    walletAddress: string,
    forceFullSync: boolean = false
  ): Promise<{
    perpUsdc: number;
    spotUsdc: number;
    altcoins: Record<string, number>;
    accountMode: PortfolioAccountMode;
  }> {
    const normalizedWallet =
      String(walletAddress || "")
        .trim()
        .toLowerCase();

    if (
      !/^0x[a-f0-9]{40}$/.test(
        normalizedWallet
      )
    ) {
      this.activeSyncedWallet = null;
      this.cachedHip3Positions = [];
      this.cachedHip3OpenOrders = [];
      this.lastHip3AccountSyncAt = 0;
      this.isHip3SyncDegraded = false;
      this.lastHip3SyncError = null;

      PortfolioManager.setRealOnChainBalances(
        0,
        0,
        {},
        "UNKNOWN"
      );

      PositionManager.replaceAllFromHyperliquid(
        []
      );

      OrderManager.replaceAllFromHyperliquid(
        []
      );

      this.userFillsSyncGeneration += 1;
      this.userFillsSyncWallet = "";
      this.lastUserFillsSyncAt = 0;
      this.userFillsInitializedWallet = "";
      this.userFillsCursorTime = 0;
      this.cachedTradeHistory = [];
      TradeHistoryManager.clearAll();

      this.lastAccountSyncResult = {
        perpUsdc: 0,
        spotUsdc: 0,
        altcoins: {},
        accountMode: "UNKNOWN",
      };

      return {
        ...this.lastAccountSyncResult,
      };
    }

    if (
      this.activeSyncedWallet !==
      normalizedWallet
    ) {
      this.activeSyncedWallet =
        normalizedWallet;

      this.lastAccountSyncAt = 0;
      this.lastHip3AccountSyncAt = 0;
      this.cachedHip3Positions = [];
      this.cachedHip3OpenOrders = [];
      this.isHip3SyncDegraded = false;
      this.lastHip3SyncError = null;

      PortfolioManager.setRealOnChainBalances(
        0,
        0,
        {},
        "UNKNOWN"
      );

      PositionManager.replaceAllFromHyperliquid(
        []
      );

      OrderManager.replaceAllFromHyperliquid(
        []
      );

      this.userFillsSyncGeneration += 1;
      this.userFillsSyncWallet = "";
      this.lastUserFillsSyncAt = 0;
      this.userFillsInitializedWallet = "";
      this.userFillsCursorTime = 0;
      this.cachedTradeHistory = [];
      TradeHistoryManager.clearAll();

      this.lastAccountSyncResult = {
        perpUsdc: 0,
        spotUsdc: 0,
        altcoins: {},
        accountMode: "UNKNOWN",
      };
    }

    const now = Date.now();

    if (
      !forceFullSync &&
      this.accountSyncInFlight
    ) {
      return this.accountSyncInFlight;
    }

    if (
      !forceFullSync &&
      now - this.lastAccountSyncAt <
        this.ACCOUNT_SYNC_THROTTLE_MS
  ) {
      return {
        ...this.lastAccountSyncResult,
        altcoins: {
          ...this.lastAccountSyncResult.altcoins,
        },
      };
    }

    const syncPromise = (async () => {
      const infoClient =
        hyperliquidExchangeClient.getInfoClient();

      const user =
        normalizedWallet as `0x${string}`;

      let defaultPerpState: any = null;
      let spotState: any = null;

      try {
        defaultPerpState = await infoClient.clearinghouseState({
          user,
        });
      } catch (perpError) {
        try {
          const res = await fetch("https://api.hyperliquid.xyz/info", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "clearinghouseState", user }),
          });
          if (res.ok) {
            defaultPerpState = await res.json();
          }
        } catch (fallbackError) {
          console.warn(
            "[hyperliquidService] Direct fetch fallback clearinghouseState failed:",
            fallbackError
          );
        }
      }

      try {
        spotState = await infoClient.spotClearinghouseState({
          user,
        });
      } catch (spotError) {
        try {
          const res = await fetch("https://api.hyperliquid.xyz/info", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "spotClearinghouseState", user }),
          });
          if (res.ok) {
            spotState = await res.json();
          }
        } catch (fallbackError) {
          console.warn(
            "[hyperliquidService] Direct fetch fallback spotClearinghouseState failed:",
            fallbackError
          );
        }
      }

      let accountAbstraction: any = null;
      let dexAbstraction: any = null;

      try {
        [accountAbstraction, dexAbstraction] = await Promise.all([
          infoClient.userAbstraction({
            user,
          }),
          infoClient.userDexAbstraction({
            user,
          }),
        ]);
      } catch (abstractionError) {
        // Abstraction query non-blocking
      }

      let accountMode: PortfolioAccountMode = "STANDARD";

      if (accountAbstraction !== null && accountAbstraction !== undefined) {
        if (accountAbstraction === "unifiedAccount") {
          accountMode = "UNIFIED";
        } else if (accountAbstraction === "portfolioMargin") {
          accountMode = "PORTFOLIO_MARGIN";
        } else if (accountAbstraction === "dexAbstraction") {
          accountMode = "DEX_ABSTRACTION";
        } else if (accountAbstraction === "default" && dexAbstraction === true) {
          accountMode = "DEX_ABSTRACTION";
        } else {
          accountMode = "STANDARD";
        }
      } else if (
        this.lastAccountSyncResult?.accountMode &&
        this.lastAccountSyncResult.accountMode !== "UNKNOWN"
      ) {
        accountMode = this.lastAccountSyncResult.accountMode;
      }

      let perpUsdc = 0;

      if (
        defaultPerpState?.marginSummary
          ?.accountValue !== undefined
      ) {
        perpUsdc =
          Number.parseFloat(
            String(
              defaultPerpState.marginSummary
                .accountValue
            )
          ) || 0;
      } else if (
        defaultPerpState?.crossMarginSummary
          ?.accountValue !== undefined
      ) {
        perpUsdc =
          Number.parseFloat(
            String(
              defaultPerpState.crossMarginSummary
                .accountValue
            )
          ) || 0;
      } else if (
        defaultPerpState?.withdrawable !==
        undefined
      ) {
        perpUsdc =
          Number.parseFloat(
            String(
              defaultPerpState.withdrawable
            )
          ) || 0;
      }

      let spotUsdc = 0;

      const altcoins: Record<
        string,
        number
      > = {};

      if (
        Array.isArray(spotState?.balances)
      ) {
        spotState.balances.forEach(
          (balance: any) => {
            if (!balance) {
              return;
            }

            const coin =
              String(balance.coin || "")
                .trim()
                .toUpperCase();

            const total =
              Number.parseFloat(
                String(balance.total ?? balance.hold ?? "0")
              ) || 0;

            if (coin === "USDC" || coin === "USDC.E" || coin.startsWith("USDC")) {
              spotUsdc = Math.max(
                spotUsdc,
                total
              );
              return;
            }

            if (coin) {
              altcoins[coin] =
                Math.max(0, total);
            }
          }
        );
      }

      // Immediately commit real on-chain balance and account mode to UI without waiting for HIP-3 or history
      PortfolioManager.setRealOnChainBalances(
        perpUsdc,
        spotUsdc,
        altcoins,
        accountMode
      );

      const defaultPositions =
        this.mapHyperliquidPositions(
          defaultPerpState,
          ""
        );

      let mappedDefaultOrders: any[] = [];
      try {
        const defaultOpenOrders =
          await infoClient.frontendOpenOrders({
            user,
          });

        mappedDefaultOrders =
          this.mapHyperliquidOpenOrders(
            (defaultOpenOrders || []) as any[],
            ""
          );
      } catch (ordersError) {
        console.warn(
          "[hyperliquidService] Default frontendOpenOrders query failed; isolated from balance sync:",
          ordersError
        );
      }

      const shouldRefreshHip3 =
        forceFullSync ||
        Date.now() -
          this.lastHip3AccountSyncAt >=
          this.HIP3_ACCOUNT_SYNC_MS;

      if (shouldRefreshHip3) {
        try {
          const dexNames =
            await this.getCachedPerpDexNames(
              forceFullSync
            );

          const dexResults =
            await Promise.all(
              dexNames.map(
                async (dexName) => {
                  const [
                    state,
                    orders,
                  ] = await Promise.all([
                    infoClient.clearinghouseState(
                      {
                        user,
                        dex: dexName,
                      }
                    ),
                    infoClient.frontendOpenOrders(
                      {
                        user,
                        dex: dexName,
                      }
                    ),
                  ]);

                  return {
                    dexName,
                    state,
                    orders,
                  };
                }
              )
            );

          this.cachedHip3Positions =
            dexResults.flatMap(
              ({
                dexName,
                state,
              }) =>
                this.mapHyperliquidPositions(
                  state,
                  dexName
                )
            );

          this.cachedHip3OpenOrders =
            dexResults.flatMap(
              ({
                dexName,
                orders,
              }) =>
                this.mapHyperliquidOpenOrders(
                  orders as any[],
                  dexName
                )
            );

          this.lastHip3AccountSyncAt =
            Date.now();
          this.isHip3SyncDegraded = false;
          this.lastHip3SyncError = null;
        } catch (hip3Error) {
          this.isHip3SyncDegraded = true;
          this.lastHip3SyncError =
            hip3Error instanceof Error
              ? hip3Error.message
              : String(hip3Error);

          console.warn(
            "[hyperliquidService] HIP-3 account refresh failed; retaining last verified HIP-3 snapshot:",
            hip3Error
          );
        }
      }

      const mergedPositions = [
        ...defaultPositions,
        ...this.cachedHip3Positions,
      ];

      const orderMap =
        new Map<string, any>();

      [
        ...mappedDefaultOrders,
        ...this.cachedHip3OpenOrders,
      ].forEach((order: any) => {
        const key =
          `${order.dex || "default"}:${order.id}:${order.coin || order.symbol}`;

        orderMap.set(key, order);
      });

      const mergedOrders =
        Array.from(orderMap.values());

      PortfolioManager.setRealOnChainBalances(
        perpUsdc,
        spotUsdc,
        altcoins,
        accountMode
      );

      PositionManager.replaceAllFromHyperliquid(
        mergedPositions as any
      );

      OrderManager.replaceAllFromHyperliquid(
        mergedOrders as any
      );

      await this.refreshRealTradeHistory(
        normalizedWallet,
        forceFullSync
      );

      const result = {
        perpUsdc,
        spotUsdc,
        altcoins,
        accountMode,
      };

      this.lastAccountSyncAt =
        Date.now();

      this.lastAccountSyncResult = {
        perpUsdc,
        spotUsdc,
        altcoins: {
          ...altcoins,
        },
        accountMode,
      };

      return result;
    })();

    this.accountSyncInFlight =
      syncPromise;

    try {
      return await syncPromise;
    } catch (err) {
      console.warn(
        "[hyperliquidService] Error syncing verified Hyperliquid account state:",
        err
      );

      return {
        ...this.lastAccountSyncResult,
        altcoins: {
          ...this.lastAccountSyncResult.altcoins,
        },
      };
    } finally {
      if (
        this.accountSyncInFlight ===
        syncPromise
      ) {
        this.accountSyncInFlight = null;
      }
    }
  }

  public async getTransactionHistory(): Promise<HyperliquidTransaction[]> {
    const rawTx = PortfolioManager.getTransactionHistory();
    return rawTx as HyperliquidTransaction[];
  }
}

export const hyperliquidService = new FreshExchangeService();
