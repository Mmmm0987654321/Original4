/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type MarketType = 'PERPS' | 'SPOT' | 'STOCKS' | 'FOREX' | 'COMMODITIES' | 'INDICES' | 'PRE_IPO';
export type PerpCategory = 'ALL' | 'AI' | 'DEFI' | 'GAMING' | 'LAYER1' | 'LAYER2' | 'MEMES';

export interface MarketMetadata {
  symbol: string;         // e.g. "BTC", "PURR-SPOT"
  displayName: string;    // e.g. "BTC-USDC", "PURR/USDC"
  baseAsset: string;      // e.g. "BTC", "PURR"
  quoteAsset: string;     // e.g. "USDC"
  marketType: MarketType; // PERPS | SPOT
  category: PerpCategory; // ALL | AI | DEFI | GAMING | LAYER1 | LAYER2 | MEMES
  logo: boolean;          // true ONLY for Top 10 logos
  priority: number;       // Live Asset Index (Perps) or Wire Asset ID (Spot)
  enabled: boolean;       // Active status flag
  szDecimals?: number;    // Size decimal precision
  maxLeverage?: number;   // Maximum leverage allowed
  onlyIsolated?: boolean; // Margin type constraint
  assetIndex?: number;    // Zero-based index in meta.universe (Perps)
  wireAssetId?: number;   // 10000 + pairIndex (Spot)
  coinIdentifier?: string;// WS identifier e.g. "@1"
}

export const EXCLUDED_PERP_SYMBOLS = new Set(["MATIC", "RDNT", "ARK"]);

export interface PerpMarketMeta {
  symbol: string;         // Canonical perp ticker (e.g. "BTC")
  displayName: string;    // User-facing display name (e.g. "BTC-USDC")
  baseAsset: string;      // Base token (e.g. "BTC")
  quoteAsset: string;     // Quote currency ("USDC")
  assetIndex: number;     // Zero-based index 'i' in Hyperliquid meta.universe array
  szDecimals: number;     // Size decimal precision from live API
  maxLeverage: number;    // Max leverage allowed from live API
  onlyIsolated: boolean;  // Isolated margin flag from live API
  isSpot: false;
  category: PerpCategory;
  logo: boolean;
  priority: number;       // Same as assetIndex
  enabled: boolean;
}

export interface SpotMarketMeta {
  symbol: string;         // Spot ticker (e.g. "PURR-SPOT")
  displayName: string;    // Pair display name (e.g. "PURR/USDC")
  pairName: string;       // Exact pair name from API (e.g. "PURR/USDC")
  baseToken: string;      // Base token name (e.g. "PURR")
  quoteToken: string;     // Quote token name (e.g. "USDC")
  tokenIndex: number;     // Token index in spotMeta.tokens
  pairIndex: number;      // Pair index 'p' in spotMeta.universe
  wireAssetId: number;    // 10000 + pairIndex (Spot L1 wire asset ID 'a')
  coinIdentifier: string; // WS coin identifier (e.g. "@1")
  szDecimals: number;     // Size decimals from spotMeta.tokens
  weiDecimals: number;    // Wei decimals from spotMeta.tokens
  isCanonical: boolean;   // Canonical pair status from live API
  isSpot: true;
  category: PerpCategory;
  logo: boolean;
  priority: number;       // Wire asset ID (10000 + pairIndex)
  enabled: boolean;
}

// Top 10 assets allowed to show custom logos
export const TOP_10_LOGO_SYMBOLS = new Set([
  "BTC", "ETH", "SOL", "HYPE", "XRP", "AVAX", "SUI", "ARB", "OP", "ONDO"
]);

// Dynamic array export populated on boot
export const MARKET_REGISTRY: MarketMetadata[] = [];

// Separate In-Memory Registries
const perpRegistry = new Map<string, PerpMarketMeta>();
const perpByAssetIndex = new Map<number, PerpMarketMeta>();

