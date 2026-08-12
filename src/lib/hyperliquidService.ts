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
import { PortfolioManager, PortfolioTransaction } from "./exchange/PortfolioManager";
import { PositionManager } from "./exchange/PositionManager";
import { OrderManager } from "./exchange/OrderManager";
import { hyperliquidSDK } from "./exchange/HyperliquidSDK";
import { Position, OpenOrder } from "../types";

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
          PortfolioManager.setAccountMode("UNIFIED");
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

  public async syncRealTimeHyperliquidState(walletAddress: string): Promise<{
    perpUsdc: number;
    spotUsdc: number;
    altcoins: Record<string, number>;
  }> {
    if (!walletAddress || !walletAddress.startsWith("0x")) {
      PortfolioManager.setRealOnChainBalances(0, 0, {});
      PositionManager.setRealPositions([]);
      OrderManager.setRealOpenOrders([]);
      return { perpUsdc: 0, spotUsdc: 0, altcoins: {} };
    }

    try {
      const [perpState, spotState, rawOpenOrders] = await Promise.all([
        hyperliquidSDK.fetchClearinghouseState(walletAddress),
        hyperliquidSDK.fetchSpotState(walletAddress),
        fetch("/api/hyperliquid/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "openOrders", user: walletAddress.toLowerCase() })
        }).then(res => res.ok ? res.json() : []).catch(() => [])
      ]);

      let perpUsdc = 0;
      if (perpState?.marginSummary?.accountValue) {
        perpUsdc = parseFloat(perpState.marginSummary.accountValue) || 0;
      } else if (perpState?.withdrawable) {
        perpUsdc = parseFloat(perpState.withdrawable) || 0;
      }

      let spotUsdc = 0;
      const altcoins: Record<string, number> = {};

      if (spotState?.balances && Array.isArray(spotState.balances)) {
        spotState.balances.forEach((item: any) => {
          if (!item) return;
          const coinName = String(item.coin || "").toUpperCase();
          const totalVal = parseFloat(item.total || item.hold || "0") || 0;
          if (coinName === "USDC") {
            spotUsdc = totalVal;
          } else if (coinName && totalVal > 0) {
            altcoins[coinName] = totalVal;
          }
        });
      }

      // Parse real Mainnet positions
      const realPositions: Position[] = [];
      if (perpState?.assetPositions && Array.isArray(perpState.assetPositions)) {
        perpState.assetPositions.forEach((item: any) => {
          const pos = item?.position;
          if (!pos) return;
          const sz = parseFloat(pos.szi || "0");
          if (sz === 0) return;

          const isLong = sz > 0;
          const entryPx = parseFloat(pos.entryPx || "0");
          const posVal = parseFloat(pos.positionValue || "0");
          const unrealizedPnl = parseFloat(pos.unrealizedPnl || "0");
          const liqPx = pos.liquidationPx ? parseFloat(pos.liquidationPx) : (isLong ? entryPx * 0.9 : entryPx * 1.1);
          const leverage = pos.leverage?.value ? parseFloat(pos.leverage.value) : 10;
          const margin = parseFloat(pos.marginUsed || "0") || (Math.abs(posVal) / (leverage || 1));

          realPositions.push({
            id: `hl-pos-${pos.coin}-${walletAddress.slice(-4)}`,
            symbol: String(pos.coin || "BTC").toUpperCase(),
            type: isLong ? "LONG" : "SHORT",
            leverage: leverage,
            size: Math.abs(sz),
            entryPrice: entryPx,
            markPrice: entryPx,
            liqPrice: liqPx,
            margin: margin,
            unrealizedPnl: unrealizedPnl,
            unrealizedPnlPercent: margin > 0 ? (unrealizedPnl / margin) * 100 : 0,
            isSpot: false,
            status: "OPEN",
            openTime: "Mainnet"
          });
        });
      }

      // Parse real Mainnet open orders
      const realOpenOrders: OpenOrder[] = [];
      if (Array.isArray(rawOpenOrders)) {
        rawOpenOrders.forEach((item: any) => {
          if (!item) return;
          const isBuy = item.side === "B" || item.isBuy === true;
          const px = parseFloat(item.limitPx || item.px || "0");
          const sz = parseFloat(item.sz || "0");
          realOpenOrders.push({
            id: String(item.oid || Math.random()),
            symbol: String(item.coin || "BTC").toUpperCase(),
            type: "LIMIT",
            side: isBuy ? "BUY" : "SELL",
            price: px,
            size: sz,
            filled: 0,
            status: "OPEN",
            timestamp: new Date(item.timestamp || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            isSpot: false
          });
        });
      }

      PositionManager.setRealPositions(realPositions);
      OrderManager.setRealOpenOrders(realOpenOrders);
      PortfolioManager.setRealOnChainBalances(perpUsdc, spotUsdc, altcoins);
      return { perpUsdc, spotUsdc, altcoins };
    } catch (err) {
      console.warn("[hyperliquidService] Error fetching real-time Hyperliquid state:", err);
      return { perpUsdc: 0, spotUsdc: 0, altcoins: {} };
    }
  }

  public async getTransactionHistory(): Promise<HyperliquidTransaction[]> {
    const rawTx = PortfolioManager.getTransactionHistory();
    return rawTx as HyperliquidTransaction[];
  }
}

export const hyperliquidService = new FreshExchangeService();
