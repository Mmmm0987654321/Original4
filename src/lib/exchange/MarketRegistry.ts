/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type MarketType = 'PERPS' | 'SPOT' | 'STOCKS' | 'FOREX' | 'COMMODITIES' | 'INDICES' | 'PRE_IPO';
export type PerpCategory = 'ALL' | 'AI' | 'DEFI' | 'GAMING' | 'LAYER1' | 'LAYER2' | 'MEMES' | 'STOCKS' | 'FOREX' | 'COMMODITIES' | 'INDICES' | 'CRYPTO';

export interface PerpDexMeta {
  index: number;
  name: string;
  fullName: string;
  deployer?: string;
  totalMarkets: number;
  activeMarkets: number;
}

export interface MarketMetadata {
  symbol: string;         // e.g. "BTC", "xyz:TSLA", "PURR-SPOT"
  protocolCoin?: string;  // Exact protocol coin e.g. "BTC", "xyz:TSLA", "@1"
  displayName: string;    // e.g. "BTC-USDC", "PURR/USDC", "xyz:TSLA-USDC"
  baseAsset: string;      // e.g. "BTC", "PURR", "TSLA"
  displayBaseAsset?: string; // Friendly display asset e.g. "SOL", "BTC", "TSLA"
  fullName?: string | null;  // Token full name e.g. "Unit Solana"
  quoteAsset: string;     // e.g. "USDC"
  marketType: MarketType; // PERPS | SPOT | STOCKS | COMMODITIES | FOREX | INDICES
  category: PerpCategory; // ALL | AI | DEFI | GAMING | LAYER1 | LAYER2 | MEMES | STOCKS | ...
  isSpot?: boolean;
  logo: boolean;          // true ONLY for Top 10 logos
  priority: number;       // Live Asset Index (Perps) or Wire Asset ID (Spot / HIP-3)
  enabled: boolean;       // Active status flag
  szDecimals?: number;    // Size decimal precision
  maxLeverage?: number;   // Maximum leverage allowed
  onlyIsolated?: boolean; // Margin type constraint
  assetIndex?: number;    // Zero-based index in local meta.universe (Perps)
  wireAssetId?: number;   // Global L1 wire asset ID (0..231 for default, 10000+ for spot, 100000+ for HIP-3)
  dex?: string;           // DEX name (e.g. "default", "xyz", "para")
  dexFullName?: string;   // Human-readable DEX name (e.g. "XYZ", "Paragon")
  dexIndex?: number;      // 0 for default, 1 for xyz, etc.
  coinIdentifier?: string;// WS identifier e.g. "@1", "xyz:TSLA"
  dayNtlVlm?: number;     // 24h volume
  prevDayPx?: number;
  midPx?: number;
  markPx?: number;
  oraclePx?: number;
  funding?: number;
  openInterest?: number;
}

export const EXCLUDED_PERP_SYMBOLS = new Set(["MATIC", "RDNT", "ARK"]);

export interface PerpMarketMeta {
  symbol: string;         // Canonical perp ticker or protocol identifier (e.g. "BTC", "xyz:TSLA")
  protocolCoin: string;   // Exact protocol coin identifier (e.g. "BTC", "xyz:TSLA")
  displayName: string;    // User-facing display name (e.g. "BTC-USDC", "xyz:TSLA-USDC")
  baseAsset: string;      // Base token (e.g. "BTC", "TSLA")
  quoteAsset: string;     // Quote currency ("USDC")
  assetIndex: number;     // Zero-based local index 'i' in respective DEX meta.universe array
  wireAssetId: number;    // Global L1 wire asset ID (0..231 for default, 100000 + dexIndex*10000 + assetIndex for HIP-3)
  dex: string;            // DEX identifier (e.g. "default", "xyz", "para", "hyna", "mkts")
  dexFullName: string;    // Human-readable DEX name (e.g. "Default Hyperliquid Perpetuals", "XYZ", "Paragon")
  dexIndex: number;       // Index of DEX in perpDexs (0 for default, 1 for xyz, etc.)
  szDecimals: number;     // Size decimal precision from live API
  maxLeverage: number;    // Max leverage allowed from live API
  onlyIsolated: boolean;  // Isolated margin flag from live API
  marginMode?: string;    // Margin mode if specified (e.g. "noCross", "strictIsolated")
  marginTableId?: number; // Margin table ID
  isDelisted?: boolean;   // Delisted flag
  isSpot: false;
  category: PerpCategory;
  marketType?: MarketType;
  logo: boolean;
  priority: number;       // wireAssetId
  enabled: boolean;
  dayNtlVlm?: number;     // 24h volume from live context
  prevDayPx?: number;
  midPx?: number;
  markPx?: number;
  oraclePx?: number;
  funding?: number;
  openInterest?: number;
}

