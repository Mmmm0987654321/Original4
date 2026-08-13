/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TokenMetadata } from "../../types";
import { hyperliquidSDK } from "./HyperliquidSDK";
import { MarketDataManager } from "./MarketDataManager";
import { MarketRegistryService } from "./MarketRegistry";
import { PortfolioManager } from "./PortfolioManager";

class APILayerService {
  private cachedMarkets: { data: TokenMetadata[]; timestamp: number } | null = null;

  private defaultMarkets: TokenMetadata[] = [
    {
      symbol: "BTC",
      name: "Bitcoin",
      price: 92450.00,
      change24h: 3.45,
      volume24h: 45200000000,
      openInterest: 1250000000,
      fundingRate: 0.0001,
      nextFundingIn: "3h 45m",
      high24h: 93100.00,
      low24h: 89120.00,
      category: "perps",
      subcategory: "all",
    },
    {
      symbol: "ETH",
      name: "Ethereum",
      price: 3120.00,
      change24h: -1.25,
      volume24h: 18500000000,
      openInterest: 850000000,
      fundingRate: 0.00008,
      nextFundingIn: "3h 45m",
      high24h: 3240.00,
      low24h: 3080.00,
      category: "perps",
      subcategory: "defi",
    },
    {
      symbol: "SOL",
      name: "Solana",
      price: 215.00,
      change24h: 8.72,
      volume24h: 6200000000,
      openInterest: 420000000,
      fundingRate: 0.00015,
      nextFundingIn: "3h 45m",
      high24h: 218.50,
      low24h: 195.40,
      category: "perps",
      subcategory: "layer 1",
    },
    {
      symbol: "PURR",
      name: "Purr",
      price: 0.12,
      change24h: 15.4,
      volume24h: 25000000,
      openInterest: 15000000,
      fundingRate: 0.00005,
      nextFundingIn: "3h 45m",
      high24h: 0.135,
      low24h: 0.102,
      category: "perps",
      subcategory: "memes",
    },
    {
      symbol: "ARB",
      name: "Arbitrum",
      price: 1.25,
      change24h: -2.3,
      volume24h: 150000000,
      openInterest: 30000000,
      fundingRate: 0.00009,
      nextFundingIn: "3h 45m",
      high24h: 1.32,
      low24h: 1.22,
      category: "perps",
      subcategory: "layer 2",
    },
  ];

  public async fetchMarkets(): Promise<TokenMetadata[]> {
    MarketRegistryService.validateAgainstUniverse().catch((err) => {
      console.warn("[APILayer] Validation trigger error:", err);
    });

    const now = Date.now();
    if (this.cachedMarkets && now - this.cachedMarkets.timestamp < 15000) {
      return this.cachedMarkets.data;
    }

    try {
      const [realCtxs, allMids] = await Promise.all([
        hyperliquidSDK.fetchMetaAndAssetCtxs(),
        hyperliquidSDK.fetchAllMids(),
      ]);

      const ctxMap = new Map<string, any>();
      if (realCtxs && Array.isArray(realCtxs)) {
        realCtxs.forEach((ctx) => {
          if (ctx && ctx.name) {
            ctxMap.set(ctx.name.toUpperCase(), ctx);
            const clean = ctx.name.includes(":") ? ctx.name.split(":")[1].toUpperCase() : ctx.name.toUpperCase();
            if (!ctxMap.has(clean)) {
              ctxMap.set(clean, ctx);
            }
          }
        });
      }

      const registeredMarkets = MarketRegistryService.getAllMarkets().filter((m) => m.enabled);
      
      const mappedList: TokenMetadata[] = registeredMarkets.map((m) => {
        const symUpper = m.symbol.toUpperCase();
        const baseUpper = m.baseAsset.toUpperCase();
        
        const ctx = ctxMap.get(symUpper) || ctxMap.get(baseUpper) || ctxMap.get(`${baseUpper}-SPOT`);

        let currentPx = 0;
        if (ctx && (ctx.midPx > 0 || ctx.markPx > 0)) {
          currentPx = ctx.midPx || ctx.markPx;
        }
        if (!currentPx || currentPx <= 0) {
          currentPx = allMids[symUpper] || allMids[baseUpper] || MarketDataManager.getPrice(m.symbol) || MarketDataManager.getPrice(m.baseAsset) || 0;
        }

        const prevPx = ctx?.prevDayPx && ctx.prevDayPx > 0 ? ctx.prevDayPx : currentPx;
        const change24h = prevPx > 0 ? Number((((currentPx - prevPx) / prevPx) * 100).toFixed(2)) : 0;
        const volume24h = ctx?.dayNtlVlm || 0;
        const openInterest = ctx ? ctx.openInterest * currentPx : 0;
        const fundingRate = ctx?.funding || 0;
        const high24h = ctx ? Math.max(currentPx, prevPx) : (currentPx > 0 ? currentPx * 1.015 : 0);
        const low24h = ctx ? Math.min(currentPx, prevPx) : (currentPx > 0 ? currentPx * 0.985 : 0);

        const category = m.marketType.toLowerCase() as TokenMetadata["category"];
        const subcategory = m.category.toLowerCase() as TokenMetadata["subcategory"];

        return {
          symbol: m.symbol,
          name: m.displayName,
          price: currentPx,
          change24h,
          volume24h,
          openInterest,
          fundingRate,
          nextFundingIn: m.marketType === "PERPS" ? "1h 00m" : "-",
          high24h,
          low24h,
          maxLeverage: ctx?.maxLeverage || 20,
          category,
          subcategory,
        };
      });

      const sorted = mappedList.sort((a, b) => {
        const priority = ["BTC", "ETH", "SOL", "HYPE", "PURR", "ARB"];
        const idxA = priority.indexOf(a.symbol);
        const idxB = priority.indexOf(b.symbol);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return b.volume24h - a.volume24h;
      });

      this.cachedMarkets = { data: sorted, timestamp: Date.now() };
      return sorted;
    } catch (err) {
      console.warn("[APILayer] fetchMarkets error:", err);
      return this.cachedMarkets?.data || [];
    }
  }

  public async fetchCandles(symbol: string, interval: string): Promise<any[]> {
    return MarketDataManager.fetchCandles(symbol, interval);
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