const spotRegistry = new Map<string, SpotMarketMeta>();
const spotByPairIndex = new Map<number, SpotMarketMeta>();
const spotByWireAssetId = new Map<number, SpotMarketMeta>();

/**
 * Normalizes any raw ticker/symbol string into clean base asset and quote
 */
export function extractBaseSymbol(sym: string): string {
  if (!sym) return "";
  let upper = sym.toUpperCase().trim()
    .replace("-USDC", "")
    .replace("/USDC", "")
    .replace("-USD", "")
    .replace("-PRE", "");

  if (upper.startsWith("K") && ["KPEPE", "KBONK", "KFLOKI", "KSHIB", "KNEIRO", "KLUNC"].includes(upper)) {
    upper = upper.substring(1);
  }
  return upper;
}

export interface MarketValidationReport {
  totalRegistryAssets: number;
  totalValidAssets: number;
  invalidAssets: { symbol: string; displayName: string; reason: string }[];
  unmappedAssets: { name: string; szDecimals?: number; maxLeverage?: number }[];
  validationTimeMs: number;
}

/**
 * Helper to fetch Hyperliquid info API via local backend proxy or direct L1 API
 */
async function fetchHLInfo(body: object): Promise<any> {
  const payload = JSON.stringify(body);
  try {
    const res = await fetch("/api/hyperliquid/info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Fallback to direct Hyperliquid API
  }

  const directRes = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
  });

  if (!directRes.ok) {
    throw new Error(`Hyperliquid Info API HTTP ${directRes.status}`);
  }
  return await directRes.json();
}

/**
 * Central Dynamic Market Registry Service
 */
export class MarketRegistryService {
  private static isInitialized = false;
  private static isInitializing = false;
  private static initError: Error | null = null;
  private static initPromise: Promise<void> | null = null;
  private static lastReport: MarketValidationReport | null = null;