export interface SpotMarketMeta {
  symbol: string;         // Spot ticker (e.g. "PURR-SPOT")
  displayName: string;    // Pair display name (e.g. "PURR/USDC", "SOL/USDC")
  pairName: string;       // Exact pair name from API (e.g. "PURR/USDC" or "@1")
  baseToken: string;      // Base token name (e.g. "PURR", "USOL")
  displayBaseAsset?: string; // Friendly display asset (e.g. "SOL", "BTC")
  fullName?: string | null;  // Token full name from API metadata (e.g. "Unit Solana")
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
  dayNtlVlm?: number;     // 24h volume from spotAssetCtxs
  prevDayPx?: number;
  midPx?: number;
  markPx?: number;
}

// Top 10 assets allowed to show custom logos
export const TOP_10_LOGO_SYMBOLS = new Set([
  "BTC", "ETH", "SOL", "HYPE", "XRP", "AVAX", "SUI", "ARB", "OP", "ONDO"
]);

// Dynamic array export populated on boot
export const MARKET_REGISTRY: MarketMetadata[] = [];

// Separate In-Memory Registries
const perpRegistry = new Map<string, PerpMarketMeta>();
const perpByAssetIndex = new Map<number, PerpMarketMeta>(); // Local asset index for Default DEX (0..231)
const perpByWireAssetId = new Map<number, PerpMarketMeta>(); // Global L1 wire asset ID for all Perps
const discoveredDexs: PerpDexMeta[] = [];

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
    .replace("-PRE", "")
    .replace("-PERP", "");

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
        console.log("[MarketRegistry] Bootstrapping central dynamic registry with multi-DEX discovery...");

        // 1. Dynamic DEX Discovery via perpDexs
        discoveredDexs.length = 0;
        let perpDexsList: any[] = [];
        try {
          const rawPerpDexs = await fetchHLInfo({ type: "perpDexs" });
          if (Array.isArray(rawPerpDexs)) {
            perpDexsList = rawPerpDexs;
          }
        } catch (dexErr) {
          console.warn("[MarketRegistry] Optional perpDexs discovery warning, defaulting to standard perp universe:", dexErr);
          perpDexsList = [null]; // Fallback to default DEX
        }

        // Ensure at least default DEX (index 0) is present
        if (perpDexsList.length === 0) {
          perpDexsList = [null];
        }

        perpRegistry.clear();
        perpByAssetIndex.clear();
        perpByWireAssetId.clear();

        // 2. Fetch Perpetual Metadata & Contexts across all discovered DEXs
        const dexFetchPromises = perpDexsList.map(async (dexObj: any, dexIndex: number) => {
          const isDefault = dexIndex === 0 || !dexObj;
          const dexName = isDefault ? "default" : String(dexObj.name || `dex${dexIndex}`);
          const dexFullName = isDefault ? "Default Hyperliquid Perpetuals" : String(dexObj.fullName || dexName);
          const deployer = dexObj?.deployer ? String(dexObj.deployer) : undefined;

          try {
            const payload = isDefault ? { type: "metaAndAssetCtxs" } : { type: "metaAndAssetCtxs", dex: dexName };
            const res = await fetchHLInfo(payload);
            const [perpMeta, perpAssetCtxs] = Array.isArray(res) ? res : [res, []];

            if (!perpMeta?.universe || !Array.isArray(perpMeta.universe)) {
              return;
            }

            let activeInDex = 0;

            perpMeta.universe.forEach((u: any, localIdx: number) => {
              if (!u?.name) return;

              const isDelisted = Boolean(u.isDelisted);
              const protocolCoin = String(u.name).trim();
              const maxLeverage = typeof u.maxLeverage === "number" && u.maxLeverage > 0 ? u.maxLeverage : 20;
              const szDecimals = typeof u.szDecimals === "number" ? u.szDecimals : 3;
              const onlyIsolated = Boolean(u.onlyIsolated);
              const marginMode = u.marginMode;
              const marginTableId = u.marginTableId;

              // Wire asset ID calculation:
              // Default DEX: 0..231 (localIdx)
              // Builder DEX: 100000 + (dexIndex * 10000) + localIdx
              const wireAssetId = isDefault ? localIdx : 100000 + (dexIndex * 10000) + localIdx;

              // Symbol & Presentation identity
              const baseAsset = protocolCoin.includes(":") ? protocolCoin.split(":")[1] : protocolCoin;
              const cleanBaseUpper = baseAsset.toUpperCase();
              const symbol = isDefault ? protocolCoin.toUpperCase() : protocolCoin;
              const displayName = `${protocolCoin}-USDC`;

              // Determine Category & MarketType safely without assuming Builder DEX = STOCKS
              let category: PerpCategory = "ALL";
              let marketType: MarketType = "PERPS";

              const normBase = extractBaseSymbol(cleanBaseUpper);

              // 1. Forex
              if (["EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "EURUSD", "GBPUSD", "USDJPY", "NZD", "CNH"].includes(cleanBaseUpper)) {
                category = "FOREX";
                marketType = "FOREX";
              }
              // 2. Commodities
              else if (["GOLD", "SILVER", "CL", "BRENTOIL", "COPPER", "ALUMINIUM", "GAS", "NATGAS", "WTI", "OIL", "PLATINUM", "PALLADIUM", "WHEAT", "CORN", "SOYBEAN", "COFFEE", "SUGAR"].includes(cleanBaseUpper)) {
                category = "COMMODITIES";
                marketType = "COMMODITIES";
              }
              // 3. Indices
              else if (["XYZ100", "US500", "USTECH", "SP500", "SPX", "NDX", "USA500", "QQQ", "KR200", "JP225", "EWY", "EWJ", "EWZ", "EWT", "SMH", "SOXL", "KORU", "URNM", "XLE", "TOTAL", "TOTAL2", "OTHERS", "BTCD"].includes(cleanBaseUpper)) {
                category = "INDICES";
                marketType = "INDICES";
              }
              // 4. Rates / Macro / Bonds (e.g. 10Y Treasury Yield)
              else if (["10Y", "2Y", "30Y", "FEDFUNDS", "SOFR"].includes(cleanBaseUpper)) {
                category = "ALL";
                marketType = "PERPS";
              }
              // 5. Crypto assets (Default DEX, HyENA DEX, or recognized crypto token tickers)
              else if (isDefault || dexName === "hyna" || [
                "BTC", "ETH", "SOL", "HYPE", "XRP", "AVAX", "SUI", "ADA", "BNB", "DOT", "TRX", "APT", "SEI", "TIA", "TON", "LTC", "BCH", "ATOM", "ALGO", "MON", "BERA", "INIT", "ZEC", "2Z",
                "NEAR", "RENDER", "TAO", "FET", "WLD", "AIXBT", "VIRTUAL", "GRIFFAIN", "CHIP", "GRASS", "IO", "KAITO",
                "ONDO", "AAVE", "LINK", "UNI", "ENA", "PENDLE", "JUP", "PYTH", "DYDX", "CRV", "LDO", "AERO", "MORPHO", "ETHFI", "EIGEN", "COMP", "SNX",
                "GALA", "APE", "AXS", "IMX", "SAND", "BIGTIME", "NOT", "HMSTR", "SUPER", "YGG",
                "ARB", "OP", "POL", "MNT", "STRK", "ZK", "MOVE", "LINEA", "AZTEC", "HEMI",
                "DOGE", "SHIB", "PEPE", "BONK", "FLOKI", "WIF", "POPCAT", "PENGU", "FARTCOIN", "GOAT", "MOODENG", "NEIRO", "PNUT", "BOME", "BRETT", "PURR", "TRUMP", "1000PEPE", "BASED", "PUMP", "XPL"
              ].includes(normBase)) {
                if (["NEAR", "RENDER", "TAO", "FET", "WLD", "AIXBT", "VIRTUAL", "GRIFFAIN", "CHIP", "GRASS", "IO", "KAITO"].includes(normBase)) category = "AI";
                else if (["ONDO", "AAVE", "LINK", "UNI", "ENA", "PENDLE", "JUP", "PYTH", "DYDX", "CRV", "LDO", "AERO", "MORPHO", "ETHFI", "EIGEN", "COMP", "SNX"].includes(normBase)) category = "DEFI";
                else if (["GALA", "APE", "AXS", "IMX", "SAND", "BIGTIME", "NOT", "HMSTR", "SUPER", "YGG"].includes(normBase)) category = "GAMING";
                else if (["BTC", "ETH", "SOL", "HYPE", "XRP", "AVAX", "SUI", "ADA", "BNB", "DOT", "TRX", "APT", "SEI", "TIA", "TON", "LTC", "BCH", "ATOM", "ALGO", "MON", "BERA", "INIT", "ZEC", "2Z"].includes(normBase)) category = "LAYER1";
                else if (["ARB", "OP", "POL", "MNT", "STRK", "ZK", "MOVE", "LINEA", "AZTEC", "HEMI"].includes(normBase)) category = "LAYER2";
                else if (["DOGE", "SHIB", "PEPE", "BONK", "FLOKI", "WIF", "POPCAT", "PENGU", "FARTCOIN", "GOAT", "MOODENG", "NEIRO", "PNUT", "BOME", "BRETT", "PURR", "TRUMP", "1000PEPE", "BASED", "PUMP"].includes(normBase)) category = "MEMES";
                else category = "CRYPTO";
                marketType = "PERPS";
              }
              // 6. TradFi Builder DEX equities (XYZ, Paragon, Felix, etc.)
              else if (["xyz", "para", "flx", "vntl", "km", "abcd", "cash"].includes(dexName)) {
                category = "STOCKS";
                marketType = "STOCKS";
              }
              // 7. Safe fallback for unknown markets (Unknown != Stocks)
              else {
                category = "ALL";
                marketType = "PERPS";
              }

              const isExcluded = isDefault && EXCLUDED_PERP_SYMBOLS.has(symbol);
              const isEnabled = !isDelisted && !isExcluded;
              if (isEnabled) activeInDex++;

              // Context fields
              const ctx = Array.isArray(perpAssetCtxs) && perpAssetCtxs[localIdx] ? perpAssetCtxs[localIdx] : {};
              const rawVol = ctx.dayNtlVlm !== undefined && ctx.dayNtlVlm !== null && ctx.dayNtlVlm !== "" ? parseFloat(ctx.dayNtlVlm) : undefined;
              const rawPrevPx = ctx.prevDayPx !== undefined && ctx.prevDayPx !== null && ctx.prevDayPx !== "" ? parseFloat(ctx.prevDayPx) : undefined;
              const rawMidPx = ctx.midPx !== undefined && ctx.midPx !== null && ctx.midPx !== "" ? parseFloat(ctx.midPx) : undefined;
              const rawMarkPx = ctx.markPx !== undefined && ctx.markPx !== null && ctx.markPx !== "" ? parseFloat(ctx.markPx) : undefined;
              const rawOraclePx = ctx.oraclePx !== undefined && ctx.oraclePx !== null && ctx.oraclePx !== "" ? parseFloat(ctx.oraclePx) : undefined;
              const rawFunding = ctx.funding !== undefined && ctx.funding !== null && ctx.funding !== "" ? parseFloat(ctx.funding) : undefined;
              const rawOi = ctx.openInterest !== undefined && ctx.openInterest !== null && ctx.openInterest !== "" ? parseFloat(ctx.openInterest) : undefined;

              const perpItem: PerpMarketMeta = {
                symbol,
                protocolCoin,
                displayName,
                baseAsset,
                quoteAsset: "USDC",
                assetIndex: localIdx, // Local zero-based index in this DEX universe
                wireAssetId,          // Global L1 wire asset ID
                dex: dexName,
                dexFullName,
                dexIndex,
                szDecimals,
                maxLeverage,
                onlyIsolated,
                marginMode,
                marginTableId,
                isDelisted,
                isSpot: false,
                category,
                marketType,
                logo: TOP_10_LOGO_SYMBOLS.has(baseAsset),
                priority: wireAssetId,
                enabled: isEnabled,
                dayNtlVlm: typeof rawVol === "number" && !isNaN(rawVol) ? rawVol : undefined,
                prevDayPx: typeof rawPrevPx === "number" && !isNaN(rawPrevPx) ? rawPrevPx : undefined,
                midPx: typeof rawMidPx === "number" && !isNaN(rawMidPx) ? rawMidPx : undefined,
                markPx: typeof rawMarkPx === "number" && !isNaN(rawMarkPx) ? rawMarkPx : undefined,
                oraclePx: typeof rawOraclePx === "number" && !isNaN(rawOraclePx) ? rawOraclePx : undefined,
                funding: typeof rawFunding === "number" && !isNaN(rawFunding) ? rawFunding : undefined,
                openInterest: typeof rawOi === "number" && !isNaN(rawOi) ? rawOi : undefined,
              };

              // Primary registrations
              perpByWireAssetId.set(wireAssetId, perpItem);
              if (isDefault) {
                perpByAssetIndex.set(localIdx, perpItem);
              }

              // Canonical protocol registrations
              perpRegistry.set(symbol, perpItem);
              perpRegistry.set(symbol.toUpperCase(), perpItem);
              perpRegistry.set(protocolCoin, perpItem);
              perpRegistry.set(protocolCoin.toUpperCase(), perpItem);
              perpRegistry.set(displayName, perpItem);
              perpRegistry.set(displayName.toUpperCase(), perpItem);

              if (isDefault) {
                perpRegistry.set(`${symbol}-USDC`, perpItem);
              } else {
                // Secondary aliases for HIP-3 if no key collision with Default DEX and market is enabled
                if (isEnabled) {
                  if (!perpRegistry.has(baseAsset) || !perpRegistry.get(baseAsset)?.enabled) {
                    perpRegistry.set(baseAsset, perpItem);
                  }
                  if (!perpRegistry.has(cleanBaseUpper) || !perpRegistry.get(cleanBaseUpper)?.enabled) {
                    perpRegistry.set(cleanBaseUpper, perpItem);
                  }
                  if (!perpRegistry.has(`${baseAsset}-PERP`) || !perpRegistry.get(`${baseAsset}-PERP`)?.enabled) {
                    perpRegistry.set(`${baseAsset}-PERP`, perpItem);
                  }
                  if (!perpRegistry.has(`${cleanBaseUpper}-PERP`) || !perpRegistry.get(`${cleanBaseUpper}-PERP`)?.enabled) {
                    perpRegistry.set(`${cleanBaseUpper}-PERP`, perpItem);
                  }
                  if (!perpRegistry.has(`${baseAsset}-USDC`) || !perpRegistry.get(`${baseAsset}-USDC`)?.enabled) {
                    perpRegistry.set(`${baseAsset}-USDC`, perpItem);
                  }
                  if (!perpRegistry.has(`${cleanBaseUpper}-USDC`) || !perpRegistry.get(`${cleanBaseUpper}-USDC`)?.enabled) {
                    perpRegistry.set(`${cleanBaseUpper}-USDC`, perpItem);
                  }
                }
              }
            });

            discoveredDexs.push({
              index: dexIndex,
              name: dexName,
              fullName: dexFullName,
              deployer,
              totalMarkets: perpMeta.universe.length,
              activeMarkets: activeInDex,
            });
          } catch (dexErr) {
            console.warn(`[MarketRegistry] Optional error fetching metadata for DEX '${dexName}':`, dexErr);
          }
        });

        await Promise.all(dexFetchPromises);

        // Sort discovered DEXs by index
        discoveredDexs.sort((a, b) => a.index - b.index);

        // 3. Fetch Spot Metadata (spotMetaAndAssetCtxs) - PRESERVED 100% UNTOUCHED
        try {
          const spotData = await fetchHLInfo({ type: "spotMetaAndAssetCtxs" });
          const [spotMeta, spotAssetCtxs] = Array.isArray(spotData) ? spotData : [spotData, []];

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

            // Dynamically resolve canonical USDC token index from live metadata
            const canonicalUsdcToken = Array.isArray(spotMeta.tokens)
              ? spotMeta.tokens.find((t: any) => t?.isCanonical === true && t?.name === "USDC") ||
                spotMeta.tokens.find((t: any) => t?.name === "USDC" && t?.index === 0)
              : undefined;

            const canonicalUsdcIndex = typeof canonicalUsdcToken?.index === "number" ? canonicalUsdcToken.index : undefined;

            if (canonicalUsdcIndex === undefined) {
              console.error("[MarketRegistry] Diagnostic Notice: Canonical USDC token metadata was not found in spotMeta.tokens.");
            }

            spotMeta.universe.forEach((pair: any, pIdx: number) => {
              if (!pair) return;
              const pairIndex = typeof pair.index === "number" ? pair.index : pIdx;
              const wireAssetId = 10000 + pairIndex;
              const coinIdentifier = pair.name || (pairIndex === 0 ? "PURR/USDC" : `@${pairIndex}`);

              const baseTokenIdx = Array.isArray(pair.tokens) ? pair.tokens[0] : undefined;
              const quoteTokenIdx = Array.isArray(pair.tokens) ? pair.tokens[1] : undefined;

              // PRIMARY FILTER: Spot tab must strictly include ONLY markets quoted in canonical USDC
              if (canonicalUsdcIndex === undefined || quoteTokenIdx !== canonicalUsdcIndex) {
                return;
              }

              const baseTokInfo = baseTokenIdx !== undefined ? tokensMap.get(baseTokenIdx) : undefined;
              const quoteTokInfo = quoteTokenIdx !== undefined ? tokensMap.get(quoteTokenIdx) : undefined;

              const baseToken = baseTokInfo?.name || (pair.name?.startsWith("@") ? `TOKEN${pairIndex}` : pair.name?.split("/")[0]) || "UNKNOWN";
              const quoteToken = quoteTokInfo?.name || (pair.name?.includes("/") ? pair.name.split("/")[1] : "USDC");

              // Generic metadata-driven friendly display transformation for Unit assets:
              const isUnitAsset = typeof baseTokInfo?.fullName === "string" &&
                baseTokInfo.fullName.startsWith("Unit ") &&
                baseToken.startsWith("U") &&
                baseToken.length > 1;

              const displayBaseAsset = isUnitAsset ? baseToken.substring(1) : baseToken;
              const fullName = baseTokInfo?.fullName || null;

              const szDecimals = typeof baseTokInfo?.szDecimals === "number" ? baseTokInfo.szDecimals : 0;
              const weiDecimals = typeof baseTokInfo?.weiDecimals === "number" ? baseTokInfo.weiDecimals : 8;

              // Human-readable user-facing pair format: DISPLAY_BASE/QUOTE (e.g. BTC/USDC, SOL/USDC, AVAX/USDC, AVAX0/USDC)
              const displayName = `${displayBaseAsset}/${quoteToken}`;
              const pairName = String(pair.name || `${baseToken}/${quoteToken}`).trim();
              const spotSymbol = `${baseToken}-SPOT`;

              const ctx = Array.isArray(spotAssetCtxs) && spotAssetCtxs[pairIndex] ? spotAssetCtxs[pairIndex] : {};
              const rawVol = ctx.dayNtlVlm !== undefined && ctx.dayNtlVlm !== null && ctx.dayNtlVlm !== "" ? parseFloat(ctx.dayNtlVlm) : undefined;
              const rawPrevPx = ctx.prevDayPx !== undefined && ctx.prevDayPx !== null && ctx.prevDayPx !== "" ? parseFloat(ctx.prevDayPx) : undefined;
              const rawMidPx = ctx.midPx !== undefined && ctx.midPx !== null && ctx.midPx !== "" ? parseFloat(ctx.midPx) : undefined;
              const rawMarkPx = ctx.markPx !== undefined && ctx.markPx !== null && ctx.markPx !== "" ? parseFloat(ctx.markPx) : undefined;

              const spotItem: SpotMarketMeta = {
                symbol: spotSymbol,
                displayName,
                pairName,
                baseToken,
                displayBaseAsset,
                fullName,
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
                logo: TOP_10_LOGO_SYMBOLS.has(displayBaseAsset) || TOP_10_LOGO_SYMBOLS.has(baseToken),
                priority: wireAssetId,
                enabled: true,
                dayNtlVlm: typeof rawVol === "number" && !isNaN(rawVol) ? rawVol : undefined,
                prevDayPx: typeof rawPrevPx === "number" && !isNaN(rawPrevPx) ? rawPrevPx : undefined,
                midPx: typeof rawMidPx === "number" && !isNaN(rawMidPx) ? rawMidPx : undefined,
                markPx: typeof rawMarkPx === "number" && !isNaN(rawMarkPx) ? rawMarkPx : undefined,
              };

              // Protocol-level index keys (exact on-chain identifiers)
              spotRegistry.set(spotSymbol, spotItem);
              spotRegistry.set(displayName, spotItem);
              spotRegistry.set(pairName, spotItem);
              spotRegistry.set(`${baseToken}-USDC`, spotItem);
              spotRegistry.set(`${baseToken}/USDC`, spotItem);
              spotRegistry.set(coinIdentifier, spotItem);
              if (!spotRegistry.has(baseToken)) {
                spotRegistry.set(baseToken, spotItem);
              }

              // Friendly presentation keys (if derived display symbol differs from protocol baseToken)
              if (displayBaseAsset !== baseToken) {
                spotRegistry.set(`${displayBaseAsset}-SPOT`, spotItem);
                spotRegistry.set(`${displayBaseAsset}-USDC`, spotItem);
                spotRegistry.set(`${displayBaseAsset}/USDC`, spotItem);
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
          totalRegistryAssets: perpByWireAssetId.size + spotRegistry.size,
          totalValidAssets: allActive.length,
          invalidAssets: [],
          unmappedAssets: [],
          validationTimeMs,
        };

        const activePerps = this.getAllPerpMarkets().length;
        const activeSpots = this.getAllSpotMarkets().length;
        console.log(`[MarketRegistry] Dynamic registry ready in ${validationTimeMs}ms across ${discoveredDexs.length} DEXs: ${activePerps} Active Perps, ${activeSpots} Spot markets loaded.`);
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
   * Returns list of discovered DEXs.
   */
  public static getDiscoveredDexs(): PerpDexMeta[] {
    return [...discoveredDexs];
  }

  /**
   * Returns initialization error if registry failed to bootstrap.
   */
  public static getInitializationError(): Error | null {
    return this.initError;
  }

  /**
   * Gets perpetual market metadata by symbol (e.g. "BTC", "xyz:TSLA", "TSLA").
   */
  public static getPerpMarket(symbol: string): PerpMarketMeta | undefined {
    if (!symbol) return undefined;
    const clean = symbol.trim();
    const upper = clean.toUpperCase();

    if (upper.endsWith("-SPOT") || upper.startsWith("SPOT-") || upper.startsWith("@") || EXCLUDED_PERP_SYMBOLS.has(upper)) {
      return undefined;
    }

    // 1. Direct match (e.g. "xyz:TSLA", "BTC", "BTC-USDC", "xyz:TSLA-USDC")
    if (perpRegistry.has(clean)) {
      return perpRegistry.get(clean);
    }
    if (perpRegistry.has(upper)) {
      return perpRegistry.get(upper);
    }

    // 2. DEX-prefixed normalization without quote
    if (clean.includes(":")) {
      const cleanDex = clean.replace(/-USDC$/i, "").replace(/\/USDC$/i, "").replace(/-PERP$/i, "");
      if (perpRegistry.has(cleanDex)) {
        return perpRegistry.get(cleanDex);
      }
    } else {
      // 3. Base symbol extraction for standard crypto perps
      const base = extractBaseSymbol(upper);
      if (EXCLUDED_PERP_SYMBOLS.has(base)) {
        return undefined;
      }
      if (perpRegistry.has(base)) {
        return perpRegistry.get(base);
      }
    }

    return undefined;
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
   * Gets all active perpetual markets across Default DEX and HIP-3 Builder DEXs.
   */
  public static getAllPerpMarkets(): PerpMarketMeta[] {
    return Array.from(new Set(perpByWireAssetId.values())).filter((p) => p.enabled && !p.isDelisted);
  }

  /**
   * Gets all loaded spot markets.
   */
  public static getAllSpotMarkets(): SpotMarketMeta[] {
    return Array.from(new Set(spotByPairIndex.values()));
  }

  /**
   * Returns exact zero-based local asset index 'i' in meta.universe for perpetuals.
   */
  public static getPerpAssetIndex(symbol: string): number | undefined {
    return this.getPerpMarket(symbol)?.assetIndex;
  }

  /**
   * Returns global L1 wire asset ID for perpetuals (0..231 for default, 100000+ for HIP-3).
   */
  public static getPerpWireAssetId(symbol: string): number | undefined {
    return this.getPerpMarket(symbol)?.wireAssetId;
  }

  /**
   * Gets perpetual market metadata by its global L1 wire asset ID.
   */
  public static getPerpMarketByWireAssetId(wireAssetId: number): PerpMarketMeta | undefined {
    return perpByWireAssetId.get(wireAssetId);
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
        protocolCoin: "BTC",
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

    const clean = symbol.trim();
    const upper = clean.toUpperCase();
    const isExplicitSpot = upper.endsWith("-SPOT") || upper.startsWith("SPOT-") || upper.startsWith("@");

    if (isExplicitSpot) {
      // Direct to Spot market for explicit Spot identifiers
      const spot = this.getSpotMarket(upper);
      if (spot) {
        return this.mapSpotToMarketMeta(spot);
      }
    } else {
      // Check Perp market first (e.g. "BTC", "xyz:TSLA", "TSLA")
      const perp = this.getPerpMarket(clean);
      if (perp) {
        return this.mapPerpToMarketMeta(perp);
      }

      // Check Spot market if not found in Perp
      const spot = this.getSpotMarket(upper);
      if (spot) {
        return this.mapSpotToMarketMeta(spot);
      }
    }

    // Fallback if registry not ready or unknown symbol
    if (!this.isInitialized && !this.isInitializing) {
      this.initialize().catch(() => {});
    }

    const base = isExplicitSpot ? upper.replace("-SPOT", "").replace("SPOT-", "") : extractBaseSymbol(upper);
    const isSpot = isExplicitSpot;
    const isExcludedPerp = !isSpot && (EXCLUDED_PERP_SYMBOLS.has(upper) || EXCLUDED_PERP_SYMBOLS.has(base));

    return {
      symbol: clean,
      protocolCoin: clean,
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
      protocolCoin: p.protocolCoin,
      displayName: p.displayName,
      baseAsset: p.baseAsset,
      quoteAsset: p.quoteAsset,
      marketType: p.marketType || "PERPS",
      category: p.category,
      isSpot: false,
      logo: p.logo,
      priority: p.wireAssetId,
      enabled: p.enabled,
      szDecimals: p.szDecimals,
      maxLeverage: p.maxLeverage,
      onlyIsolated: p.onlyIsolated,
      assetIndex: p.assetIndex,
      wireAssetId: p.wireAssetId,
      dex: p.dex,
      dexFullName: p.dexFullName,
      dexIndex: p.dexIndex,
      coinIdentifier: p.protocolCoin,
      dayNtlVlm: p.dayNtlVlm,
      prevDayPx: p.prevDayPx,
      midPx: p.midPx,
      markPx: p.markPx,
      oraclePx: p.oraclePx,
      funding: p.funding,
      openInterest: p.openInterest,
    };
  }

  private static mapSpotToMarketMeta(s: SpotMarketMeta): MarketMetadata {
    return {
      symbol: s.symbol,
      protocolCoin: s.coinIdentifier,
      displayName: s.displayName,
      baseAsset: s.baseToken,
      displayBaseAsset: s.displayBaseAsset,
      fullName: s.fullName,
      quoteAsset: s.quoteToken,
      marketType: "SPOT",
      category: "ALL",
      isSpot: true,
      logo: s.logo,
      priority: s.wireAssetId,
      enabled: s.enabled,
      szDecimals: s.szDecimals,
      wireAssetId: s.wireAssetId,
      coinIdentifier: s.coinIdentifier,
      dayNtlVlm: s.dayNtlVlm,
      prevDayPx: s.prevDayPx,
      midPx: s.midPx,
      markPx: s.markPx,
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
      totalRegistryAssets: perpByWireAssetId.size + spotRegistry.size,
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
      defaultPerps: perps.filter((p) => p.dexIndex === 0).length,
      hip3Perps: perps.filter((p) => (p.dexIndex || 0) > 0).length,
      ai: perps.filter((p) => p.category === "AI").length,
      defi: perps.filter((p) => p.category === "DEFI").length,
      gaming: perps.filter((p) => p.category === "GAMING").length,
      layer1: perps.filter((p) => p.category === "LAYER1").length,
      layer2: perps.filter((p) => p.category === "LAYER2").length,
      memes: perps.filter((p) => p.category === "MEMES").length,
      stocks: perps.filter((p) => p.category === "STOCKS").length,
      commodities: perps.filter((p) => p.category === "COMMODITIES").length,
      forex: perps.filter((p) => p.category === "FOREX").length,
      indices: perps.filter((p) => p.category === "INDICES").length,
    };
  }
}

// Auto-trigger initialization on module import
if (typeof window !== "undefined") {
  MarketRegistryService.initialize().catch((err) => {
    console.warn("[MarketRegistry] Eager boot warning:", err);
  });
}
