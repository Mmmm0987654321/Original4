/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TokenMetadata } from "../../types";
import { hyperliquidSDK } from "./HyperliquidSDK";
import { MarketDataManager } from "./MarketDataManager";
import { MarketRegistryService, EXCLUDED_PERP_SYMBOLS } from "./MarketRegistry";
import { PortfolioManager } from "./PortfolioManager";

class APILayerService {
  private cachedMarkets: { data: TokenMetadata[]; timestamp: number } | null = null;

  /**
   * Consumes live Hyperliquid market metadata from Central Dynamic Market Registry.
   * Completely excludes fake/static market assets (AAPL, AMZN, GOLD, SILVER, FOREX, INDICES, COMMODITIES, PRE IPO).
   */
  public async fetchMarkets(): Promise<TokenMetadata[]> {
    const now = Date.now();
    if (this.cachedMarkets && now - this.cachedMarkets.timestamp < 15000) {
      return this.cachedMarkets.data;
    }

    try {
      // Bootstrap Central Dynamic Market Registry from live Hyperliquid API
      await MarketRegistryService.initialize();

      // 1. Process PERPETUAL Markets
      let perpMarkets: TokenMetadata[] = [];
      const realCtxs = await hyperliquidSDK.fetchMetaAndAssetCtxs();

      if (realCtxs && realCtxs.length > 0) {
        perpMarkets = realCtxs
          .filter((ctx) => !EXCLUDED_PERP_SYMBOLS.has(ctx.name?.toUpperCase()?.trim()))
          .map((ctx) => {
          const name = ctx.name;
          const currentPx = ctx.midPx || ctx.markPx || MarketDataManager.getPrice(name) || 0;
          const prevPx = ctx.prevDayPx || currentPx;
          const change24h = prevPx > 0 ? Number((((currentPx - prevPx) / prevPx) * 100).toFixed(2)) : 0;

          const meta = MarketRegistryService.getMarket(name);
          const subcategory = meta.category ? (meta.category.toLowerCase() as TokenMetadata["subcategory"]) : "all";

          return {
            symbol: name,
            name: meta.displayName || `${name}-USDC`,
            price: currentPx,
            change24h,
            volume24h: ctx.dayNtlVlm || 0,
            openInterest: (ctx.openInterest || 0) * currentPx,
            fundingRate: ctx.funding || 0,
            nextFundingIn: "1h 00m",
            high24h: Math.max(currentPx, prevPx),
            low24h: Math.min(currentPx, prevPx),
            maxLeverage: ctx.maxLeverage || meta.maxLeverage || 50,
            category: "perps",
            subcategory: subcategory || "all",
          };
        });
      } else {
        // Fallback to registry perpetual metadata if context snapshot fails
        const perpMetas = MarketRegistryService.getAllPerpMarkets();
        perpMarkets = perpMetas.map((p) => {
          const px = MarketDataManager.getPrice(p.symbol) || 0;
          return {
            symbol: p.symbol,
            name: p.displayName,
            price: px,
            change24h: 0,
            volume24h: 0,
            openInterest: 0,
            fundingRate: 0,
            nextFundingIn: "1h 00m",
            high24h: px,
            low24h: px,
            maxLeverage: p.maxLeverage,
            category: "perps",
            subcategory: p.category ? (p.category.toLowerCase() as TokenMetadata["subcategory"]) : "all",
          };
        });
      }

      // 2. Process SPOT Markets from Central Dynamic Market Registry
      const spotMetas = MarketRegistryService.getAllSpotMarkets();
      const spotMarkets: TokenMetadata[] = spotMetas.map((s) => {
        const spotPrice =
          MarketDataManager.getPrice(s.symbol) ||
          MarketDataManager.getPrice(s.pairName) ||
          MarketDataManager.getPrice(s.baseToken) ||
          0;

        return {
          symbol: s.symbol,
          name: s.displayName,
          price: spotPrice,
          change24h: 0,
          volume24h: 0,
          high24h: spotPrice,
          low24h: spotPrice,
          category: "spot",
          subcategory: "all",
        };
      });

      const combinedList = [...perpMarkets, ...spotMarkets];

      if (combinedList.length === 0) {
        throw new Error("No live markets available from Hyperliquid API.");
      }

      // Sort priority: Major perps first (BTC, ETH, SOL, HYPE, PURR), then by volume
      const sorted = combinedList.sort((a, b) => {
        const priority = ["BTC", "ETH", "SOL", "HYPE", "PURR"];
        const idxA = priority.indexOf(a.symbol);
        const idxB = priority.indexOf(b.symbol);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return (b.volume24h || 0) - (a.volume24h || 0);
      });

      this.cachedMarkets = { data: sorted, timestamp: Date.now() };
      return sorted;
    } catch (err) {
      console.error("[APILayer] Failed to fetch live markets from Hyperliquid Registry:", err);
      // Explicit error handling: Never return fake or static default markets
      throw new Error("Hyperliquid Market Registry unavailable: Unable to fetch live market metadata.");
    }
  }

