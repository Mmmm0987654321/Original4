/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TokenMetadata } from "../../types";

export interface PortfolioBalances {
  balanceUSDC: number;
  tokenBalances: Record<string, number>;
}

export type PortfolioAccountMode =
  | "UNKNOWN"
  | "STANDARD"
  | "DEX_ABSTRACTION"
  | "UNIFIED"
  | "PORTFOLIO_MARGIN";

export interface PortfolioTransaction {
  id: string;
  type: "DEPOSIT" | "WITHDRAW" | "TRANSFER";
  symbol: string;
  networkId?: string;
  amount: number;
  estimatedReceive: number;
  fee: number;
  status: "CONFIRMED" | "FAILED" | "PENDING" | "SIGNING" | "BROADCASTING";
  txHash?: string;
  confirmationCount: number;
  totalConfirmationsRequired: number;
  timestamp: string;
  destinationAddress?: string;
}

class PortfolioManagerService {
  private balances: PortfolioBalances = {
    balanceUSDC: 0,
    tokenBalances: {
      USDC: 0,
      BTC: 0,
      ETH: 0,
      SOL: 0,
      PURR: 0,
      ARB: 0,
    },
  };

  private txHistory: PortfolioTransaction[] = [];
  private accountMode: PortfolioAccountMode = "STANDARD";
  private listeners: Set<(balances: PortfolioBalances) => void> = new Set();

  constructor() {
    this.loadState();
    if (typeof window !== "undefined") {
      window.addEventListener("trust-shield-mode-changed", () => {
        this.notifyListeners();
      });
    }
  }

  private loadState() {
    if (typeof window !== "undefined") {
      try {
        const savedTx = localStorage.getItem("exchange_portfolio_tx_history");
        if (savedTx) {
          const parsed = JSON.parse(savedTx);
          if (Array.isArray(parsed)) {
            this.txHistory = parsed;
          }
        }
      } catch (e) {
        /* ignore */
      }
    }
  }

  public getAccountMode(): PortfolioAccountMode {
    return this.accountMode;
  }

  public setAccountMode(mode: PortfolioAccountMode) {
    this.accountMode = mode;
    this.notifyListeners();
  }

  public setRealOnChainBalances(
    perpUsdc: number,
    spotUsdc: number,
    tokenBals: Record<string, number> = {},
    accountModeOrUnified:
      | PortfolioAccountMode
      | boolean = this.accountMode
  ) {
    const safePerpUsdc =
      Number.isFinite(perpUsdc) && perpUsdc > 0
        ? perpUsdc
        : 0;

    const safeSpotUsdc =
      Number.isFinite(spotUsdc) && spotUsdc > 0
        ? spotUsdc
        : 0;

    const resolvedMode =
      typeof accountModeOrUnified === "string"
        ? accountModeOrUnified
        : this.accountMode;

    const unifiedAccount =
      typeof accountModeOrUnified === "boolean"
        ? accountModeOrUnified
        : resolvedMode === "UNIFIED" ||
          resolvedMode === "PORTFOLIO_MARGIN";

    if (typeof accountModeOrUnified === "string") {
      this.accountMode = accountModeOrUnified;
    }

    const tradingUsdc = unifiedAccount
      ? (safeSpotUsdc > 0 ? safeSpotUsdc : safePerpUsdc)
      : (safePerpUsdc > 0 ? safePerpUsdc : safeSpotUsdc);

    const nextTokenBalances: Record<string, number> = {
      USDC: safeSpotUsdc > 0 ? safeSpotUsdc : (unifiedAccount ? safePerpUsdc : 0),
    };

    Object.entries(tokenBals).forEach(
      ([symbol, amount]) => {
        const normalizedSymbol =
          symbol.trim().toUpperCase();

        const normalizedAmount =
          Number.isFinite(amount) && amount > 0
            ? amount
            : 0;

        if (
          normalizedSymbol &&
          normalizedSymbol !== "USDC"
        ) {
          nextTokenBalances[normalizedSymbol] =
            normalizedAmount;
        }
      }
    );

    this.balances.balanceUSDC = tradingUsdc;
    this.balances.tokenBalances =
      nextTokenBalances;

    this.notifyListeners();
  }

  private saveState() {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("exchange_portfolio_tx_history", JSON.stringify(this.txHistory));
      } catch (e) {
        /* ignore */
      }
    }
    this.notifyListeners();
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => listener({ ...this.balances }));
  }

  public subscribe(callback: (balances: PortfolioBalances) => void): () => void {
    this.listeners.add(callback);
    callback({ ...this.balances });
    return () => {
      this.listeners.delete(callback);
    };
  }

  public getBalances(): PortfolioBalances {
    return { ...this.balances };
  }

  public getAvailableBalance(
    reservedPerpMargin: number
  ): number {
    return Math.max(
      0,
      (this.balances.balanceUSDC || 0) -
        reservedPerpMargin
    );
  }

  public getPortfolioValue(
    tokens: TokenMetadata[],
    unrealizedPerpPnl: number
  ): number {
    const perpUsdc =
      this.balances.balanceUSDC || 0;

    const spotUsdc =
      this.balances.tokenBalances.USDC || 0;

    const separateBalanceMode =
      this.accountMode === "STANDARD" ||
      this.accountMode === "DEX_ABSTRACTION";

    let value =
      separateBalanceMode
        ? perpUsdc + spotUsdc
        : Math.max(
            perpUsdc,
            spotUsdc
          ) + unrealizedPerpPnl;

    Object.keys(
      this.balances.tokenBalances
    ).forEach((symbol) => {
      if (symbol === "USDC") return;

      const amount =
        this.balances.tokenBalances[symbol];

      const token =
        tokens.find(
          (t) => t.symbol === symbol
        );

      value +=
        amount *
        (token ? token.price : 0);
    });

    return value;
  }

  public async transfer(amount: number, direction: "spot_to_perp" | "perp_to_spot"): Promise<{ status: "success" | "error"; message: string }> {
    if (amount <= 0) {
      return { status: "error", message: "Amount must be greater than zero." };
    }
    // Route transfer directly to real Hyperliquid L1 on-chain execution
    const { hyperliquidService } = await import("../hyperliquidService");
    return hyperliquidService.executeTransfer({ amount, direction });
  }

  public getTransactionHistory(): PortfolioTransaction[] {
    return [...this.txHistory];
  }

  public addTransaction(tx: PortfolioTransaction) {
    const existingIndex = this.txHistory.findIndex((t) => t.id === tx.id);
    if (existingIndex >= 0) {
      this.txHistory[existingIndex] = tx;
    } else {
      this.txHistory.unshift(tx);
    }
    this.saveState();
  }
}

export const PortfolioManager = new PortfolioManagerService();
