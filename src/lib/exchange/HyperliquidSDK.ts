/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MarketRegistryService } from "./MarketRegistry";

export interface HyperliquidCandle {
  t: number; // Open time ms
  o: number; // Open
  h: number; // High
  l: number; // Low
  c: number; // Close
  v: number; // Volume
}

export interface HyperliquidL2Level {
  px: string;
  sz: string;
  n: number;
}

export interface HyperliquidL2BookData {
  coin: string;
  time: number;
  levels: [HyperliquidL2Level[], HyperliquidL2Level[]]; // [bids, asks]
}

export interface HyperliquidTradeData {
  coin: string;
  side: "B" | "A";
  px: string;
  sz: string;
  time: number;
  hash: string;
}

export interface HyperliquidMetaAssetCtx {
  name: string;
  szDecimals: number;
  maxLeverage: number;
  onlyIsolated?: boolean;
  markPx: number;
  midPx: number;
  prevDayPx: number;
  funding: number;
  openInterest: number;
  dayNtlVlm: number;
}

type SubscriptionCallback = (data: any) => void;

interface ActiveSubscription {
  id: string;
  type: "allMids" | "l2Book" | "trades";
  coin?: string;
  resolvedCoin?: string;
  callback: SubscriptionCallback;
}

class HyperliquidPublicClient {
  private restUrl = "https://api.hyperliquid.xyz/info";
  private wsUrl = "wss://api.hyperliquid.xyz/ws";
  private ws: WebSocket | null = null;
  
  private isConnecting = false;
  private isConnected = false;
  private reconnectTimer: any = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private wsDisabled = false;
  private restPollingTimer: any = null;
  
  private pingTimer: any = null;
  private subscriptions: Map<string, ActiveSubscription> = new Map();
  private spotCoinMap: Map<string, string> = new Map();

  // --- REST REQUEST CACHING & DEDUPLICATION ---
  private metaCache: { data: HyperliquidMetaAssetCtx[]; timestamp: number } | null = null;
  private metaPromise: Promise<HyperliquidMetaAssetCtx[]> | null = null;

  private midsCache: { data: Record<string, number>; timestamp: number } | null = null;
  private midsPromise: Promise<Record<string, number>> | null = null;

  private candlePromiseCache: Map<string, Promise<HyperliquidCandle[]>> = new Map();
  private candleDataCache: Map<string, { data: HyperliquidCandle[]; timestamp: number }> = new Map();

  constructor() {
    this.spotCoinMap.clear();

    // Initialize Central Market Registry before starting WS connection
    MarketRegistryService.initialize()
      .then(() => {
        this.syncSpotCoinMapFromRegistry();
        this.connectWS();
      })
      .catch((err) => {
        console.warn("[HyperliquidSDK] Registry boot notice in SDK:", err);
      });
  }

  private syncSpotCoinMapFromRegistry() {
    this.spotCoinMap.clear();
    const spotMarkets = MarketRegistryService.getAllSpotMarkets();
    spotMarkets.forEach((spot) => {
      if (spot.coinIdentifier) {
        this.spotCoinMap.set(spot.symbol, spot.coinIdentifier);
        this.spotCoinMap.set(spot.pairName, spot.coinIdentifier);
        this.spotCoinMap.set(`${spot.baseToken}-USDC`, spot.coinIdentifier);
        this.spotCoinMap.set(spot.baseToken, spot.coinIdentifier);
        this.spotCoinMap.set(spot.coinIdentifier, spot.coinIdentifier);
      }
    });
  }