  /**
   * Initializes the Central Dynamic Market Registry from Hyperliquid live API endpoints.
   */
  public static async initialize(forceRefresh = false): Promise<void> {
    if (this.isInitialized && !forceRefresh) {
      return;
    }
    if (this.initPromise && !forceRefresh) {
      return this.initPromise;
    }

    this.isInitializing = true;
    this.initError = null;

    this.initPromise = (async () => {
      const startTime = performance.now();
      try {
        console.log("[MarketRegistry] Bootstrapping central dynamic registry from Hyperliquid live API...");

        // 1. Fetch Perpetual Metadata (metaAndAssetCtxs)
        const perpData = await fetchHLInfo({ type: "metaAndAssetCtxs" });
        const [perpMeta] = Array.isArray(perpData) ? perpData : [perpData];

        if (!perpMeta?.universe || !Array.isArray(perpMeta.universe)) {
          throw new Error("Invalid Perpetual market metadata structure received from Hyperliquid API");
        }

        perpRegistry.clear();
        perpByAssetIndex.clear();

        perpMeta.universe.forEach((u: any, idx: number) => {
          if (!u?.name) return;
          const sym = String(u.name).trim().toUpperCase();
          const baseAsset = extractBaseSymbol(sym);
          const maxLeverage = typeof u.maxLeverage === "number" && u.maxLeverage > 0 ? u.maxLeverage : 50;
          const szDecimals = typeof u.szDecimals === "number" ? u.szDecimals : 4;
          const onlyIsolated = Boolean(u.onlyIsolated);

          let category: PerpCategory = "ALL";
          if (["NEAR", "RENDER", "TAO", "FET", "WLD", "AIXBT", "VIRTUAL", "GRIFFAIN", "CHIP", "GRASS", "IO", "KAITO"].includes(baseAsset)) category = "AI";
          else if (["ONDO", "AAVE", "LINK", "UNI", "ENA", "PENDLE", "JUP", "PYTH", "DYDX", "CRV", "LDO", "AERO", "MORPHO", "ETHFI", "EIGEN", "COMP", "SNX"].includes(baseAsset)) category = "DEFI";
          else if (["GALA", "APE", "AXS", "IMX", "SAND", "BIGTIME", "NOT", "HMSTR", "SUPER", "YGG"].includes(baseAsset)) category = "GAMING";
          else if (["BTC", "ETH", "SOL", "HYPE", "XRP", "AVAX", "SUI", "ADA", "BNB", "DOT", "TRX", "APT", "SEI", "TIA", "TON", "LTC", "BCH", "ATOM", "ALGO", "MON", "BERA", "INIT", "ZEC", "2Z"].includes(baseAsset)) category = "LAYER1";
          else if (["ARB", "OP", "POL", "MNT", "STRK", "ZK", "MOVE", "LINEA", "AZTEC", "HEMI"].includes(baseAsset)) category = "LAYER2";
          else if (["DOGE", "SHIB", "PEPE", "BONK", "FLOKI", "WIF", "POPCAT", "PENGU", "FARTCOIN", "GOAT", "MOODENG", "NEIRO", "PNUT", "BOME", "BRETT", "PURR", "TRUMP"].includes(baseAsset)) category = "MEMES";

          const isExcluded = EXCLUDED_PERP_SYMBOLS.has(sym);

          const perpItem: PerpMarketMeta = {
            symbol: sym,
            displayName: `${sym}-USDC`,
            baseAsset,
            quoteAsset: "USDC",
            assetIndex: idx, // Live zero-based array index in meta.universe
            szDecimals,
            maxLeverage,
            onlyIsolated,
            isSpot: false,
            category,
            logo: TOP_10_LOGO_SYMBOLS.has(baseAsset),
            priority: idx,
            enabled: !isExcluded,
          };

          if (!isExcluded) {
            perpRegistry.set(sym, perpItem);
            perpRegistry.set(`${sym}-USDC`, perpItem);
          }
          perpByAssetIndex.set(idx, perpItem);
        });

        // 2. Fetch Spot Metadata (spotMetaAndAssetCtxs)
        try {
          const spotData = await fetchHLInfo({ type: "spotMetaAndAssetCtxs" });
          const [spotMeta] = Array.isArray(spotData) ? spotData : [spotData];

          if (spotMeta?.tokens && spotMeta?.universe && Array.isArray(spotMeta.universe)) {
            spotRegistry.clear();
            spotByPairIndex.clear();
            spotByWireAssetId.clear();

            const tokensMap = new Map<number, any>();
            if (Array.isArray(spotMeta.tokens)) {
              spotMeta.tokens.forEach((t: any) => {
                if (typeof t?.index === "number") {
                  tokensMap.set(t.index, t);
                }
              });
            }

            spotMeta.universe.forEach((pair: any, pIdx: number) => {
              if (!pair?.name) return;
              const pairIndex = typeof pair.index === "number" ? pair.index : pIdx;
              const wireAssetId = 10000 + pairIndex;
              const coinIdentifier = pair.name?.startsWith("@") ? pair.name : `@${pairIndex + 1}`;

              const baseTokenIdx = Array.isArray(pair.tokens) ? pair.tokens[0] : undefined;
              const quoteTokenIdx = Array.isArray(pair.tokens) ? pair.tokens[1] : undefined;

              const baseTokInfo = baseTokenIdx !== undefined ? tokensMap.get(baseTokenIdx) : undefined;
              const quoteTokInfo = quoteTokenIdx !== undefined ? tokensMap.get(quoteTokenIdx) : undefined;

              const baseToken = baseTokInfo?.name || pair.name.split("/")[0] || "UNKNOWN";
              const quoteToken = quoteTokInfo?.name || pair.name.split("/")[1] || "USDC";

              const szDecimals = typeof baseTokInfo?.szDecimals === "number" ? baseTokInfo.szDecimals : 0;
              const weiDecimals = typeof baseTokInfo?.weiDecimals === "number" ? baseTokInfo.weiDecimals : 8;

              const pairName = String(pair.name).trim(); // e.g. "PURR/USDC"
              const spotSymbol = `${baseToken}-SPOT`;

              const spotItem: SpotMarketMeta = {
                symbol: spotSymbol,
                displayName: pairName,
                pairName,
                baseToken,
                quoteToken,
                tokenIndex: baseTokenIdx ?? 0,
                pairIndex,
                wireAssetId,
                coinIdentifier,
                szDecimals,
                weiDecimals,
                isCanonical: Boolean(pair.isCanonical),
                isSpot: true,
                category: "ALL",
                logo: TOP_10_LOGO_SYMBOLS.has(baseToken),
                priority: wireAssetId,
                enabled: true,
              };

              spotRegistry.set(spotSymbol, spotItem);
              spotRegistry.set(pairName, spotItem);
              spotRegistry.set(`${baseToken}-USDC`, spotItem);
              spotRegistry.set(coinIdentifier, spotItem);
              if (!spotRegistry.has(baseToken)) {
                spotRegistry.set(baseToken, spotItem);
              }

              spotByPairIndex.set(pairIndex, spotItem);
              spotByWireAssetId.set(wireAssetId, spotItem);
            });
          }
        } catch (spotErr) {
          console.warn("[MarketRegistry] Optional spot metadata fetch notice:", spotErr);
        }

        // Sync legacy MARKET_REGISTRY array
        MARKET_REGISTRY.length = 0;
        const allActive = this.getAllMarkets();
        MARKET_REGISTRY.push(...allActive);

        this.isInitialized = true;
        this.isInitializing = false;

        const validationTimeMs = Math.round(performance.now() - startTime);
        this.lastReport = {
          totalRegistryAssets: perpRegistry.size + spotRegistry.size,
          totalValidAssets: allActive.length,
          invalidAssets: [],
          unmappedAssets: [],
          validationTimeMs,
        };

        console.log(`[MarketRegistry] Dynamic registry ready in ${validationTimeMs}ms: ${perpByAssetIndex.size} Perps, ${spotByPairIndex.size} Spot markets loaded.`);
      } catch (err: any) {
        this.isInitializing = false;
        this.initError = err instanceof Error ? err : new Error(String(err));
        console.error("[MarketRegistry] Registry initialization failed:", this.initError);
        throw this.initError;
      }
    })();

    return this.initPromise;
  }

