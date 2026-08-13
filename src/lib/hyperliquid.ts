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
  private lastFetchTime = 0;
  private cachedMarketsList: TokenMetadata[] | null = null;
  private marketsPromise: Promise<TokenMetadata[]> | null = null;

  // Fetch market listing dynamically from APILayer
  public async fetchMarkets(): Promise<TokenMetadata[]> {
    const now = Date.now();
    if (this.cachedMarketsList && this.cachedMarketsList.length > 0 && now - this.lastFetchTime < 10000) {
      return this.cachedMarketsList;
    }
    if (this.marketsPromise) {
      return this.marketsPromise;
    }
    this.marketsPromise = APILayer.fetchMarkets().then((list) => {
      this.cachedMarketsList = list;
      this.lastFetchTime = Date.now();
      this.marketsPromise = null;
      return list;
    }).catch((err) => {
      this.marketsPromise = null;
      return this.cachedMarketsList || [];
    });
    return this.marketsPromise;
  }

  // Subscribe to real-time asset prices & periodic full metadata sync
  public subscribeToTokens(callback: (tokens: TokenMetadata[]) => void) {
    let active = true;
    let unsubPrices: (() => void) | null = null;
    let refreshInterval: any = null;

    const syncLatest = async () => {
      if (!active) return;
      const latestMarkets = await this.fetchMarkets();
      if (!active || !latestMarkets || latestMarkets.length === 0) return;

      const currentPrices = MarketDataManager.getCurrentPrices();
      const mapped = latestMarkets.map((m) => {
        const livePx = currentPrices[m.symbol.toUpperCase()] || m.price;
        return {
          ...m,
          price: livePx > 0 ? livePx : m.price,
        };
      });

      callback(mapped);
    };

    // Initial load
    syncLatest();

    // Subscribe to price changes
    unsubPrices = MarketDataManager.subscribePrices((prices) => {
      if (!active || !this.cachedMarketsList) return;
      let hasChanges = false;
      const updated = this.cachedMarketsList.map((m) => {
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
        this.cachedMarketsList = updated;
        callback(updated);
      }
    });

    // Refresh market metadata & volumes every 15 seconds
    refreshInterval = setInterval(syncLatest, 15000);

    return () => {
      active = false;
      if (unsubPrices) unsubPrices();
      if (refreshInterval) clearInterval(refreshInterval);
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