  public resolveCoinIdentifier(rawSymbol: string, isSpot?: boolean): string {
    if (!rawSymbol) {
      throw new Error("Invalid Symbol: Symbol is missing or empty.");
    }

    if (!MarketRegistryService.isReady()) {
      throw new Error(
        `MarketRegistry is not initialized. Cannot resolve coin identifier for '${rawSymbol}'.`
      );
    }

    const upper = rawSymbol.toUpperCase().trim();
    if (upper.startsWith("@")) return upper;

    const isExplicitSpot =
      isSpot === true ||
      upper.endsWith("-SPOT") ||
      upper.startsWith("SPOT-");

    if (isExplicitSpot) {
      const spotMarket = MarketRegistryService.getSpotMarket(upper);
      if (spotMarket && spotMarket.coinIdentifier) {
        return spotMarket.coinIdentifier;
      }
      throw new Error(`Unknown Spot market identifier for symbol '${rawSymbol}'`);
    }

    // Check Perpetual market
    const perpMarket = MarketRegistryService.getPerpMarket(upper);
    if (perpMarket) {
      return perpMarket.symbol;
    }

    // Check Spot market if not explicitly marked
    const spotMarket = MarketRegistryService.getSpotMarket(upper);
    if (spotMarket && spotMarket.coinIdentifier) {
      return spotMarket.coinIdentifier;
    }

    // Check generic MarketRegistry
    const market = MarketRegistryService.getMarket(upper);
    if (market && market.priority !== 999 && market.enabled !== false) {
      if (market.marketType === "SPOT") {
        if (market.coinIdentifier) return market.coinIdentifier;
        throw new Error(`Unknown Spot market identifier for symbol '${rawSymbol}'`);
      }
      return market.symbol;
    }

    throw new Error(`Market '${rawSymbol}' is not active or found in Hyperliquid registry`);
  }