  /**
   * Returns true if registry has successfully fetched live metadata.
   */
  public static isReady(): boolean {
    return this.isInitialized;
  }

  /**
   * Returns initialization error if registry failed to bootstrap.
   */
  public static getInitializationError(): Error | null {
    return this.initError;
  }

  /**
   * Gets perpetual market metadata by symbol.
   */
  public static getPerpMarket(symbol: string): PerpMarketMeta | undefined {
    if (!symbol) return undefined;
    const clean = symbol.trim().toUpperCase();
    if (clean.endsWith("-SPOT") || clean.startsWith("SPOT-") || clean.startsWith("@") || EXCLUDED_PERP_SYMBOLS.has(clean)) {
      return undefined;
    }
    if (perpRegistry.has(clean)) {
      return perpRegistry.get(clean);
    }
    const base = extractBaseSymbol(clean);
    if (EXCLUDED_PERP_SYMBOLS.has(base)) {
      return undefined;
    }
    return perpRegistry.get(base);
  }

  /**
   * Gets spot market metadata by symbol, pair name, or coin identifier (@1).
   */
  public static getSpotMarket(symbol: string): SpotMarketMeta | undefined {
    if (!symbol) return undefined;
    const clean = symbol.trim().toUpperCase();
    if (spotRegistry.has(clean)) {
      return spotRegistry.get(clean);
    }
    if (clean.endsWith("-SPOT")) {
      const base = clean.replace("-SPOT", "");
      return spotRegistry.get(`${base}-SPOT`) || spotRegistry.get(base);
    }
    if (clean.startsWith("SPOT-")) {
      const base = clean.replace("SPOT-", "");
      return spotRegistry.get(`${base}-SPOT`) || spotRegistry.get(base);
    }
    const base = extractBaseSymbol(clean);
    return spotRegistry.get(`${base}-SPOT`) || spotRegistry.get(base);
  }

