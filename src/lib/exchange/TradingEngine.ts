/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Position, OpenOrder, TradeHistoryItem, TokenMetadata } from "../../types";
import { PortfolioManager } from "./PortfolioManager";
import { OrderManager } from "./OrderManager";
import { PositionManager } from "./PositionManager";
import { MarketDataManager } from "./MarketDataManager";
import { NotificationManager } from "./NotificationManager";
import { ExchangeAdapter } from "./ExchangeAdapter";
import { APILayer } from "./APILayer";
import { StorageAdapter } from "./StorageAdapter";
import { MarketRegistryService } from "./MarketRegistry";
import { TradingService } from "../backend/TradingService";

export interface TradingEngineState {
  balanceUSDC: number;
  positions: Position[];
  openOrders: OpenOrder[];
  tradeHistory: TradeHistoryItem[];
  orderHistory?: OpenOrder[];
  tokenBalances?: Record<string, number>;
}

export class ModularTradingEngine {
  private subscribers: Set<(state: TradingEngineState) => void> = new Set();
  private tradeHistory: TradeHistoryItem[] = [];

  constructor() {
    this.loadTradeHistory();
    if (typeof window !== "undefined") {
      window.addEventListener("trust-shield-mode-changed", () => {
        this.loadTradeHistory();
        this.notifySubscribers();
      });
    }
    
    // Subscribe to managers to push live updates to UI subscribers
    PortfolioManager.subscribe(() => this.notifySubscribers());
    OrderManager.subscribe(() => this.notifySubscribers());
    PositionManager.subscribe(() => this.notifySubscribers());
    MarketDataManager.subscribePrices((prices) => {
      PositionManager.updateUnrealizedPnL(prices);
      this.checkAndProcessOrderFills(prices);
    });
  }

  private cleanExpiredHistory() {
    const now = Date.now();
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    
    const initialCount = this.tradeHistory.length;
    // Filter out items older than 7 days
    this.tradeHistory = this.tradeHistory.filter(item => {
      const itemMs = (item as any).timestampMs || now;
      const ageMs = now - itemMs;
      return ageMs <= SEVEN_DAYS_MS;
    });

    if (this.tradeHistory.length !== initialCount) {
      this.saveTradeHistory();
    }
  }

  private loadTradeHistory() {
    if (typeof window !== "undefined") {
      const mode = StorageAdapter.getMode();
      if (mode === "PRIVATE" || mode === "ANONYMOUS") {
        this.tradeHistory = [];
        localStorage.removeItem("exchange_trade_history");
        return;
      }

      const saved = localStorage.getItem("exchange_trade_history");
      if (saved) {
        try {
          this.tradeHistory = JSON.parse(saved);
        } catch (e) {
          this.tradeHistory = [];
        }
      } else {
        this.tradeHistory = [];
      }
      
      this.cleanExpiredHistory();
    }
  }

  private saveTradeHistory() {
    if (typeof window !== "undefined") {
      const mode = StorageAdapter.getMode();
      if (mode === "STANDARD") {
        localStorage.setItem("exchange_trade_history", JSON.stringify(this.tradeHistory));
      } else {
        localStorage.removeItem("exchange_trade_history");
      }
    }
    this.notifySubscribers();
  }

  public clearHistory() {
    this.tradeHistory = [];
    if (typeof window !== "undefined") {
      localStorage.removeItem("exchange_trade_history");
      localStorage.removeItem("exchange_funding_history");
      localStorage.removeItem("exchange_twap_history");
    }
    this.saveTradeHistory();
  }

  private notifySubscribers() {
    const state = this.getState();
    this.subscribers.forEach((cb) => cb(state));
  }

  public subscribe(callback: (state: TradingEngineState) => void): () => void {
    this.subscribers.add(callback);
    callback(this.getState());
    return () => {
      this.subscribers.delete(callback);
    };
  }

  public getState(): TradingEngineState {
    const balances = PortfolioManager.getBalances();
    return {
      balanceUSDC: balances.balanceUSDC,
      positions: PositionManager.getPositions(),
      openOrders: OrderManager.getOpenOrders(),
      orderHistory: OrderManager.getOrderHistory(),
      tradeHistory: [...this.tradeHistory],
      tokenBalances: balances.tokenBalances,
    };
  }

  public getAvailableBalance(): number {
    const positions = PositionManager.getPositions();
    const reservedMargin = positions.reduce((sum, pos) => sum + pos.margin, 0);
    return PortfolioManager.getAvailableBalance(reservedMargin);
  }