  private async postInfoRequest(payload: any): Promise<any> {
    // Try direct public REST node first
    try {
      const res = await fetch(this.restUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) return await res.json();
    } catch (e) {
      // Direct fetch failed, fallback to backend Express node proxy
    }

    // Fallback to Express backend proxy
    try {
      const proxyRes = await fetch("/api/hyperliquid/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (proxyRes.ok) return await proxyRes.json();
    } catch (proxyErr) {
      console.warn("[HyperliquidSDK] Both direct REST and Express proxy info calls failed:", proxyErr);
    }
    return null;
  }

  public async fetchSpotMetaAndAssetCtxs(): Promise<void> {
    try {
      await MarketRegistryService.initialize();
      this.syncSpotCoinMapFromRegistry();
    } catch (err) {
      console.warn("[HyperliquidSDK] Could not load spotMetaAndAssetCtxs:", err);
    }
  }

  // --- REST ENDPOINTS ---

  /**
   * Fetch all real-time mid prices for all coins on Hyperliquid across Default and discovered Builder DEXs
   */
  public async fetchAllMids(): Promise<Record<string, number>> {
    const now = Date.now();
    if (this.midsCache && now - this.midsCache.timestamp < 2000) {
      return this.midsCache.data;
    }
    if (this.midsPromise) {
      return this.midsPromise;
    }

    this.midsPromise = (async () => {
      try {
        // 1. Fetch Default DEX mids
        const defaultRawPromise = this.postInfoRequest({ type: "allMids" });

        // 2. Discover active builder DEXs from dynamic MarketRegistry
        const discoveredDexs = MarketRegistryService.getDiscoveredDexs().filter(
          (d) => d.name && d.name !== "default" && d.activeMarkets > 0
        );

        // 3. Fetch builder DEXs in parallel
        const builderPromises = discoveredDexs.map(async (dex) => {
          try {
            const res = await this.postInfoRequest({ type: "allMids", dex: dex.name });
            return { dex: dex.name, mids: res };
          } catch (e) {
            return { dex: dex.name, mids: null };
          }
        });

        const [defaultRaw, ...builderResults] = await Promise.all([
          defaultRawPromise,
          ...builderPromises,
        ]);

        const parsed: Record<string, number> = {};

        // Merge Default DEX mids (BTC, ETH, @1, @2, etc.)
        if (defaultRaw && typeof defaultRaw === "object") {
          for (const [coin, pxStr] of Object.entries(defaultRaw as Record<string, string>)) {
            const val = parseFloat(pxStr);
            if (!isNaN(val) && val > 0) {
              parsed[coin.toUpperCase()] = val;
            }
          }
        }

        // Merge Builder DEX mids (xyz:TSLA, para:10Y, mkts:US500, etc.)
        for (const res of builderResults) {
          if (res && res.mids && typeof res.mids === "object") {
            for (const [coin, pxStr] of Object.entries(res.mids as Record<string, string>)) {
              const val = parseFloat(pxStr);
              if (!isNaN(val) && val > 0) {
                const key = coin.includes(":") ? coin.toUpperCase() : `${res.dex.toUpperCase()}:${coin.toUpperCase()}`;
                parsed[key] = val;
              }
            }
          }
        }

        this.midsCache = { data: parsed, timestamp: Date.now() };
        return parsed;
      } catch (err) {
        console.warn("[HyperliquidSDK] REST fetchAllMids error:", err);
        return this.midsCache?.data || {};
      } finally {
        this.midsPromise = null;
      }
    })();

    return this.midsPromise;
  }

  /**
   * Fetch historical OHLCV candles from official Hyperliquid candleSnapshot endpoint
   */
  public async fetchCandleSnapshot(
    coin: string,
    interval: string,
    isSpot?: boolean,
    startTime?: number,
    endTime?: number
  ): Promise<HyperliquidCandle[]> {
    const symbol = coin.toUpperCase();
    const resolvedCoin = this.resolveCoinIdentifier(coin, isSpot);
    const mappedInterval = this.mapInterval(interval);

    const now = Date.now();
    const et = endTime || now;
    const intervalMs = this.intervalToMs(mappedInterval);
    const st = startTime || et - intervalMs * 300;

    const cacheKey = `${symbol}_${resolvedCoin}_${mappedInterval}_${Math.floor(st / 60000)}_${Math.floor(et / 60000)}`;

    const cached = this.candleDataCache.get(cacheKey);
    if (cached && now - cached.timestamp < 10000) {
      return cached.data;
    }

    const existingPromise = this.candlePromiseCache.get(cacheKey);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = (async () => {
      try {
        const rawCandles: any[] = await this.postInfoRequest({
          type: "candleSnapshot",
          req: {
            coin: resolvedCoin,
            interval: mappedInterval,
            startTime: Math.floor(st),
            endTime: Math.floor(et),
          },
        });

        if (!rawCandles || !Array.isArray(rawCandles)) return [];

        const formatted: HyperliquidCandle[] = rawCandles.map((c) => ({
          t: Number(c.t),
          o: parseFloat(c.o) || 0,
          h: parseFloat(c.h) || 0,
          l: parseFloat(c.l) || 0,
          c: parseFloat(c.c) || 0,
          v: parseFloat(c.v) || 0,
        }));

        this.candleDataCache.set(cacheKey, { data: formatted, timestamp: Date.now() });
        return formatted;
      } catch (err) {
        console.warn(`[HyperliquidSDK] fetchCandleSnapshot error for ${symbol} (${resolvedCoin}):`, err);
        return [];
      } finally {
        this.candlePromiseCache.delete(cacheKey);
      }
    })();

    this.candlePromiseCache.set(cacheKey, promise);
    return promise;
  }

  /**
   * Fetch complete market metadata, 24h stats, funding rates and open interest
   */
  public async fetchMetaAndAssetCtxs(): Promise<HyperliquidMetaAssetCtx[]> {
    const now = Date.now();
    if (this.metaCache && now - this.metaCache.timestamp < 60000) {
      return this.metaCache.data;
    }
    if (this.metaPromise) {
      return this.metaPromise;
    }

    this.metaPromise = (async () => {
      try {
        const data = await this.postInfoRequest({ type: "metaAndAssetCtxs" });
        if (!data) throw new Error("No data returned from metaAndAssetCtxs");
        const [meta, assetCtxs]: [any, any[]] = data;

        if (!meta?.universe || !Array.isArray(assetCtxs)) return [];

        const mapped = meta.universe.map((u: any, idx: number) => {
          const ctx = assetCtxs[idx] || {};
          return {
            name: u.name,
            szDecimals: u.szDecimals,
            maxLeverage: u.maxLeverage,
            onlyIsolated: u.onlyIsolated,
            markPx: parseFloat(ctx.markPx) || 0,
            midPx: parseFloat(ctx.midPx) || 0,
            prevDayPx: parseFloat(ctx.prevDayPx) || 0,
            funding: parseFloat(ctx.funding) || 0,
            openInterest: parseFloat(ctx.openInterest) || 0,
            dayNtlVlm: parseFloat(ctx.dayNtlVlm) || 0,
          };
        });

        this.metaCache = { data: mapped, timestamp: Date.now() };
        return mapped;
      } catch (err) {
        console.warn("[HyperliquidSDK] fetchMetaAndAssetCtxs error:", err);
        return this.metaCache?.data || [];
      } finally {
        this.metaPromise = null;
      }
    })();

    return this.metaPromise;
  }

  /**
   * Real-time query of Hyperliquid L1 Clearinghouse state (Perpetuals Account Value & Margin)
   * Supports Default DEX or optional Builder DEX (e.g. "xyz", "para", "mkts")
   */
  public async fetchClearinghouseState(userAddress: string, dex?: string): Promise<any> {
    if (!userAddress || !userAddress.startsWith("0x")) return null;
    try {
      const payload: any = {
        type: "clearinghouseState",
        user: userAddress.toLowerCase(),
      };
      if (dex && dex !== "default") {
        payload.dex = dex;
      }
      const res = await this.postInfoRequest(payload);
      return res;
    } catch (err) {
      console.warn(`[HyperliquidSDK] fetchClearinghouseState error${dex ? ` for dex ${dex}` : ""}:`, err);
      return null;
    }
  }

  /**
   * Real-time query of Hyperliquid L1 Spot Clearinghouse state (Spot USDC and token balances)
   */
  public async fetchSpotState(userAddress: string): Promise<any> {
    if (!userAddress || !userAddress.startsWith("0x")) return null;
    try {
      const res = await this.postInfoRequest({
        type: "spotClearinghouseState",
        user: userAddress.toLowerCase(),
      });
      return res;
    } catch (err) {
      console.warn("[HyperliquidSDK] fetchSpotState error:", err);
      return null;
    }
  }

  private isWsBlocked = false;

  // --- WEBSOCKET CLIENT (Auto Reconnect & Heartbeat with REST Fallback) ---

  private connectWS() {
    if (this.ws || this.isConnecting || this.isWsBlocked) return;
    this.isConnecting = true;

    try {
      this.ws = new WebSocket(this.wsUrl);

      this.ws.onopen = () => {
        console.log("[HyperliquidSDK] WebSocket connected.");
        this.isConnected = true;
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        this.stopRESTPolling();

        // Start heartbeat ping interval
        this.startPing();

        // Resubscribe all active listeners
        this.resubscribeAll();
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.handleWSMessage(msg);
        } catch (e) {
          // Ignore parse errors or non-json
        }
      };

      this.ws.onerror = (err: any) => {
        console.warn("[HyperliquidSDK] WS Error encountered, switching to REST fallback if needed:", err);
      };

      this.ws.onclose = (event: CloseEvent) => {
        const closeCode = event?.code;
        const closeReason = event?.reason || '';
        console.warn(`[HyperliquidSDK] WS Disconnected. Code: ${closeCode}, Reason: ${closeReason}`);
        this.cleanupWSState();

        // If code 3000 or unauthorized origin, switch to REST fallback polling to prevent unhandled WS loops
        if (closeCode === 3000 || closeReason.toLowerCase().includes("unauthorized") || this.reconnectAttempts >= 5) {
          console.warn("[HyperliquidSDK] WS unauthorized/blocked. Falling back to REST polling.");
          this.isWsBlocked = true;
          this.startRESTPolling();
          return;
        }

        this.scheduleReconnect();
      };
    } catch (err) {
      console.warn("[HyperliquidSDK] WS Connection Failed:", err);
      this.cleanupWSState();
      this.isWsBlocked = true;
      this.startRESTPolling();
    }
  }

