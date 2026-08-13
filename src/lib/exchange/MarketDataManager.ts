/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TokenMetadata } from "../../types";
import { hyperliquidSDK, HyperliquidCandle } from "./HyperliquidSDK";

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
    this.initializePriceCache();
    this.connectRealPublicSDK();
  }

  private initializePriceCache() {
    // Perpetuals & Top Crypto
    this.priceCache.set("BTC", 92450.00);
    this.priceCache.set("ETH", 3120.00);
    this.priceCache.set("SOL", 215.00);
    this.priceCache.set("HYPE", 24.50);
    this.priceCache.set("XRP", 2.15);
    this.priceCache.set("AVAX", 38.50);
    this.priceCache.set("SUI", 3.25);
    this.priceCache.set("ARB", 1.25);
    this.priceCache.set("OP", 1.75);
    this.priceCache.set("ONDO", 0.95);
    this.priceCache.set("PURR", 0.12);

    // Spot Tokens
    this.priceCache.set("PURR-SPOT", 0.12);
    this.priceCache.set("BTC-SPOT", 92450.00);
    this.priceCache.set("ETH-SPOT", 3120.00);
    this.priceCache.set("SOL-SPOT", 215.00);
    this.priceCache.set("HYPE-SPOT", 24.50);
    this.priceCache.set("USDC-SPOT", 1.00);

    // Equities / Stocks
    this.priceCache.set("AAPL", 232.50);
    this.priceCache.set("NVDA", 128.40);
    this.priceCache.set("TSLA", 242.80);
    this.priceCache.set("MSFT", 425.10);
    this.priceCache.set("AMZN", 186.40);
    this.priceCache.set("GOOGL", 165.80);
    this.priceCache.set("META", 585.30);
    this.priceCache.set("COIN", 215.20);
    this.priceCache.set("AMD", 156.40);
    this.priceCache.set("PLTR", 43.80);
    this.priceCache.set("BABA", 84.50);
    this.priceCache.set("INTC", 22.40);
    this.priceCache.set("TSM", 182.50);
    this.priceCache.set("MSTR", 345.60);
    this.priceCache.set("GME", 22.10);
    this.priceCache.set("HOOD", 32.40);
    this.priceCache.set("ORCL", 172.30);
    this.priceCache.set("IBM", 218.40);
    this.priceCache.set("DELL", 132.10);
    this.priceCache.set("ARM", 142.50);
    this.priceCache.set("ASML", 720.00);

    // Commodities
    this.priceCache.set("GOLD", 2745.80);
    this.priceCache.set("SILVER", 31.20);
    this.priceCache.set("BRENTOIL", 75.40);
    this.priceCache.set("WTIOIL", 71.80);
    this.priceCache.set("COPPER", 4.35);
    this.priceCache.set("ALUMINIUM", 12.50);
    this.priceCache.set("PLATINUM", 1020.50);
    this.priceCache.set("PALLADIUM", 980.20);
    this.priceCache.set("NATGAS", 2.85);
    this.priceCache.set("CORN", 420.50);
    this.priceCache.set("WHEAT", 560.20);

    // Indices
    this.priceCache.set("S&P500", 5860.50);
    this.priceCache.set("US500", 5860.50);
    this.priceCache.set("QQQ", 492.10);
    this.priceCache.set("XYZ100", 20450.00);
    this.priceCache.set("JPN225", 38500.00);
    this.priceCache.set("JP225", 38500.00);
    this.priceCache.set("KR200", 340.20);
    this.priceCache.set("VOL", 15.40);

    // Forex
    this.priceCache.set("EURUSD", 1.0845);
    this.priceCache.set("GBPUSD", 1.2980);
    this.priceCache.set("USDJPY", 152.40);
    this.priceCache.set("USDKRW", 1380.50);
    this.priceCache.set("DXY", 104.25);

    // Pre-IPO
    this.priceCache.set("OPAI", 45.00);
    this.priceCache.set("ANTHROPIC", 38.50);
    this.priceCache.set("STRIP", 52.00);
    this.priceCache.set("SPCX", 220.00);
    this.priceCache.set("XAI-PRE", 35.00);
  }

  /**
   * Connect to Hyperliquid Public SDK for real allMids price stream & REST initial fallback
   */
  private async connectRealPublicSDK() {
    if (this.isInitialized) return;
    this.isInitialized = true;

    // 1. Initial REST fetch for allMids
    try {
      const mids = await hyperliquidSDK.fetchAllMids();
      this.batchUpdatePrices(mids);
    } catch (err) {
      console.warn("[MarketDataManager] Initial REST allMids error:", err);
    }

    // 2. Subscribe to real-time WebSocket allMids stream
    hyperliquidSDK.subscribeAllMids((mids) => {
      this.batchUpdatePrices(mids);
    });
  }

  private batchUpdatePrices(mids: Record<string, number>) {
    let hasChanged = false;
    for (const [coin, price] of Object.entries(mids)) {
      if (price && price > 0) {
        const sym = coin.toUpperCase();
        const spotAlias = sym.includes("-SPOT") ? sym : `${sym}-SPOT`;
        
        if (this.priceCache.get(sym) !== price) {
          this.priceCache.set(sym, price);
          this.updateCandlesWithNewPrice(sym, price);
          hasChanged = true;
        }
        if (this.priceCache.get(spotAlias) !== price) {
          this.priceCache.set(spotAlias, price);
          this.updateCandlesWithNewPrice(spotAlias, price);
          hasChanged = true;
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

  public getPrice(symbol: string): number {
    if (!symbol) return 0;
    const symUpper = symbol.toUpperCase();
    if (this.priceCache.has(symUpper)) return this.priceCache.get(symUpper)!;
    
    const cleanBase = symUpper.replace("-SPOT", "").replace("SPOT-", "").replace("-USDC", "");
    if (this.priceCache.has(cleanBase)) return this.priceCache.get(cleanBase)!;
    
    return 0;
  }

  public updatePrice(symbol: string, price: number): void {
    this.priceCache.set(symbol.toUpperCase(), price);
    this.updateCandlesWithNewPrice(symbol, price);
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

  public getCurrentPrices(): Record<string, number> {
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
      const p = this.priceCache.get(token.symbol.toUpperCase()) || token.price;
      token.price = p;
    });
    return tokens;
  }
}

export const MarketDataManager = new MarketDataManagerService();
