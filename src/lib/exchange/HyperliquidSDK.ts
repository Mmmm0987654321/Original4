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

  // --- DYNAMIC HIP-3 & SPOT MARKET RESOLUTION ---
  private coinToExact: Map<string, string> = new Map();
  private exactToCoins: Map<string, Set<string>> = new Map();
  private discoveredDexs: string[] = [];
  private isMetadataLoaded = false;
  private metadataPromise: Promise<void> | null = null;

  // --- REST REQUEST CACHING & DEDUPLICATION ---
  private metaCache: { data: HyperliquidMetaAssetCtx[]; timestamp: number } | null = null;
  private metaPromise: Promise<HyperliquidMetaAssetCtx[]> | null = null;

  private midsCache: { data: Record<string, number>; timestamp: number } | null = null;
  private midsPromise: Promise<Record<string, number>> | null = null;

  private candlePromiseCache: Map<string, Promise<HyperliquidCandle[]>> = new Map();
  private candleDataCache: Map<string, { data: HyperliquidCandle[]; timestamp: number }> = new Map();

  constructor() {
    // Start dynamic market metadata & WS automatically
    this.fetchMarketMetadata();
    this.connectWS();
  }

  public async fetchMarketMetadata(): Promise<void> {
    if (this.isMetadataLoaded) return;
    if (this.metadataPromise) return this.metadataPromise;

    this.metadataPromise = (async () => {
      try {
        // 1. Core Perps
        const coreData = await this.postInfoRequest({ type: "metaAndAssetCtxs" });
        if (coreData && coreData[0]?.universe && Array.isArray(coreData[0].universe)) {
          coreData[0].universe.forEach((u: any) => {
            if (u?.name) {
              const sym = String(u.name).toUpperCase();
              this.registerCoinMapping(sym, u.name);
              this.registerCoinMapping(`${sym}-USDC`, u.name);
            }
          });
        }

        // 2. Discover HIP-3 DEXes
        const dexsData = await this.postInfoRequest({ type: "perpDexs" });
        if (dexsData && Array.isArray(dexsData)) {
          const dexs: string[] = [];
          dexsData.forEach((d: any) => {
            if (d) {
              const dexName = typeof d === "string" ? d : (d.name || d);
              if (dexName && typeof dexName === "string") dexs.push(dexName);
            }
          });
          this.discoveredDexs = dexs;

          await Promise.all(
            dexs.map(async (dex) => {
              try {
                const dData = await this.postInfoRequest({ type: "metaAndAssetCtxs", dex });
                if (dData && dData[0]?.universe && Array.isArray(dData[0].universe)) {
                  dData[0].universe.forEach((u: any) => {
                    if (u?.name) {
                      const fullCoin = String(u.name); // e.g. "xyz:AAPL"
                      const cleanSym = fullCoin.includes(":") ? fullCoin.split(":")[1].toUpperCase() : fullCoin.toUpperCase();
                      this.registerCoinMapping(cleanSym, fullCoin);
                      this.registerCoinMapping(`${cleanSym}-USDC`, fullCoin);
                      this.registerCoinMapping(fullCoin.toUpperCase(), fullCoin);
                    }
                  });
                }
              } catch (dexErr) {
                console.warn(`[HyperliquidSDK] Could not load dex ${dex} metadata:`, dexErr);
              }
            })
          );
        }

        // 3. Spot Meta
        const spotData = await this.postInfoRequest({ type: "spotMetaAndAssetCtxs" });
        if (spotData && spotData[0]) {
          const spotMeta = spotData[0];
          const tokenIndexToName = new Map<number, string>();
          if (spotMeta?.tokens && Array.isArray(spotMeta.tokens)) {
            spotMeta.tokens.forEach((tok: any) => {
              if (tok?.index !== undefined && tok?.name) {
                tokenIndexToName.set(tok.index, String(tok.name).toUpperCase());
              }
            });
          }

          if (spotMeta?.universe && Array.isArray(spotMeta.universe)) {
            spotMeta.universe.forEach((pair: any, index: number) => {
              if (pair) {
                const coinId = pair.name?.startsWith("@") ? pair.name : (pair.name === "PURR/USDC" ? "PURR/USDC" : `@${pair.index ?? index}`);
                let baseName = "";
                if (pair.tokens && Array.isArray(pair.tokens) && pair.tokens.length > 0) {
                  baseName = tokenIndexToName.get(pair.tokens[0]) || "";
                }
                if (!baseName && pair.name) {
                  baseName = pair.name.split("/")[0].toUpperCase();
                }
                if (baseName) {
                  this.registerCoinMapping(`${baseName}-SPOT`, coinId);
                  this.registerCoinMapping(`${baseName}-SPOT-USDC`, coinId);
                  this.registerCoinMapping(`${baseName}-USDC`, coinId);
                  this.spotCoinMap.set(baseName, coinId);
                  this.spotCoinMap.set(`${baseName}-SPOT`, coinId);

                  if (pair.name === "PURR/USDC") {
                    this.registerCoinMapping("PURR", coinId);
                  }
                }
              }
            });
          }
        }

        this.isMetadataLoaded = true;
      } catch (err) {
        console.warn("[HyperliquidSDK] fetchMarketMetadata error:", err);
      } finally {
        this.metadataPromise = null;
      }
    })();

    return this.metadataPromise;
  }

  private registerCoinMapping(aliasSymbol: string, exactCoin: string) {
    const key = aliasSymbol.toUpperCase().trim();
    this.coinToExact.set(key, exactCoin);

    if (!this.exactToCoins.has(exactCoin)) {
      this.exactToCoins.set(exactCoin, new Set());
    }
    this.exactToCoins.get(exactCoin)!.add(key);

    const keyUpper = exactCoin.toUpperCase();
    if (!this.exactToCoins.has(keyUpper)) {
      this.exactToCoins.set(keyUpper, new Set());
    }
    this.exactToCoins.get(keyUpper)!.add(key);
  }

  public resolveCoinIdentifier(rawSymbol: string, isSpot?: boolean): string {
    if (!rawSymbol) return "BTC";
    const upper = rawSymbol.toUpperCase().trim();
    if (upper.startsWith("@")) return upper;

    if (this.coinToExact.has(upper)) {
      return this.coinToExact.get(upper)!;
    }

    const cleanBase = upper.replace("-SPOT", "").replace("SPOT-", "").replace("-USDC", "").replace("/USDC", "").replace("-PRE", "");

    if (isSpot || upper.endsWith("-SPOT")) {
      if (this.spotCoinMap.has(cleanBase)) {
        return this.spotCoinMap.get(cleanBase)!;
      }
      if (this.spotCoinMap.has(`${cleanBase}-SPOT`)) {
        return this.spotCoinMap.get(`${cleanBase}-SPOT`)!;
      }
      if (this.coinToExact.has(`${cleanBase}-SPOT`)) {
        return this.coinToExact.get(`${cleanBase}-SPOT`)!;
      }
    }

    if (this.coinToExact.has(cleanBase)) {
      return this.coinToExact.get(cleanBase)!;
    }

    return cleanBase;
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
      const data = await this.postInfoRequest({ type: "spotMetaAndAssetCtxs" });
      if (!data) return;
      const [spotMeta] = data;
      
      const tokenIndexToName = new Map<number, string>();
      if (spotMeta?.tokens && Array.isArray(spotMeta.tokens)) {
        spotMeta.tokens.forEach((tok: any) => {
          if (tok?.index !== undefined && tok?.name) {
            tokenIndexToName.set(tok.index, String(tok.name).toUpperCase());
          }
        });
      }

      if (spotMeta?.universe && Array.isArray(spotMeta.universe)) {
        spotMeta.universe.forEach((pair: any, index: number) => {
          if (pair) {
            const coinId = pair.name?.startsWith("@") ? pair.name : `@${pair.index ?? (index + 1)}`;
            let baseName = "";
            if (pair.tokens && Array.isArray(pair.tokens) && pair.tokens.length > 0) {
              baseName = tokenIndexToName.get(pair.tokens[0]) || "";
            }
            if (!baseName && pair.name) {
              baseName = pair.name.split("/")[0].toUpperCase();
            }
            if (baseName) {
              this.spotCoinMap.set(baseName, coinId);
              this.spotCoinMap.set(`${baseName}-SPOT`, coinId);
              this.spotCoinMap.set(`${baseName}-USDC`, coinId);
              this.spotCoinMap.set(coinId, coinId);
            }
          }
        });
      }
    } catch (err) {
      console.warn("[HyperliquidSDK] Could not load spotMetaAndAssetCtxs:", err);
    }
  }

  // --- REST ENDPOINTS ---

  /**
   * Fetch all real-time mid prices for all coins on Hyperliquid across Core, Spot, and HIP-3 DEXes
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
        await this.fetchMarketMetadata();

        const requests: Promise<any>[] = [
          this.postInfoRequest({ type: "allMids" })
        ];

        for (const dex of this.discoveredDexs) {
          requests.push(this.postInfoRequest({ type: "allMids", dex }));
        }

        const results = await Promise.all(requests);
        const parsed: Record<string, number> = {};

        results.forEach((raw) => {
          if (raw && typeof raw === "object") {
            for (const [coin, pxStr] of Object.entries(raw as Record<string, string>)) {
              const val = parseFloat(pxStr);
              if (!isNaN(val) && val > 0) {
                const exactCoin = coin;
                const exactUpper = coin.toUpperCase();
                parsed[exactCoin] = val;
                parsed[exactUpper] = val;

                const aliases = this.exactToCoins.get(exactCoin) || this.exactToCoins.get(exactUpper);
                if (aliases) {
                  aliases.forEach((alias) => {
                    parsed[alias] = val;
                  });
                }
              }
            }
          }
        });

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
    if (this.metaCache && now - this.metaCache.timestamp < 15000) {
      return this.metaCache.data;
    }
    if (this.metaPromise) {
      return this.metaPromise;
    }

    this.metaPromise = (async () => {
      try {
        await this.fetchMarketMetadata();

        const mapped: HyperliquidMetaAssetCtx[] = [];
        const seenSymbols = new Set<string>();

        // 1. Core Perps
        try {
          const data = await this.postInfoRequest({ type: "metaAndAssetCtxs" });
          if (data && data[0]?.universe && Array.isArray(data[1])) {
            const [meta, assetCtxs]: [any, any[]] = data;
            meta.universe.forEach((u: any, idx: number) => {
              const ctx = assetCtxs[idx] || {};
              const name = u.name;
              seenSymbols.add(name.toUpperCase());
              mapped.push({
                name,
                szDecimals: u.szDecimals,
                maxLeverage: u.maxLeverage,
                onlyIsolated: u.onlyIsolated,
                markPx: parseFloat(ctx.markPx) || 0,
                midPx: parseFloat(ctx.midPx) || 0,
                prevDayPx: parseFloat(ctx.prevDayPx) || 0,
                funding: parseFloat(ctx.funding) || 0,
                openInterest: parseFloat(ctx.openInterest) || 0,
                dayNtlVlm: parseFloat(ctx.dayNtlVlm) || 0,
              });
            });
          }
        } catch (coreErr) {
          console.warn("[HyperliquidSDK] Error fetching core metaAndAssetCtxs:", coreErr);
        }

        // 2. HIP-3 DEXes
        if (this.discoveredDexs && this.discoveredDexs.length > 0) {
          await Promise.all(
            this.discoveredDexs.map(async (dex) => {
              try {
                const dexData = await this.postInfoRequest({ type: "metaAndAssetCtxs", dex });
                if (dexData && dexData[0]?.universe && Array.isArray(dexData[1])) {
                  const [dMeta, dAssetCtxs]: [any, any[]] = dexData;
                  dMeta.universe.forEach((u: any, idx: number) => {
                    const ctx = dAssetCtxs[idx] || {};
                    const rawName = u.name;
                    const cleanName = rawName.includes(":") ? rawName.split(":")[1].toUpperCase() : rawName.toUpperCase();

                    if (!seenSymbols.has(cleanName)) {
                      seenSymbols.add(cleanName);
                      mapped.push({
                        name: cleanName,
                        szDecimals: u.szDecimals,
                        maxLeverage: u.maxLeverage,
                        onlyIsolated: u.onlyIsolated,
                        markPx: parseFloat(ctx.markPx) || 0,
                        midPx: parseFloat(ctx.midPx) || 0,
                        prevDayPx: parseFloat(ctx.prevDayPx) || 0,
                        funding: parseFloat(ctx.funding) || 0,
                        openInterest: parseFloat(ctx.openInterest) || 0,
                        dayNtlVlm: parseFloat(ctx.dayNtlVlm) || 0,
                      });
                    }
                  });
                }
              } catch (dexErr) {
                console.warn(`[HyperliquidSDK] Error fetching DEX ${dex} meta:`, dexErr);
              }
            })
          );
        }

        // 3. Spot Markets
        try {
          const spotData = await this.postInfoRequest({ type: "spotMetaAndAssetCtxs" });
          if (spotData && spotData[0]?.universe && Array.isArray(spotData[1])) {
            const [spotMeta, spotAssetCtxs]: [any, any[]] = spotData;
            
            const tokenIndexToName = new Map<number, string>();
            if (spotMeta?.tokens && Array.isArray(spotMeta.tokens)) {
              spotMeta.tokens.forEach((tok: any) => {
                if (tok?.index !== undefined && tok?.name) {
                  tokenIndexToName.set(tok.index, String(tok.name).toUpperCase());
                }
              });
            }

            spotMeta.universe.forEach((pair: any, idx: number) => {
              const ctx = spotAssetCtxs[idx] || {};
              let baseName = "";
              if (pair.tokens && Array.isArray(pair.tokens) && pair.tokens.length > 0) {
                baseName = tokenIndexToName.get(pair.tokens[0]) || "";
              }
              if (!baseName && pair.name) {
                baseName = pair.name.split("/")[0].toUpperCase();
              }

              if (baseName) {
                const spotSym = `${baseName}-SPOT`;
                if (!seenSymbols.has(spotSym)) {
                  seenSymbols.add(spotSym);
                  mapped.push({
                    name: spotSym,
                    szDecimals: pair.szDecimals || 2,
                    maxLeverage: 1,
                    onlyIsolated: true,
                    markPx: parseFloat(ctx.markPx) || 0,
                    midPx: parseFloat(ctx.midPx) || 0,
                    prevDayPx: parseFloat(ctx.prevDayPx) || 0,
                    funding: 0,
                    openInterest: 0,
                    dayNtlVlm: parseFloat(ctx.dayNtlVlm) || 0,
                  });
                }
              }
            });
          }
        } catch (spotErr) {
          console.warn("[HyperliquidSDK] Error fetching spotMetaAndAssetCtxs:", spotErr);
        }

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
   */
  public async fetchClearinghouseState(userAddress: string): Promise<any> {
    if (!userAddress || !userAddress.startsWith("0x")) return null;
    try {
      const res = await this.postInfoRequest({
        type: "clearinghouseState",
        user: userAddress.toLowerCase(),
      });
      return res;
    } catch (err) {
      console.warn("[HyperliquidSDK] fetchClearinghouseState error:", err);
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

    // Send subscriptions
    const uniqueSubs = new Set<string>();
    this.subscriptions.forEach((sub) => {
      const key = `${sub.type}:${sub.coin || "global"}`;
      if (uniqueSubs.has(key)) return;
      uniqueSubs.add(key);

      this.sendSubscriptionMsg(sub.type, sub.coin);
    });
  }

  private sendSubscriptionMsg(type: "allMids" | "l2Book" | "trades", coin?: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const payload: any = {
      method: "subscribe",
      subscription: { type },
    };
    if (coin) {
      payload.subscription.coin = coin.toUpperCase();
    }

    this.ws.send(JSON.stringify(payload));
  }

  private sendUnsubscriptionMsg(type: "allMids" | "l2Book" | "trades", coin?: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const payload: any = {
      method: "unsubscribe",
      subscription: { type },
    };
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
      for (const [c, p] of Object.entries(data.mids as Record<string, string>)) {
        const num = parseFloat(p);
        if (!isNaN(num) && num > 0) {
          const exactCoin = c;
          const upperCoin = c.toUpperCase();
          parsedMids[exactCoin] = num;
          parsedMids[upperCoin] = num;

          const aliases = this.exactToCoins.get(exactCoin) || this.exactToCoins.get(upperCoin);
          if (aliases) {
            aliases.forEach((alias) => {
              parsedMids[alias] = num;
            });
          }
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

    // Make sure WS is connected & subscription message sent
    this.connectWS();
    this.sendSubscriptionMsg("allMids");

    return () => {
      this.subscriptions.delete(id);
      // If no more allMids subscribers exist, send unsubscribe
      const hasMore = Array.from(this.subscriptions.values()).some((s) => s.type === "allMids");
      if (!hasMore) {
        this.sendUnsubscriptionMsg("allMids");
      }
    };
  }

  public subscribeL2Book(coin: string, callback: (bookData: HyperliquidL2BookData) => void, isSpot?: boolean): () => void {
    const symbol = coin.toUpperCase();
    const resolvedCoin = this.resolveCoinIdentifier(coin, isSpot);
    const id = `l2Book_${symbol}_${Math.random().toString(36).substring(2, 9)}`;
    const sub: ActiveSubscription = { id, type: "l2Book", coin: symbol, resolvedCoin, callback };

    const isAlreadySubscribed = Array.from(this.subscriptions.values()).some(
      (s) => s.type === "l2Book" && (s.coin === symbol || s.resolvedCoin === resolvedCoin)
    );

    this.subscriptions.set(id, sub);

    this.connectWS();
    if (!isAlreadySubscribed) {
      this.sendSubscriptionMsg("l2Book", resolvedCoin);
    }

    return () => {
      this.subscriptions.delete(id);
      const hasMore = Array.from(this.subscriptions.values()).some(
        (s) => s.type === "l2Book" && (s.coin === symbol || s.resolvedCoin === resolvedCoin)
      );
      if (!hasMore) {
        this.sendUnsubscriptionMsg("l2Book", resolvedCoin);
      }
    };
  }

  public subscribeTrades(coin: string, callback: (trades: HyperliquidTradeData[]) => void, isSpot?: boolean): () => void {
    const symbol = coin.toUpperCase();
    const resolvedCoin = this.resolveCoinIdentifier(coin, isSpot);
    const id = `trades_${symbol}_${Math.random().toString(36).substring(2, 9)}`;
    const sub: ActiveSubscription = { id, type: "trades", coin: symbol, resolvedCoin, callback };

    const isAlreadySubscribed = Array.from(this.subscriptions.values()).some(
      (s) => s.type === "trades" && (s.coin === symbol || s.resolvedCoin === resolvedCoin)
    );

    this.subscriptions.set(id, sub);

    this.connectWS();
    if (!isAlreadySubscribed) {
      this.sendSubscriptionMsg("trades", resolvedCoin);
    }

    return () => {
      this.subscriptions.delete(id);
      const hasMore = Array.from(this.subscriptions.values()).some(
        (s) => s.type === "trades" && (s.coin === symbol || s.resolvedCoin === resolvedCoin)
      );
      if (!hasMore) {
        this.sendUnsubscriptionMsg("trades", resolvedCoin);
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