  public getPortfolioValue(tokens: TokenMetadata[]): number {
    const positions = PositionManager.getPositions();
    const unrealizedPnl = positions.reduce((sum, pos) => sum + pos.unrealizedPnl, 0);
    return PortfolioManager.getPortfolioValue(tokens, unrealizedPnl);
  }

  public async placeOrder(params: {
    symbol: string;
    side: "BUY" | "SELL";
    size: number;
    price: number;
    isSpot: boolean;
    reduceOnly: boolean;
    leverage?: number;
    stopPrice?: number;
    tpPrice?: number;
    slPrice?: number;
    orderType?: string;
    timeInForce?: "GTC" | "IOC" | "ALO";
  }): Promise<{ status: "success" | "error"; message: string; orderId?: string }> {
    // 0. Verify Central Dynamic Market Registry Readiness
    if (!MarketRegistryService.isReady()) {
      const initErr = MarketRegistryService.getInitializationError();
      if (initErr) {
        return {
          status: "error",
          message: `Order Rejected: Market Registry initialization failed (${initErr.message}). Order submission is disabled.`,
        };
      }
      return {
        status: "error",
        message: "Order Rejected: Central Dynamic Market Registry is still initializing. Please wait.",
      };
    }

    const spotMeta = MarketRegistryService.getSpotMarket(params.symbol);
    const perpMeta = MarketRegistryService.getPerpMarket(params.symbol);
    if (!spotMeta && !perpMeta) {
      return {
        status: "error",
        message: `Order Rejected: Market '${params.symbol}' is unknown or not active on Hyperliquid.`,
      };
    }

    const isPerp = !params.isSpot;
    const lev = params.leverage || (isPerp ? 10 : 1);

    // Call real TradingService backend layer to validate order and construct Hyperliquid EIP-712 payload
    const backendRes = await TradingService.getInstance().placeOrder({
      symbol: params.symbol,
      isBuy: params.side === "BUY",
      price: params.price,
      size: params.size,
      orderType: (params.orderType as any) || "LIMIT",
      reduceOnly: params.reduceOnly,
      timeInForce: params.timeInForce || "GTC",
    });

    if (backendRes.status === "ERROR") {
      return { status: "error", message: backendRes.message };
    }

    if (isPerp) {
      this.executeFutureFill({
        symbol: params.symbol,
        side: params.side,
        size: params.size,
        price: params.price,
        leverage: lev,
        tpPrice: params.tpPrice || null,
        slPrice: params.slPrice || null,
      });
      return {
        status: "success",
        message: `Perp order executed: ${params.side} ${params.size} ${params.symbol} @ $${params.price.toLocaleString()} (${lev}x)`,
        orderId: "ord-" + Math.random().toString(36).slice(2, 8),
      };
    } else {
      const totalValue = params.price * params.size;
      const isBuy = params.side === "BUY";

      // Spot order fill recorded in history
      this.addTradeToHistory({
        id: "tx-spot-" + Math.random().toString(36).slice(2, 8),
        symbol: params.symbol,
        side: params.side,
        price: params.price,
        size: params.size,
        value: totalValue,
        fee: totalValue * 0.00025,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        isSpot: true,
      });

      NotificationManager.notifyOrderFilled(params.symbol, params.side, params.size, params.price);
      return {
        status: "success",
        message: `Spot order executed: ${params.side} ${params.size} ${params.symbol} @ $${params.price.toLocaleString()}`,
        orderId: "ord-" + Math.random().toString(36).slice(2, 8),
      };
    }
  }

  private executeFutureFill(fill: {
    symbol: string;
    side: "BUY" | "SELL";
    size: number;
    price: number;
    leverage: number;
    tpPrice?: number | null;
    slPrice?: number | null;
  }) {
    const isLong = fill.side === "BUY";
    const margin = (fill.size * fill.price) / fill.leverage;

    const newPosition: Position = {
      id: "pos-" + Math.random().toString(36).slice(2, 8),
      symbol: fill.symbol,
      type: isLong ? "LONG" : "SHORT",
      leverage: fill.leverage,
      size: fill.size,
      entryPrice: fill.price,
      markPrice: fill.price,
      liqPrice: isLong ? fill.price * 0.91 : fill.price * 1.09,
      margin,
      unrealizedPnl: 0,
      unrealizedPnlPercent: 0,
      isSpot: false,
      status: "OPEN",
      openTime: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      tpPrice: fill.tpPrice,
      slPrice: fill.slPrice,
    };

    PositionManager.addOrUpdatePosition(newPosition);
    
    // Add trade to history
    this.addTradeToHistory({
      id: "tx-" + Math.random().toString(36).slice(2, 8),
      symbol: fill.symbol,
      side: isLong ? "LONG" : "SHORT",
      price: fill.price,
      size: fill.size,
      value: fill.price * fill.size,
      fee: fill.price * fill.size * 0.00025,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      isSpot: false,
    });

    NotificationManager.notifyOrderFilled(fill.symbol, fill.side, fill.size, fill.price);
  }

