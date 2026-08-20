/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TokenMetadata } from "../../types";

export interface PortfolioBalances {
  balanceUSDC: number;
  tokenBalances: Record<string, number>;
}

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
  private accountMode: "ISOLATED" | "UNIFIED" = "UNIFIED"; // Default to Unified Account Mode on Hyperliquid L1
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
        // Hyperliquid L1 operates in UNIFIED mode by default
        this.accountMode = "UNIFIED";
      } catch (e) {
        /* ignore */
      }
    }
  }

  public getAccountMode(): "ISOLATED" | "UNIFIED" {
    return "UNIFIED";
  }

  public setAccountMode(mode: "ISOLATED" | "UNIFIED") {
    this.accountMode = "UNIFIED";
    this.notifyListeners();
  }

  public setRealOnChainBalances(
    perpUsdc: number,
    spotUsdc: number,
    tokenBals: Record<string, number> = {},
    unifiedAccount: boolean = true
  ) {
    const safePerpUsdc =
      Number.isFinite(perpUsdc) && perpUsdc > 0 ? perpUsdc : 0;

    const safeSpotUsdc =
      Number.isFinite(spotUsdc) && spotUsdc > 0 ? spotUsdc : 0;

    const authoritativeUsdc =
      unifiedAccount ? safeSpotUsdc : safePerpUsdc;

    const nextTokenBalances: Record<string, number> = {
      USDC: authoritativeUsdc,
    };

    Object.entries(tokenBals).forEach(([symbol, amount]) => {
      const normalizedSymbol = symbol.trim().toUpperCase();
      const normalizedAmount =
        Number.isFinite(amount) && amount > 0 ? amount : 0;

      if (
        normalizedSymbol &&
        normalizedSymbol !== "USDC"
      ) {
        nextTokenBalances[normalizedSymbol] = normalizedAmount;
      }
    });

    this.balances.balanceUSDC = authoritativeUsdc;
    this.balances.tokenBalances = nextTokenBalances;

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

  public getAvailableBalance(reservedPerpMargin: number): number {
    if (this.accountMode === "UNIFIED") {
      const totalUsdc = Math.max(this.balances.balanceUSDC || 0, this.balances.tokenBalances.USDC || 0);
      return Math.max(0, totalUsdc - reservedPerpMargin);
    }
    // Isolated Mode: Available Perpetual balance is strictly Perpetual USDC minus reserved margin
    return Math.max(0, (this.balances.balanceUSDC || 0) - reservedPerpMargin);
  }

  public getPortfolioValue(tokens: TokenMetadata[], unrealizedPerpPnl: number): number {
    let totalUsdc = 0;
    if (this.accountMode === "UNIFIED") {
      totalUsdc = Math.max(this.balances.balanceUSDC || 0, this.balances.tokenBalances.USDC || 0);
    } else {
      totalUsdc = (this.balances.balanceUSDC || 0) + (this.balances.tokenBalances.USDC || 0);
    }
    let value = totalUsdc + unrealizedPerpPnl;
    Object.keys(this.balances.tokenBalances).forEach((symbol) => {
      if (symbol === "USDC") return;
      const amount = this.balances.tokenBalances[symbol];
      const token = tokens.find((t) => t.symbol === symbol);
      const price = token ? token.price : 0;
      value += amount * price;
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