  /**
   * Gets all loaded perpetual markets.
   */
  public static getAllPerpMarkets(): PerpMarketMeta[] {
    return Array.from(new Set(perpByAssetIndex.values())).filter((p) => p.enabled);
  }

  /**
   * Gets all loaded spot markets.
   */
  public static getAllSpotMarkets(): SpotMarketMeta[] {
    return Array.from(new Set(spotByPairIndex.values()));
  }

  /**
   * Returns exact zero-based asset index 'i' in meta.universe for perpetuals.
   */
  public static getPerpAssetIndex(symbol: string): number | undefined {
    return this.getPerpMarket(symbol)?.assetIndex;
  }

  /**
   * Returns WebSocket coin identifier (@1, @2, etc.) for spot market.
   */
  public static getSpotMarketIdentifier(symbol: string): string | undefined {
    return this.getSpotMarket(symbol)?.coinIdentifier;
  }

  /**
   * Returns exact L1 wire asset ID (10000 + pairIndex) for spot orders.
   */
  public static getSpotWireAssetId(symbol: string): number | undefined {
    return this.getSpotMarket(symbol)?.wireAssetId;
  }

  /**
   * Backward-compatible lookup returning a MarketMetadata object.
   */
  public static getMarket(symbol: string): MarketMetadata {
    if (!symbol) {
      const btc = this.getPerpMarket("BTC");
      if (btc) return this.mapPerpToMarketMeta(btc);
      return {
        symbol: "BTC",
        displayName: "BTC-USDC",
        baseAsset: "BTC",
        quoteAsset: "USDC",
        marketType: "PERPS",
        category: "LAYER1",
        logo: true,
        priority: 0,
        enabled: true,
      };
    }

    const clean = symbol.trim().toUpperCase();
    const isExplicitSpot = clean.endsWith("-SPOT") || clean.startsWith("SPOT-") || clean.startsWith("@");

    if (isExplicitSpot) {
      // Direct to Spot market for explicit Spot identifiers
      const spot = this.getSpotMarket(clean);
      if (spot) {
        return this.mapSpotToMarketMeta(spot);
      }
    } else {
      // Check Perp market first for standard symbols
      const perp = this.getPerpMarket(clean);
      if (perp) {
        return this.mapPerpToMarketMeta(perp);
      }

      // Check Spot market if not found in Perp
      const spot = this.getSpotMarket(clean);
      if (spot) {
        return this.mapSpotToMarketMeta(spot);
      }
    }

    // Fallback if registry not ready or unknown symbol
    if (!this.isInitialized && !this.isInitializing) {
      this.initialize().catch(() => {});
    }

    const base = isExplicitSpot ? clean.replace("-SPOT", "").replace("SPOT-", "") : extractBaseSymbol(clean);
    const isSpot = isExplicitSpot;

    const isExcludedPerp = !isSpot && (EXCLUDED_PERP_SYMBOLS.has(clean) || EXCLUDED_PERP_SYMBOLS.has(base));

    return {
      symbol: clean,
      displayName: clean.includes("-") || clean.includes("/") ? clean : `${clean}-USDC`,
      baseAsset: base,
      quoteAsset: "USDC",
      marketType: isSpot ? "SPOT" : "PERPS",
      category: "ALL",
      logo: TOP_10_LOGO_SYMBOLS.has(base),
      priority: 999,
      enabled: !isExcludedPerp,
    };
  }