  public async cancelOrder(orderId: string): Promise<{ status: "success" | "error"; message: string }> {
    const order = OrderManager.cancelOrder(orderId);
    if (order) {
      NotificationManager.notifyOrderCancelled(order.symbol, order.side, order.size);
      return { status: "success", message: "Order cancelled successfully." };
    }
    return { status: "error", message: "Order not found." };
  }

  public async closePosition(positionId: string, exitPrice?: number, closeSize?: number): Promise<{ status: "success" | "error"; message: string }> {
    const pos = PositionManager.closePosition(positionId);
    if (pos) {
      const price = exitPrice || MarketDataManager.getPrice(pos.symbol);
      const isLong = pos.type === "LONG";
      const diff = isLong ? price - pos.entryPrice : pos.entryPrice - price;
      const profit = diff * pos.size;

      // Return capital calculated
      const returnCapital = pos.margin + profit;

      // Log trade close
      this.addTradeToHistory({
        id: "tx-close-" + Math.random().toString(36).slice(2, 8),
        symbol: pos.symbol,
        side: isLong ? "SHORT" : "LONG", // Closing trade side
        price,
        size: pos.size,
        value: price * pos.size,
        fee: price * pos.size * 0.00025,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        entryPrice: pos.entryPrice,
        exitPrice: price,
        pnl: profit,
        pnlPercent: (profit / pos.margin) * 100,
        openTime: pos.openTime || "N/A",
        closeTime: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        isSpot: false,
      });

      NotificationManager.notify(
        "Position Closed",
        `Closed ${pos.type} ${pos.symbol} position at $${price.toLocaleString()} with PnL: $${profit.toFixed(2)}`,
        profit >= 0 ? "success" : "warning"
      );

      return { status: "success", message: "Position closed." };
    }
    return { status: "error", message: "Position not found." };
  }

  public async closeAllPositions(): Promise<{ status: "success" | "error"; message: string }> {
    const closed = PositionManager.closeAllPositions();
    closed.forEach((pos) => {
      this.closePosition(pos.id);
    });
    return { status: "success", message: "All positions closed." };
  }

  public async updatePositionTpSl(positionId: string, tpPrice: number | null, slPrice: number | null): Promise<{ status: "success" | "error"; message: string }> {
    const success = PositionManager.updateTpSl(positionId, tpPrice, slPrice);
    if (success) {
      NotificationManager.notify("TP/SL Updated", "Stop parameters set successfully.", "success");
      return { status: "success", message: "TP/SL updated." };
    }
    return { status: "error", message: "Position not found." };
  }

  public async updatePositionLeverage(positionId: string, leverage: number): Promise<{ status: "success" | "error"; message: string }> {
    const success = PositionManager.updateLeverage(positionId, leverage);
    if (success) {
      NotificationManager.notify("Leverage Updated", `Leverage set to ${leverage}x`, "success");
      return { status: "success", message: "Leverage updated." };
    }
    return { status: "error", message: "Position not found." };
  }

  public updateLivePrices(tokens: TokenMetadata[], addNotification?: any): void {
    const updated = MarketDataManager.updateLivePrices(tokens);
    // Note: React states are updated at App.tsx by reacting to state subscribe callback
  }

  private checkAndProcessOrderFills(prices: Record<string, number>) {
    // Client-side simulated order matching disabled
    return;
  }

  private addTradeToHistory(trade: TradeHistoryItem) {
    const tradeWithMs = {
      ...trade,
      timestampMs: (trade as any).timestampMs || Date.now(),
    };
    this.tradeHistory.unshift(tradeWithMs);
    this.saveTradeHistory();
    this.cleanExpiredHistory();
  }

  // --- External Direct Transfer Routing ---

  public async transfer(amount: number, direction: "spot_to_perp" | "perp_to_spot"): Promise<{ status: "success" | "error"; message: string }> {
    return PortfolioManager.transfer(amount, direction);
  }
}

export const tradingEngine = new ModularTradingEngine();
export const tradingEngineInstance = tradingEngine;
export default tradingEngine;
