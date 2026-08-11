/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TokenMetadata } from "../types";
import { APILayer } from "./exchange/APILayer";
import { MarketDataManager } from "./exchange/MarketDataManager";
import { WebSocketManager } from "./exchange/WebSocketManager";
import { hyperliquidService as freshService } from "./hyperliquidService";

export const DEV_MODE = false;

class CleanExchangeFacade {
  private cachedMarketsList: TokenMetadata[] | null = null;
  private marketsPromise: Promise<TokenMetadata[]> | null = null;

  // Fetch market listing
  public async fetchMarkets(): Promise<TokenMetadata[]> {
    if (this.cachedMarketsList && this.cachedMarketsList.length > 0) {
      return this.cachedMarketsList;
    }
    if (this.marketsPromise) {
      return this.marketsPromise;
    }
    this.marketsPromise = APILayer.fetchMarkets().then((list) => {
      this.cachedMarketsList = list;
      this.marketsPromise = null;
      return list;
    }).catch((err) => {
      this.marketsPromise = null;
      return [];
    });
    return this.marketsPromise;
  }

  // Subscribe to real-time asset prices update
  public subscribeToTokens(callback: (tokens: TokenMetadata[]) => void) {
    let active = true;
    let unsubPrices: (() => void) | null = null;

    // Load initial markets once
    this.fetchMarkets().then((initialMarkets) => {
      if (!active) return;
      let currentMarkets = initialMarkets;

      unsubPrices = MarketDataManager.subscribePrices((prices) => {
        if (!active) return;
        let hasChanges = false;
        const updatedMarkets = currentMarkets.map((m) => {
          const currentPrice = prices[m.symbol.toUpperCase()];
          if (currentPrice && currentPrice !== m.price) {
            hasChanges = true;
            return {
              ...m,
              price: currentPrice,
              high24h: Math.max(m.high24h || currentPrice, currentPrice),
              low24h: Math.min(m.low24h || currentPrice, currentPrice),
            };
          }
          return m;
        });

        if (hasChanges) {
          currentMarkets = updatedMarkets;
          callback(updatedMarkets);
        }
      });
    });

    return () => {
      active = false;
      if (unsubPrices) unsubPrices();
    };
  }

  // Subscribe to trade updates
  public subscribeTrades(symbol: string, callback: (rawTrades: any[]) => void): () => void {
    return WebSocketManager.subscribeTrades(symbol, callback);
  }

  // Subscribe to order book updates
  public subscribeOrderBook(symbol: string, callback: (bookData: any) => void): () => void {
    return WebSocketManager.subscribeOrderBook(symbol, callback);
  }

  // Fetch historic candles
  public async fetchCandles(symbol: string, interval: string): Promise<any[]> {
    return await APILayer.fetchCandles(symbol, interval);
  }

  // Real-time state query for Hyperliquid L1 clearinghouse & spot
  public async syncRealTimeHyperliquidState(walletAddress: string) {
    return await freshService.syncRealTimeHyperliquidState(walletAddress);
  }
}

export const hyperliquidService = new CleanExchangeFacade();
