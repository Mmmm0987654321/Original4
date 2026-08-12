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
import { TradingService } from "../backend/TradingService";
import { web3Manager } from "../web3";
import { OrderSerializer } from "../backend/OrderSerializer";
import { hyperliquidService } from "../hyperliquidService";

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
    const address = web3Manager.getState().address;
    if (!address || !address.startsWith("0x")) {
      return {
        status: "error",
        message: "Please connect an active Web3 wallet to execute real orders on Hyperliquid Mainnet."
      };
    }

    try {
      const nonce = Date.now();
      const actionPayload = OrderSerializer.buildOrderActionPayload({
        symbol: params.symbol,
        isBuy: params.side === "BUY",
        price: params.price,
        size: params.size,
        orderType: (params.orderType as any) || "LIMIT",
        reduceOnly: params.reduceOnly,
        timeInForce: params.timeInForce || "GTC",
      });

      const activeChainId = web3Manager.getState().chainId || 42161;
      const domain = {
        name: "HyperliquidSignTransaction",
        version: "1",
        chainId: activeChainId,
        verifyingContract: "0x0000000000000000000000000000000000000000" as `0x${string}`
      };

      const types = {
        "HyperliquidTransaction:Order": [
          { name: "hyperliquidChain", type: "string" },
          { name: "symbol", type: "string" },
          { name: "side", type: "string" },
          { name: "price", type: "string" },
          { name: "size", type: "string" },
          { name: "nonce", type: "uint64" }
        ]
      };

      const message = {
        hyperliquidChain: "Mainnet",
        symbol: params.symbol.toUpperCase(),
        side: params.side,
        price: params.price.toString(),
        size: params.size.toString(),
        nonce: BigInt(nonce)
      };

      const sigHex = await web3Manager.signEIP712TypedData(
        domain,
        types,
        "HyperliquidTransaction:Order",
        message
      );

      if (!sigHex) {
        return {
          status: "error",
          message: "Order signature request was rejected or failed."
        };
      }

      const cleanSig = sigHex.slice(2);
      const r = "0x" + cleanSig.slice(0, 64);
      const s = "0x" + cleanSig.slice(64, 128);
      let v = parseInt(cleanSig.slice(128, 130), 16);
      if (v < 27) v += 27;

      const res = await TradingService.getInstance().transmitExchangeAction(
        actionPayload,
        { r, s, v },
        nonce
      );

      if (res.status === "ERROR") {
        return {
          status: "error",
          message: res.message || "Failed to execute order on Hyperliquid Mainnet."
        };
      }

      // Refresh live clearinghouse state directly from Hyperliquid Mainnet
      await hyperliquidService.syncRealTimeHyperliquidState(address);

      NotificationManager.notifyOrderFilled(params.symbol, params.side, params.size, params.price);

      return {
        status: "success",
        message: `Order submitted successfully to Hyperliquid Mainnet: ${params.side} ${params.size} ${params.symbol} @ $${params.price.toLocaleString()}`,
        orderId: res.data?.orderId || "hl-ord-" + nonce
      };
    } catch (err: any) {
      console.error("[TradingEngine] placeOrder error:", err);
      return {
        status: "error",
        message: err?.message || "An unexpected error occurred during order execution."
      };
    }
  }

  public async cancelOrder(orderId: string): Promise<{ status: "success" | "error"; message: string }> {
    const address = web3Manager.getState().address;
    if (!address || !address.startsWith("0x")) {
      return { status: "error", message: "Please connect an active Web3 wallet to cancel orders on Hyperliquid Mainnet." };
    }

    try {
      const openOrders = OrderManager.getOpenOrders();
      const targetOrder = openOrders.find(o => o.id === orderId);
      const symbol = targetOrder?.symbol || "BTC";

      const nonce = Date.now();
      const cancelAction = OrderSerializer.buildCancelActionPayload({
        symbol: symbol,
        orderId: orderId
      });

      const activeChainId = web3Manager.getState().chainId || 42161;
      const domain = {
        name: "HyperliquidSignTransaction",
        version: "1",
        chainId: activeChainId,
        verifyingContract: "0x0000000000000000000000000000000000000000" as `0x${string}`
      };

      const types = {
        "HyperliquidTransaction:Cancel": [
          { name: "hyperliquidChain", type: "string" },
          { name: "symbol", type: "string" },
          { name: "orderId", type: "string" },
          { name: "nonce", type: "uint64" }
        ]
      };

      const message = {
        hyperliquidChain: "Mainnet",
        symbol: symbol.toUpperCase(),
        orderId: String(orderId),
        nonce: BigInt(nonce)
      };

      const sigHex = await web3Manager.signEIP712TypedData(domain, types, "HyperliquidTransaction:Cancel", message);
      if (!sigHex) {
        return { status: "error", message: "Cancel signature request was rejected or failed." };
      }

      const cleanSig = sigHex.slice(2);
      const r = "0x" + cleanSig.slice(0, 64);
      const s = "0x" + cleanSig.slice(64, 128);
      let v = parseInt(cleanSig.slice(128, 130), 16);
      if (v < 27) v += 27;

      const res = await TradingService.getInstance().transmitExchangeAction(cancelAction, { r, s, v }, nonce);
      if (res.status === "ERROR") {
        return { status: "error", message: res.message || "Failed to cancel order on Hyperliquid Mainnet." };
      }

      await hyperliquidService.syncRealTimeHyperliquidState(address);
      NotificationManager.notifyOrderCancelled(symbol, targetOrder?.side || "BUY", targetOrder?.size || 0);

      return { status: "success", message: "Order successfully cancelled on Hyperliquid Mainnet." };
    } catch (err: any) {
      return { status: "error", message: err?.message || "Failed to cancel order." };
    }
  }

  public async closePosition(positionId: string, exitPrice?: number, closeSize?: number): Promise<{ status: "success" | "error"; message: string }> {
    const address = web3Manager.getState().address;
    if (!address || !address.startsWith("0x")) {
      return { status: "error", message: "Please connect an active Web3 wallet to close positions on Hyperliquid Mainnet." };
    }

    const positions = PositionManager.getPositions();
    const pos = positions.find(p => p.id === positionId);
    if (!pos) {
      return { status: "error", message: "Position not found." };
    }

    const price = exitPrice || MarketDataManager.getPrice(pos.symbol);
    const isLong = pos.type === "LONG";
    const sideToClose = isLong ? "SELL" : "BUY";
    const szToClose = closeSize || pos.size;

    return this.placeOrder({
      symbol: pos.symbol,
      side: sideToClose,
      size: szToClose,
      price: price,
      isSpot: false,
      reduceOnly: true,
      orderType: "MARKET"
    });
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