  private static mapPerpToMarketMeta(p: PerpMarketMeta): MarketMetadata {
    return {
      symbol: p.symbol,
      displayName: p.displayName,
      baseAsset: p.baseAsset,
      quoteAsset: p.quoteAsset,
      marketType: "PERPS",
      category: p.category,
      logo: p.logo,
      priority: p.assetIndex,
      enabled: p.enabled,
      szDecimals: p.szDecimals,
      maxLeverage: p.maxLeverage,
      onlyIsolated: p.onlyIsolated,
      assetIndex: p.assetIndex,
    };
  }

  private static mapSpotToMarketMeta(s: SpotMarketMeta): MarketMetadata {
    return {
      symbol: s.symbol,
      displayName: s.displayName,
      baseAsset: s.baseToken,
      quoteAsset: s.quoteToken,
      marketType: "SPOT",
      category: "ALL",
      logo: s.logo,
      priority: s.wireAssetId,
      enabled: s.enabled,
      szDecimals: s.szDecimals,
      wireAssetId: s.wireAssetId,
      coinIdentifier: s.coinIdentifier,
    };
  }

  public static getMarketsByType(mType: MarketType): MarketMetadata[] {
    if (mType === "SPOT") {
      return this.getAllSpotMarkets().map((s) => this.mapSpotToMarketMeta(s));
    }
    return this.getAllPerpMarkets().map((p) => this.mapPerpToMarketMeta(p));
  }

  public static hasSpotMarket(symbol: string): boolean {
    return this.getSpotMarket(symbol) !== undefined;
  }

  public static hasPerpMarket(symbol: string): boolean {
    return this.getPerpMarket(symbol) !== undefined;
  }

  public static getSpotSymbol(symbol: string): string {
    const spot = this.getSpotMarket(symbol);
    if (spot) return spot.symbol;
    const base = extractBaseSymbol(symbol);
    return `${base}-SPOT`;
  }

  public static getPerpSymbol(symbol: string): string {
    const perp = this.getPerpMarket(symbol);
    if (perp) return perp.symbol;
    const base = extractBaseSymbol(symbol);
    return base;
  }

  public static getPerpMarketsByCategory(cat: PerpCategory): MarketMetadata[] {
    const perps = this.getAllPerpMarkets();
    if (cat === "ALL") {
      return perps.map((p) => this.mapPerpToMarketMeta(p));
    }
    return perps.filter((p) => p.category === cat).map((p) => this.mapPerpToMarketMeta(p));
  }

  public static getAllMarkets(): MarketMetadata[] {
    const perps = this.getAllPerpMarkets().map((p) => this.mapPerpToMarketMeta(p));
    const spots = this.getAllSpotMarkets().map((s) => this.mapSpotToMarketMeta(s));
    return [...perps, ...spots];
  }

  public static async validateAgainstUniverse(): Promise<MarketValidationReport> {
    await this.initialize();
    return this.lastReport || {
      totalRegistryAssets: perpRegistry.size + spotRegistry.size,
      totalValidAssets: MARKET_REGISTRY.length,
      invalidAssets: [],
      unmappedAssets: [],
      validationTimeMs: 0,
    };
  }

  public static getValidationReport(): MarketValidationReport | null {
    return this.lastReport;
  }

  public static getRegistryStats() {
    const perps = this.getAllPerpMarkets();
    const spots = this.getAllSpotMarkets();

    return {
      total: perps.length + spots.length,
      perps: perps.length,
      spot: spots.length,
      ai: perps.filter((p) => p.category === "AI").length,
      defi: perps.filter((p) => p.category === "DEFI").length,
      gaming: perps.filter((p) => p.category === "GAMING").length,
      layer1: perps.filter((p) => p.category === "LAYER1").length,
      layer2: perps.filter((p) => p.category === "LAYER2").length,
      memes: perps.filter((p) => p.category === "MEMES").length,
    };
  }
}

// Auto-trigger initialization on module import
if (typeof window !== "undefined") {
  MarketRegistryService.initialize().catch((err) => {
    console.warn("[MarketRegistry] Eager boot warning:", err);
  });
}
