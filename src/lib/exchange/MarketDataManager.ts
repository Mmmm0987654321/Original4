/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TokenMetadata } from "../../types";
import { hyperliquidSDK, HyperliquidCandle } from "./HyperliquidSDK";
import { MarketRegistryService } from "./MarketRegistry";

export interface MarketCandle {
  t: number; // timestamp in ms
  o: number; // open
  h: number; // high
  l: number; // low
  c: number; // close
  v: number; // volume
}

class MarketDataManagerService {
  private priceCache: Map<string, number> = new Map();
  private candleCache: Map<string, MarketCandle[]> = new Map(); // "SYMBOL-INTERVAL" -> candles
  private callbacks: Set<(prices: Record<string, number>) => void> = new Set();
  private isInitialized = false;

  constructor() {
    this.connectRealPublicSDK();
  }

  /**
   * Connect to Hyperliquid Public SDK for real allMids price stream & REST initial fallback.
   * Completely excludes static or hardcoded price initializations.
   */
  private async connectRealPublicSDK() {
    if (this.isInitialized) return;
    this.isInitialized = true;

    // 1. Bootstrap Registry & Initial REST fetch for allMids
    try {
      await MarketRegistryService.initialize();
      const mids = await hyperliquidSDK.fetchAllMids();
      if (mids) {
        this.batchUpdatePrices(mids);
      }
    } catch (err) {
      console.warn("[MarketDataManager] Initial REST allMids error:", err);
    }

    // 2. Subscribe to real-time WebSocket allMids stream
    hyperliquidSDK.subscribeAllMids((mids) => {
      this.batchUpdatePrices(mids);
    });
  }

  /**
   * Updates price cache from live WebSocket or REST allMids response using canonical identifiers.
   * Keeps PERP and SPOT symbols distinct to avoid key collisions.
   */
  private batchUpdatePrices(mids: Record<string, number>) {
    let hasChanged = false;
    for (const [coin, price] of Object.entries(mids)) {
      if (typeof price === "number" && price > 0) {
        const rawKey = coin.trim().toUpperCase();

        // Direct key update (e.g. "BTC" or "@1")
        const prev = this.priceCache.get(rawKey);
        if (prev !== price) {
          this.priceCache.set(rawKey, price);
          this.updateCandlesWithNewPrice(rawKey, price);
          hasChanged = true;
        }

        // Map Spot identifier if "@N"
        if (rawKey.startsWith("@")) {
          const spotMeta = MarketRegistryService.getSpotMarket(rawKey);
          if (spotMeta) {
            const spotKeys = [
              spotMeta.symbol,
              spotMeta.displayName,
              spotMeta.pairName,
              `${spotMeta.baseToken}-USDC`,
              spotMeta.baseToken,
            ].map((k) => k.toUpperCase());
            spotKeys.forEach((key) => {
              if (this.priceCache.get(key) !== price) {
                this.priceCache.set(key, price);
                this.updateCandlesWithNewPrice(key, price);
                hasChanged = true;
              }
            });
          }
        } else if (rawKey.includes(":")) {
          // Multi-DEX Builder Perp (e.g. "XYZ:TSLA", "MKTS:US500")
          const perpMeta = MarketRegistryService.getPerpMarket(rawKey);
          if (perpMeta) {
            const perpKeys = [
              perpMeta.symbol,
              perpMeta.protocolCoin,
              perpMeta.displayName,
              `${perpMeta.symbol}-USDC`,
            ].map((k) => k.toUpperCase());
            perpKeys.forEach((key) => {
              if (this.priceCache.get(key) !== price) {
                this.priceCache.set(key, price);
                this.updateCandlesWithNewPrice(key, price);
                hasChanged = true;
              }
            });
          }
        } else {
          // Default Perp ticker (e.g. "BTC", "ETH")
          const perpMeta = MarketRegistryService.getPerpMarket(rawKey);
          if (perpMeta) {
            const perpKeys = [perpMeta.symbol, perpMeta.displayName].map((k) => k.toUpperCase());
            perpKeys.forEach((key) => {
              if (this.priceCache.get(key) !== price) {
                this.priceCache.set(key, price);
                this.updateCandlesWithNewPrice(key, price);
                hasChanged = true;
              }
            });
          }
        }
      }
    }

    if (hasChanged) {
      this.notifyPriceListeners();
    }
  }

  private updateCandlesWithNewPrice(symbol: string, price: number) {
    const intervals = ["1m", "5m", "15m", "1h", "4h", "1D"];
    intervals.forEach((interval) => {
      const key = `${symbol.toUpperCase()}-${interval}`;
      let candles = this.candleCache.get(key);
      if (!candles || candles.length === 0) return;

      const now = Date.now();
      const intervalMs = this.parseIntervalToMs(interval);
      const lastCandle = candles[candles.length - 1];

      const currentCandleStart = Math.floor(now / intervalMs) * intervalMs;
      const lastCandleStart = Math.floor(lastCandle.t / intervalMs) * intervalMs;

      if (currentCandleStart > lastCandleStart) {
        const newCandle: MarketCandle = {
          t: currentCandleStart,
          o: lastCandle.c,
          h: Math.max(lastCandle.c, price),
          l: Math.min(lastCandle.c, price),
          c: price,
          v: 0,
        };
        candles.push(newCandle);
        if (candles.length > 300) {
          candles.shift();
        }
      } else {
        lastCandle.c = price;
        lastCandle.h = Math.max(lastCandle.h, price);
        lastCandle.l = Math.min(lastCandle.l, price);
      }
    });
  }