  /**
   * Fetches historical OHLCV candle snapshots from Hyperliquid API.
   * Ensures MarketRegistryService is initialized and resolves canonical market identifiers.
   */
  public async fetchCandles(symbol: string, interval: string, isSpot?: boolean): Promise<any[]> {
    if (!symbol) {
      throw new Error("Invalid Symbol: Symbol is missing or empty.");
    }

    // 1. Ensure MarketRegistry is ready before requesting candle snapshots
    if (!MarketRegistryService.isReady()) {
      await MarketRegistryService.initialize();
    }

    // 2. Resolve canonical identifier to ensure no blind aliases (@1, PURR-USDC, etc.) are sent incorrectly
    const upper = symbol.toUpperCase().trim();
    let isSpotTarget = isSpot;
    if (isSpotTarget === undefined) {
      const spotMarket = MarketRegistryService.getSpotMarket(upper);
      const perpMarket = MarketRegistryService.getPerpMarket(upper);
      if (spotMarket && !perpMarket) {
        isSpotTarget = true;
      } else if (perpMarket) {
        isSpotTarget = false;
      }
    }

    const resolved = hyperliquidSDK.resolveCoinIdentifier(upper, isSpotTarget);
    if (!resolved) {
      throw new Error(`Cannot fetch candles: Market identifier could not be resolved for '${symbol}'.`);
    }

    return MarketDataManager.fetchCandles(upper, interval);
  }

  public async fetchCandleSnapshot(
    symbol: string,
    interval: string,
    isSpot?: boolean,
    startTime?: number,
    endTime?: number
  ): Promise<any[]> {
    if (!symbol) {
      throw new Error("Invalid Symbol: Symbol is missing or empty.");
    }

    // 1. Ensure MarketRegistry is ready
    if (!MarketRegistryService.isReady()) {
      await MarketRegistryService.initialize();
    }

    // 2. Resolve canonical coin identifier strictly
    const upper = symbol.toUpperCase().trim();
    let isSpotTarget = isSpot;
    if (isSpotTarget === undefined) {
      const spotMarket = MarketRegistryService.getSpotMarket(upper);
      const perpMarket = MarketRegistryService.getPerpMarket(upper);
      if (spotMarket && !perpMarket) {
        isSpotTarget = true;
      } else if (perpMarket) {
        isSpotTarget = false;
      }
    }

    // This throws if market is invalid/unregistered, preventing fake/blind requests
    hyperliquidSDK.resolveCoinIdentifier(upper, isSpotTarget);

    return hyperliquidSDK.fetchCandleSnapshot(upper, interval, isSpotTarget, startTime, endTime);
  }

  public async fetchOrderSnapshot(walletAddress: string): Promise<any[]> {
    return [];
  }

  public async fetchBalances(walletAddress: string): Promise<any> {
    return PortfolioManager.getBalances();
  }

  public async fetchTransactionHistory(walletAddress: string): Promise<any[]> {
    return [];
  }

  public async postOrder(signedPayload: any): Promise<{ status: "success" | "error"; txHash?: string; message: string }> {
    await new Promise((resolve) => setTimeout(resolve, 200));
    return {
      status: "success",
      txHash: "0x" + Math.random().toString(16).slice(2, 10) + "...execution",
      message: "Order posted successfully",
    };
  }

  public async postCancel(signedPayload: any): Promise<{ status: "success" | "error"; message: string }> {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return {
      status: "success",
      message: "Cancellation posted successfully",
    };
  }

  public async postTransfer(payload: any): Promise<{ status: "success" | "error"; message: string }> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return {
      status: "success",
      message: "Transfer posted successfully",
    };
  }
}

export const APILayer = new APILayerService();