  private startRESTPolling() {
    if (this.restPollingTimer) return;
    this.restPollingTimer = setInterval(async () => {
      try {
        const mids = await this.fetchAllMids();
        if (mids && Object.keys(mids).length > 0) {
          const parsedMids: Record<string, number> = {};
          for (const [c, p] of Object.entries(mids)) {
            const num = typeof p === 'number' ? p : parseFloat(p as any);
            if (!isNaN(num) && num > 0) {
              const upperCoin = c.toUpperCase();
              parsedMids[upperCoin] = num;
              this.spotCoinMap.forEach((coinId, symbolKey) => {
                if (coinId === upperCoin) {
                  parsedMids[symbolKey] = num;
                }
              });
            }
          }
          this.subscriptions.forEach((sub) => {
            if (sub.type === "allMids") {
              sub.callback(parsedMids);
            }
          });
        }
      } catch (err) {
        // ignore polling errors
      }
    }, 3000);
  }

  private stopRESTPolling() {
    if (this.restPollingTimer) {
      clearInterval(this.restPollingTimer);
      this.restPollingTimer = null;
    }
  }

  private startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ method: "ping" }));
      }
    }, 30000); // 30s ping
  }

  private stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private cleanupWSState() {
    this.isConnected = false;
    this.isConnecting = false;
    this.ws = null;
    this.stopPing();
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts - 1), 10000);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectWS();
    }, delay);
  }

  private resubscribeAll() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (!MarketRegistryService.isReady()) return;

    // Send subscriptions using validated canonical wire identifiers
    const uniqueSubs = new Set<string>();
    this.subscriptions.forEach((sub) => {
      const targetCoin = sub.resolvedCoin || (sub.coin ? sub.coin.toUpperCase() : undefined);
      const key = `${sub.type}:${targetCoin || "global"}`;
      if (uniqueSubs.has(key)) return;
      uniqueSubs.add(key);

      if (sub.type === "allMids") {
        this.sendSubscriptionMsg("allMids");
        // Also subscribe to active builder DEXs
        const discoveredDexs = MarketRegistryService.getDiscoveredDexs().filter(
          (d) => d.name && d.name !== "default" && d.activeMarkets > 0
        );
        discoveredDexs.forEach((dex) => {
          this.sendSubscriptionMsg("allMids", undefined, dex.name);
        });
      } else if (targetCoin) {
        this.sendSubscriptionMsg(sub.type, targetCoin);
      }
    });
  }

  private sendSubscriptionMsg(type: "allMids" | "l2Book" | "trades", coin?: string, dex?: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const payload: any = {
      method: "subscribe",
      subscription: { type },
    };
    if (dex) {
      payload.subscription.dex = dex;
    }
    if (coin) {
      payload.subscription.coin = coin.toUpperCase();
    }

    this.ws.send(JSON.stringify(payload));
  }

  private sendUnsubscriptionMsg(type: "allMids" | "l2Book" | "trades", coin?: string, dex?: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const payload: any = {
      method: "unsubscribe",
      subscription: { type },
    };
    if (dex) {
      payload.subscription.dex = dex;
    }
    if (coin) {
      payload.subscription.coin = coin.toUpperCase();
    }

    this.ws.send(JSON.stringify(payload));
  }

  private handleWSMessage(msg: any) {
    if (!msg || !msg.channel) return;

    const channel = msg.channel;
    const data = msg.data;

    if (channel === "allMids" && data?.mids) {
      const parsedMids: Record<string, number> = {};
      const dexPrefix = data.dex ? `${String(data.dex).toUpperCase()}:` : "";

      for (const [c, p] of Object.entries(data.mids as Record<string, string>)) {
        const num = parseFloat(p);
        if (!isNaN(num) && num > 0) {
          let upperCoin = c.toUpperCase();
          if (dexPrefix && !upperCoin.includes(":")) {
            upperCoin = `${dexPrefix}${upperCoin}`;
          }
          parsedMids[upperCoin] = num;

          // Reverse map spot coin index (@1, @2) to display ticker symbols so mid prices update instantly
          this.spotCoinMap.forEach((coinId, symbolKey) => {
            if (coinId === upperCoin) {
              parsedMids[symbolKey] = num;
            }
          });
        }
      }

      this.subscriptions.forEach((sub) => {
        if (sub.type === "allMids") {
          sub.callback(parsedMids);
        }
      });
    } else if (channel === "l2Book" && data) {
      const coin = data.coin ? data.coin.toUpperCase() : "";
      this.subscriptions.forEach((sub) => {
        if (sub.type === "l2Book" && (sub.coin === coin || sub.resolvedCoin === coin)) {
          sub.callback(data);
        }
      });
    } else if (channel === "trades" && data) {
      const tradesArr = Array.isArray(data) ? data : [data];
      if (tradesArr.length === 0) return;
      const coin = tradesArr[0]?.coin ? tradesArr[0].coin.toUpperCase() : "";

      this.subscriptions.forEach((sub) => {
        if (sub.type === "trades" && (sub.coin === coin || sub.resolvedCoin === coin)) {
          sub.callback(tradesArr);
        }
      });
    }
  }

  // --- PUBLIC SUBSCRIPTION API ---

  public subscribeAllMids(callback: (mids: Record<string, number>) => void): () => void {
    const id = `allMids_${Math.random().toString(36).substring(2, 9)}`;
    const sub: ActiveSubscription = { id, type: "allMids", callback };
    this.subscriptions.set(id, sub);

    MarketRegistryService.initialize()
      .then(() => {
        if (!this.subscriptions.has(id)) return;
        this.syncSpotCoinMapFromRegistry();
        this.connectWS();
        this.sendSubscriptionMsg("allMids");
        const discoveredDexs = MarketRegistryService.getDiscoveredDexs().filter(
          (d) => d.name && d.name !== "default" && d.activeMarkets > 0
        );
        discoveredDexs.forEach((dex) => {
          this.sendSubscriptionMsg("allMids", undefined, dex.name);
        });
      })
      .catch((err) => {
        console.warn("[HyperliquidSDK] Could not initialize registry for allMids subscription:", err);
      });

    return () => {
      this.subscriptions.delete(id);
      // If no more allMids subscribers exist, send unsubscribe
      const hasMore = Array.from(this.subscriptions.values()).some((s) => s.type === "allMids");
      if (!hasMore) {
        this.sendUnsubscriptionMsg("allMids");
        const discoveredDexs = MarketRegistryService.getDiscoveredDexs().filter(
          (d) => d.name && d.name !== "default" && d.activeMarkets > 0
        );
        discoveredDexs.forEach((dex) => {
          this.sendUnsubscriptionMsg("allMids", undefined, dex.name);
        });
      }
    };
  }

  public subscribeL2Book(coin: string, callback: (bookData: HyperliquidL2BookData) => void, isSpot?: boolean): () => void {
    const symbol = coin.toUpperCase();
    const id = `l2Book_${symbol}_${Math.random().toString(36).substring(2, 9)}`;

    // Do NOT set a speculative raw symbol as resolvedCoin before registry readiness
    const sub: ActiveSubscription = { id, type: "l2Book", coin: symbol, callback };
    this.subscriptions.set(id, sub);

    MarketRegistryService.initialize()
      .then(() => {
        if (!this.subscriptions.has(id)) return;
        this.syncSpotCoinMapFromRegistry();

        try {
          const resolvedCoin = this.resolveCoinIdentifier(coin, isSpot);
          sub.resolvedCoin = resolvedCoin;

          const isAlreadySubscribed = Array.from(this.subscriptions.values()).some(
            (s) => s.id !== id && s.type === "l2Book" && (s.coin === symbol || s.resolvedCoin === resolvedCoin)
          );

          this.connectWS();
          if (!isAlreadySubscribed) {
            this.sendSubscriptionMsg("l2Book", resolvedCoin);
          }
        } catch (err) {
          console.warn(`[HyperliquidSDK] Rejecting l2Book subscription for unknown market '${coin}':`, err);
        }
      })
      .catch((err) => {
        console.warn(`[HyperliquidSDK] Registry init failed for l2Book subscription '${coin}':`, err);
      });

    return () => {
      this.subscriptions.delete(id);
      if (sub.resolvedCoin) {
        const hasMore = Array.from(this.subscriptions.values()).some(
          (s) => s.type === "l2Book" && (s.coin === symbol || s.resolvedCoin === sub.resolvedCoin)
        );
        if (!hasMore) {
          this.sendUnsubscriptionMsg("l2Book", sub.resolvedCoin);
        }
      }
    };
  }

  public subscribeTrades(coin: string, callback: (trades: HyperliquidTradeData[]) => void, isSpot?: boolean): () => void {
    const symbol = coin.toUpperCase();
    const id = `trades_${symbol}_${Math.random().toString(36).substring(2, 9)}`;

    // Do NOT set a speculative raw symbol as resolvedCoin before registry readiness
    const sub: ActiveSubscription = { id, type: "trades", coin: symbol, callback };
    this.subscriptions.set(id, sub);

    MarketRegistryService.initialize()
      .then(() => {
        if (!this.subscriptions.has(id)) return;
        this.syncSpotCoinMapFromRegistry();

        try {
          const resolvedCoin = this.resolveCoinIdentifier(coin, isSpot);
          sub.resolvedCoin = resolvedCoin;

          const isAlreadySubscribed = Array.from(this.subscriptions.values()).some(
            (s) => s.id !== id && s.type === "trades" && (s.coin === symbol || s.resolvedCoin === resolvedCoin)
          );

          this.connectWS();
          if (!isAlreadySubscribed) {
            this.sendSubscriptionMsg("trades", resolvedCoin);
          }
        } catch (err) {
          console.warn(`[HyperliquidSDK] Rejecting trades subscription for unknown market '${coin}':`, err);
        }
      })
      .catch((err) => {
        console.warn(`[HyperliquidSDK] Registry init failed for trades subscription '${coin}':`, err);
      });

    return () => {
      this.subscriptions.delete(id);
      if (sub.resolvedCoin) {
        const hasMore = Array.from(this.subscriptions.values()).some(
          (s) => s.type === "trades" && (s.coin === symbol || s.resolvedCoin === sub.resolvedCoin)
        );
        if (!hasMore) {
          this.sendUnsubscriptionMsg("trades", sub.resolvedCoin);
        }
      }
    };
  }

  // --- HELPERS ---

  private mapInterval(int: string): string {
    switch (int) {
      case "1D":
      case "1d":
        return "1d";
      case "4h":
        return "4h";
      case "1h":
        return "1h";
      case "15m":
        return "15m";
      case "5m":
        return "5m";
      case "1m":
        return "1m";
      default:
        return "15m";
    }
  }

  private intervalToMs(interval: string): number {
    switch (interval) {
      case "1m":
        return 60 * 1000;
      case "5m":
        return 5 * 60 * 1000;
      case "15m":
        return 15 * 60 * 1000;
      case "1h":
        return 60 * 60 * 1000;
      case "4h":
        return 4 * 60 * 60 * 1000;
      case "1d":
      case "1D":
        return 24 * 60 * 60 * 1000;
      default:
        return 15 * 60 * 1000;
    }
  }
}

export const hyperliquidSDK = new HyperliquidPublicClient();