  private parseIntervalToMs(interval: string): number {
    const num = parseInt(interval.slice(0, -1), 10) || 1;
    const unit = interval.slice(-1);
    switch (unit) {
      case "m": return num * 60 * 1000;
      case "h": return num * 60 * 60 * 1000;
      case "D":
      case "d": return num * 24 * 60 * 60 * 1000;
      default: return 15 * 60 * 1000;
    }
  }

  /**
   * Fetch historical OHLCV candles from Hyperliquid REST candleSnapshot
   */
  public async fetchCandles(symbol: string, interval: string): Promise<MarketCandle[]> {
    const key = `${symbol.toUpperCase()}-${interval}`;
    const real = await hyperliquidSDK.fetchCandleSnapshot(symbol, interval);
    if (real && real.length > 0) {
      this.candleCache.set(key, real);
      return real;
    }
    return this.candleCache.get(key) || [];
  }

  public getCandles(symbol: string, interval: string): MarketCandle[] {
    const key = `${symbol.toUpperCase()}-${interval}`;
    const cached = this.candleCache.get(key);
    if (cached) return cached;

    // Trigger async fetch if not cached
    this.fetchCandles(symbol, interval);
    return [];
  }

  /**
   * Returns live price for a given market symbol from live cache.
   * Returns 0 for unknown or unavailable markets (no fake $100 fallback).
   */
  public getPrice(symbol: string): number {
    if (!symbol) return 0;
    const clean = symbol.trim().toUpperCase();

    if (this.priceCache.has(clean)) {
      return this.priceCache.get(clean)!;
    }

    // Spot Market Lookup
    const spotMeta = MarketRegistryService.getSpotMarket(clean);
    if (spotMeta) {
      if (spotMeta.coinIdentifier && this.priceCache.has(spotMeta.coinIdentifier.toUpperCase())) {
        return this.priceCache.get(spotMeta.coinIdentifier.toUpperCase())!;
      }
      if (this.priceCache.has(spotMeta.symbol.toUpperCase())) {
        return this.priceCache.get(spotMeta.symbol.toUpperCase())!;
      }
      if (this.priceCache.has(spotMeta.displayName.toUpperCase())) {
        return this.priceCache.get(spotMeta.displayName.toUpperCase())!;
      }
      if (this.priceCache.has(spotMeta.pairName.toUpperCase())) {
        return this.priceCache.get(spotMeta.pairName.toUpperCase())!;
      }
      if (this.priceCache.has(spotMeta.baseToken.toUpperCase())) {
        return this.priceCache.get(spotMeta.baseToken.toUpperCase())!;
      }
      if (typeof spotMeta.midPx === "number" && spotMeta.midPx > 0) {
        return spotMeta.midPx;
      }
      if (typeof spotMeta.markPx === "number" && spotMeta.markPx > 0) {
        return spotMeta.markPx;
      }
    }

    // Perp Market Lookup
    const perpMeta = MarketRegistryService.getPerpMarket(clean);
    if (perpMeta) {
      if (this.priceCache.has(perpMeta.symbol.toUpperCase())) {
        return this.priceCache.get(perpMeta.symbol.toUpperCase())!;
      }
      if (this.priceCache.has(perpMeta.protocolCoin.toUpperCase())) {
        return this.priceCache.get(perpMeta.protocolCoin.toUpperCase())!;
      }
      if (this.priceCache.has(perpMeta.displayName.toUpperCase())) {
        return this.priceCache.get(perpMeta.displayName.toUpperCase())!;
      }
      if (typeof perpMeta.midPx === "number" && perpMeta.midPx > 0) {
        return perpMeta.midPx;
      }
      if (typeof perpMeta.markPx === "number" && perpMeta.markPx > 0) {
        return perpMeta.markPx;
      }
    }

    return 0;
  }

  public getAllCachedPrices(): Record<string, number> {
    return this.getCurrentPrices();
  }

  public getMarketDataList(): { symbol: string; price: number }[] {
    const list: { symbol: string; price: number }[] = [];
    this.priceCache.forEach((price, symbol) => {
      list.push({ symbol, price });
    });
    return list;
  }

  public updatePrice(symbol: string, price: number): void {
    const clean = symbol.trim().toUpperCase();
    this.priceCache.set(clean, price);
    this.updateCandlesWithNewPrice(clean, price);
    this.notifyPriceListeners();
  }

  public subscribePrices(callback: (prices: Record<string, number>) => void): () => void {
    this.callbacks.add(callback);
    callback(this.getCurrentPrices());
    return () => {
      this.callbacks.delete(callback);
    };
  }

  private notifyPriceListeners() {
    const current = this.getCurrentPrices();
    this.callbacks.forEach((cb) => cb(current));
  }

  private getCurrentPrices(): Record<string, number> {
    const obj: Record<string, number> = {};
    this.priceCache.forEach((val, key) => {
      obj[key] = val;
    });
    return obj;
  }

  public updateLivePrices(
    tokens: TokenMetadata[],
    addNotification?: (title: string, desc: string, type: any) => void
  ): TokenMetadata[] {
    tokens.forEach((token) => {
      const p = this.getPrice(token.symbol);
      if (p > 0) {
        token.price = p;
      }
    });
    return tokens;
  }
}

export const MarketDataManager = new MarketDataManagerService();
