/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { hyperliquidSDK } from "./HyperliquidSDK";
import { MarketDataManager } from "./MarketDataManager";

class WebSocketManagerService {
  /**
   * Subscribe to real-time orderbook (l2Book) depth stream from Hyperliquid
   */
  public subscribeOrderBook(symbol: string, callback: (data: any) => void): () => void {
    return hyperliquidSDK.subscribeL2Book(symbol, (bookData) => {
      try {
        callback(bookData);
      } catch (err) {
        console.error("[WSManager] Orderbook callback error:", err);
      }
    });
  }

  /**
   * Subscribe to real-time live market trades stream from Hyperliquid
   */
  public subscribeTrades(symbol: string, callback: (data: any[]) => void): () => void {
    return hyperliquidSDK.subscribeTrades(symbol, (tradesData) => {
      try {
        callback(tradesData);
      } catch (err) {
        console.error("[WSManager] Trades callback error:", err);
      }
    });
  }

  /**
   * Subscribe to real-time ticker updates
   */
  public subscribeTicker(symbol: string, callback: (data: any) => void): () => void {
    const sym = symbol.toUpperCase();
    return MarketDataManager.subscribePrices((prices) => {
      const price = prices[sym] || MarketDataManager.getPrice(sym);
      callback({
        symbol: sym,
        price,
        timestamp: Date.now(),
      });
    });
  }

  public subscribeCandles(symbol: string, interval: string, callback: (data: any) => void): () => void {
    const sym = symbol.toUpperCase();
    return MarketDataManager.subscribePrices(() => {
      const candles = MarketDataManager.getCandles(sym, interval);
      if (candles && candles.length > 0) {
        callback(candles);
      }
    });
  }

  public subscribePositions(walletAddress: string, callback: (data: any) => void): () => void {
    return () => {};
  }

  public subscribeOrders(walletAddress: string, callback: (data: any) => void): () => void {
    return () => {};
  }
}

export const WebSocketManager = new WebSocketManagerService();
