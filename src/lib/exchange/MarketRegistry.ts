/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type MarketType = 'PERPS' | 'SPOT' | 'STOCKS' | 'FOREX' | 'COMMODITIES' | 'INDICES' | 'PRE_IPO';
export type PerpCategory = 'ALL' | 'AI' | 'DEFI' | 'GAMING' | 'LAYER1' | 'LAYER2' | 'MEMES';

export interface MarketMetadata {
  symbol: string;         // Internal/Exchange Symbol (e.g., "BTC", "BTC-SPOT", "AAPL")
  displayName: string;    // User-facing Full Display Name (e.g., "BTC-USDC", "ETH-USDC", "AAPL-USDC")
  baseAsset: string;      // Base currency (e.g., "BTC")
  quoteAsset: string;     // Quote currency (e.g., "USDC", "USD")
  marketType: MarketType; // PERPS | SPOT | STOCKS | FOREX | COMMODITIES | INDICES | PRE_IPO
  category: PerpCategory; // ALL | AI | DEFI | GAMING | LAYER1 | LAYER2 | MEMES
  logo: boolean;          // true ONLY for Top 10 logos (BTC, ETH, SOL, HYPE, XRP, AVAX, SUI, ARB, OP, ONDO)
  priority: number;       // Ordering priority
  enabled: boolean;       // Active status flag
}

// Top 10 assets that are allowed to show official custom logos
export const TOP_10_LOGO_SYMBOLS = new Set([
  "BTC", "ETH", "SOL", "HYPE", "XRP", "AVAX", "SUI", "ARB", "OP", "ONDO"
]);

export const MARKET_REGISTRY: MarketMetadata[] = [
  // --- TOP 10 PERPS (Logo = true) ---
  { symbol: "BTC", displayName: "BTC-USDC", baseAsset: "BTC", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: true, priority: 1, enabled: true },
  { symbol: "ETH", displayName: "ETH-USDC", baseAsset: "ETH", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: true, priority: 2, enabled: true },
  { symbol: "SOL", displayName: "SOL-USDC", baseAsset: "SOL", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: true, priority: 3, enabled: true },
  { symbol: "HYPE", displayName: "HYPE-USDC", baseAsset: "HYPE", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: true, priority: 4, enabled: true },
  { symbol: "XRP", displayName: "XRP-USDC", baseAsset: "XRP", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: true, priority: 5, enabled: true },
  { symbol: "AVAX", displayName: "AVAX-USDC", baseAsset: "AVAX", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: true, priority: 6, enabled: true },
  { symbol: "SUI", displayName: "SUI-USDC", baseAsset: "SUI", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: true, priority: 7, enabled: true },
  { symbol: "ARB", displayName: "ARB-USDC", baseAsset: "ARB", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER2", logo: true, priority: 8, enabled: true },
  { symbol: "OP", displayName: "OP-USDC", baseAsset: "OP", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER2", logo: true, priority: 9, enabled: true },
  { symbol: "ONDO", displayName: "ONDO-USDC", baseAsset: "ONDO", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: true, priority: 10, enabled: true },

  // --- PERPS: AI ---
  { symbol: "NEAR", displayName: "NEAR-USDC", baseAsset: "NEAR", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 11, enabled: true },
  { symbol: "RENDER", displayName: "RENDER-USDC", baseAsset: "RENDER", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 12, enabled: true },
  { symbol: "TAO", displayName: "TAO-USDC", baseAsset: "TAO", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 13, enabled: true },
  { symbol: "FET", displayName: "FET-USDC", baseAsset: "FET", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 14, enabled: true },
  { symbol: "WLD", displayName: "WLD-USDC", baseAsset: "WLD", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 15, enabled: true },
  { symbol: "AIXBT", displayName: "AIXBT-USDC", baseAsset: "AIXBT", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 16, enabled: true },
  { symbol: "VIRTUAL", displayName: "VIRTUAL-USDC", baseAsset: "VIRTUAL", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 17, enabled: true },
  { symbol: "GRIFFAIN", displayName: "GRIFFAIN-USDC", baseAsset: "GRIFFAIN", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 18, enabled: true },
  { symbol: "CHIP", displayName: "CHIP-USDC", baseAsset: "CHIP", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 19, enabled: true },
  { symbol: "GRASS", displayName: "GRASS-USDC", baseAsset: "GRASS", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 20, enabled: true },
  { symbol: "IO", displayName: "IO-USDC", baseAsset: "IO", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 21, enabled: true },
  { symbol: "KAITO", displayName: "KAITO-USDC", baseAsset: "KAITO", quoteAsset: "USDC", marketType: "PERPS", category: "AI", logo: false, priority: 22, enabled: true },

  // --- PERPS: DEFI ---
  { symbol: "AAVE", displayName: "AAVE-USDC", baseAsset: "AAVE", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 23, enabled: true },
  { symbol: "LINK", displayName: "LINK-USDC", baseAsset: "LINK", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 24, enabled: true },
  { symbol: "UNI", displayName: "UNI-USDC", baseAsset: "UNI", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 25, enabled: true },
  { symbol: "ENA", displayName: "ENA-USDC", baseAsset: "ENA", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 26, enabled: true },
  { symbol: "PENDLE", displayName: "PENDLE-USDC", baseAsset: "PENDLE", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 27, enabled: true },
  { symbol: "JUP", displayName: "JUP-USDC", baseAsset: "JUP", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 28, enabled: true },
  { symbol: "PYTH", displayName: "PYTH-USDC", baseAsset: "PYTH", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 29, enabled: true },
  { symbol: "DYDX", displayName: "DYDX-USDC", baseAsset: "DYDX", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 30, enabled: true },
  { symbol: "CRV", displayName: "CRV-USDC", baseAsset: "CRV", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 31, enabled: true },
  { symbol: "LDO", displayName: "LDO-USDC", baseAsset: "LDO", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 32, enabled: true },
  { symbol: "AERO", displayName: "AERO-USDC", baseAsset: "AERO", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 33, enabled: true },
  { symbol: "MORPHO", displayName: "MORPHO-USDC", baseAsset: "MORPHO", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 34, enabled: true },
  { symbol: "ETHFI", displayName: "ETHFI-USDC", baseAsset: "ETHFI", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 35, enabled: true },
  { symbol: "EIGEN", displayName: "EIGEN-USDC", baseAsset: "EIGEN", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 36, enabled: true },
  { symbol: "COMP", displayName: "COMP-USDC", baseAsset: "COMP", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 37, enabled: true },
  { symbol: "SNX", displayName: "SNX-USDC", baseAsset: "SNX", quoteAsset: "USDC", marketType: "PERPS", category: "DEFI", logo: false, priority: 38, enabled: true },

  // --- PERPS: GAMING ---
  { symbol: "GALA", displayName: "GALA-USDC", baseAsset: "GALA", quoteAsset: "USDC", marketType: "PERPS", category: "GAMING", logo: false, priority: 39, enabled: true },
  { symbol: "APE", displayName: "APE-USDC", baseAsset: "APE", quoteAsset: "USDC", marketType: "PERPS", category: "GAMING", logo: false, priority: 40, enabled: true },
  { symbol: "AXS", displayName: "AXS-USDC", baseAsset: "AXS", quoteAsset: "USDC", marketType: "PERPS", category: "GAMING", logo: false, priority: 41, enabled: true },
  { symbol: "IMX", displayName: "IMX-USDC", baseAsset: "IMX", quoteAsset: "USDC", marketType: "PERPS", category: "GAMING", logo: false, priority: 42, enabled: true },
  { symbol: "SAND", displayName: "SAND-USDC", baseAsset: "SAND", quoteAsset: "USDC", marketType: "PERPS", category: "GAMING", logo: false, priority: 43, enabled: true },
  { symbol: "BIGTIME", displayName: "BIGTIME-USDC", baseAsset: "BIGTIME", quoteAsset: "USDC", marketType: "PERPS", category: "GAMING", logo: false, priority: 44, enabled: true },
  { symbol: "NOT", displayName: "NOT-USDC", baseAsset: "NOT", quoteAsset: "USDC", marketType: "PERPS", category: "GAMING", logo: false, priority: 45, enabled: true },
  { symbol: "HMSTR", displayName: "HMSTR-USDC", baseAsset: "HMSTR", quoteAsset: "USDC", marketType: "PERPS", category: "GAMING", logo: false, priority: 46, enabled: true },
  { symbol: "SUPER", displayName: "SUPER-USDC", baseAsset: "SUPER", quoteAsset: "USDC", marketType: "PERPS", category: "GAMING", logo: false, priority: 47, enabled: true },
  { symbol: "YGG", displayName: "YGG-USDC", baseAsset: "YGG", quoteAsset: "USDC", marketType: "PERPS", category: "GAMING", logo: false, priority: 48, enabled: true },

  // --- PERPS: LAYER1 ---
  { symbol: "ADA", displayName: "ADA-USDC", baseAsset: "ADA", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 49, enabled: true },
  { symbol: "BNB", displayName: "BNB-USDC", baseAsset: "BNB", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 50, enabled: true },
  { symbol: "DOT", displayName: "DOT-USDC", baseAsset: "DOT", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 51, enabled: true },
  { symbol: "TRX", displayName: "TRX-USDC", baseAsset: "TRX", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 52, enabled: true },
  { symbol: "APT", displayName: "APT-USDC", baseAsset: "APT", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 53, enabled: true },
  { symbol: "SEI", displayName: "SEI-USDC", baseAsset: "SEI", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 54, enabled: true },
  { symbol: "TIA", displayName: "TIA-USDC", baseAsset: "TIA", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 55, enabled: true },
  { symbol: "TON", displayName: "TON-USDC", baseAsset: "TON", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 56, enabled: true },
  { symbol: "LTC", displayName: "LTC-USDC", baseAsset: "LTC", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 57, enabled: true },
  { symbol: "BCH", displayName: "BCH-USDC", baseAsset: "BCH", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 58, enabled: true },
  { symbol: "ATOM", displayName: "ATOM-USDC", baseAsset: "ATOM", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 59, enabled: true },
  { symbol: "ALGO", displayName: "ALGO-USDC", baseAsset: "ALGO", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 60, enabled: true },
  { symbol: "MON", displayName: "MON-USDC", baseAsset: "MON", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 61, enabled: true },
  { symbol: "BERA", displayName: "BERA-USDC", baseAsset: "BERA", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 62, enabled: true },
  { symbol: "INIT", displayName: "INIT-USDC", baseAsset: "INIT", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 63, enabled: true },
  { symbol: "ZEC", displayName: "ZEC-USDC", baseAsset: "ZEC", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 64, enabled: true },
  { symbol: "2Z", displayName: "2Z-USDC", baseAsset: "2Z", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER1", logo: false, priority: 65, enabled: true },

  // --- PERPS: LAYER2 ---
  { symbol: "POL", displayName: "POL-USDC", baseAsset: "POL", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER2", logo: false, priority: 66, enabled: true },
  { symbol: "MNT", displayName: "MNT-USDC", baseAsset: "MNT", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER2", logo: false, priority: 67, enabled: true },
  { symbol: "STRK", displayName: "STRK-USDC", baseAsset: "STRK", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER2", logo: false, priority: 68, enabled: true },
  { symbol: "ZK", displayName: "ZK-USDC", baseAsset: "ZK", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER2", logo: false, priority: 69, enabled: true },
  { symbol: "MOVE", displayName: "MOVE-USDC", baseAsset: "MOVE", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER2", logo: false, priority: 70, enabled: true },
  { symbol: "LINEA", displayName: "LINEA-USDC", baseAsset: "LINEA", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER2", logo: false, priority: 71, enabled: true },
  { symbol: "AZTEC", displayName: "AZTEC-USDC", baseAsset: "AZTEC", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER2", logo: false, priority: 72, enabled: true },
  { symbol: "HEMI", displayName: "HEMI-USDC", baseAsset: "HEMI", quoteAsset: "USDC", marketType: "PERPS", category: "LAYER2", logo: false, priority: 73, enabled: true },

  // --- PERPS: MEMES ---
  { symbol: "DOGE", displayName: "DOGE-USDC", baseAsset: "DOGE", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 74, enabled: true },
  { symbol: "SHIB", displayName: "SHIB-USDC", baseAsset: "SHIB", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 75, enabled: true },
  { symbol: "PEPE", displayName: "PEPE-USDC", baseAsset: "PEPE", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 76, enabled: true },
  { symbol: "BONK", displayName: "BONK-USDC", baseAsset: "BONK", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 77, enabled: true },
  { symbol: "FLOKI", displayName: "FLOKI-USDC", baseAsset: "FLOKI", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 78, enabled: true },
  { symbol: "WIF", displayName: "WIF-USDC", baseAsset: "WIF", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 79, enabled: true },
  { symbol: "POPCAT", displayName: "POPCAT-USDC", baseAsset: "POPCAT", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 80, enabled: true },
  { symbol: "PENGU", displayName: "PENGU-USDC", baseAsset: "PENGU", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 81, enabled: true },
  { symbol: "FARTCOIN", displayName: "FARTCOIN-USDC", baseAsset: "FARTCOIN", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 82, enabled: true },
  { symbol: "GOAT", displayName: "GOAT-USDC", baseAsset: "GOAT", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 83, enabled: true },
  { symbol: "MOODENG", displayName: "MOODENG-USDC", baseAsset: "MOODENG", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 84, enabled: true },
  { symbol: "NEIRO", displayName: "NEIRO-USDC", baseAsset: "NEIRO", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 85, enabled: true },
  { symbol: "PNUT", displayName: "PNUT-USDC", baseAsset: "PNUT", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 86, enabled: true },
  { symbol: "BOME", displayName: "BOME-USDC", baseAsset: "BOME", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 87, enabled: true },
  { symbol: "BRETT", displayName: "BRETT-USDC", baseAsset: "BRETT", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 88, enabled: true },
  { symbol: "PURR", displayName: "PURR-USDC", baseAsset: "PURR", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 89, enabled: true },
  { symbol: "TRUMP", displayName: "TRUMP-USDC", baseAsset: "TRUMP", quoteAsset: "USDC", marketType: "PERPS", category: "MEMES", logo: false, priority: 90, enabled: true },

  // --- SPOT ---
  { symbol: "PURR-SPOT", displayName: "PURR-USDC", baseAsset: "PURR", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 91, enabled: true },
  { symbol: "USDC-SPOT", displayName: "USDC-USD", baseAsset: "USDC", quoteAsset: "USD", marketType: "SPOT", category: "ALL", logo: false, priority: 92, enabled: true },
  { symbol: "HYPE-SPOT", displayName: "HYPE-USDC", baseAsset: "HYPE", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 93, enabled: true },
  { symbol: "SOL-SPOT", displayName: "SOL-USDC", baseAsset: "SOL", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 94, enabled: true },
  { symbol: "ETH-SPOT", displayName: "ETH-USDC", baseAsset: "ETH", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 95, enabled: true },
  { symbol: "BTC-SPOT", displayName: "BTC-USDC", baseAsset: "BTC", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 96, enabled: true },
  { symbol: "ZEC-SPOT", displayName: "ZEC-USDC", baseAsset: "ZEC", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 97, enabled: true },
  { symbol: "VIRTUAL-SPOT", displayName: "VIRTUAL-USDC", baseAsset: "VIRTUAL", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 98, enabled: true },
  { symbol: "XPL-SPOT", displayName: "XPL-USDC", baseAsset: "XPL", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 99, enabled: true },
  { symbol: "XAUT-SPOT", displayName: "XAUT-USDC", baseAsset: "XAUT", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 100, enabled: true },
  { symbol: "USDT-SPOT", displayName: "USDT-USDC", baseAsset: "USDT", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 101, enabled: true },
  { symbol: "USDHL-SPOT", displayName: "USDHL-USDC", baseAsset: "USDHL", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 102, enabled: true },
  { symbol: "USDH-SPOT", displayName: "USDH-USDC", baseAsset: "USDH", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 103, enabled: true },
  { symbol: "USDE-SPOT", displayName: "USDE-USDC", baseAsset: "USDE", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 104, enabled: true },
  { symbol: "SWAP-SPOT", displayName: "SWAP-USDC", baseAsset: "SWAP", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 105, enabled: true },
  { symbol: "STABLE-SPOT", displayName: "STABLE-USDC", baseAsset: "STABLE", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 106, enabled: true },
  { symbol: "SPX-SPOT", displayName: "SPX-USDC", baseAsset: "SPX", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 107, enabled: true },
  { symbol: "SPCXD-SPOT", displayName: "SPCXD-USDC", baseAsset: "SPCXD", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 108, enabled: true },
  { symbol: "SOLV-SPOT", displayName: "SOLV-USDC", baseAsset: "SOLV", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 109, enabled: true },
  { symbol: "SEI-SPOT", displayName: "SEI-USDC", baseAsset: "SEI", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 110, enabled: true },
  { symbol: "THIS-SPOT", displayName: "THIS-USDC", baseAsset: "THIS", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 111, enabled: true },
  { symbol: "QONE-SPOT", displayName: "QONE-USDC", baseAsset: "QONE", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 112, enabled: true },
  { symbol: "PUMP-SPOT", displayName: "PUMP-USDC", baseAsset: "PUMP", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 113, enabled: true },
  { symbol: "POINTS-SPOT", displayName: "POINTS-USDC", baseAsset: "POINTS", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 114, enabled: true },
  { symbol: "PIP-SPOT", displayName: "PIP-USDC", baseAsset: "PIP", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 115, enabled: true },
  { symbol: "MONEY-SPOT", displayName: "MONEY-USDC", baseAsset: "MONEY", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 116, enabled: true },
  { symbol: "MOVE-SPOT", displayName: "MOVE-USDC", baseAsset: "MOVE", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 117, enabled: true },
  { symbol: "MON-SPOT", displayName: "MON-USDC", baseAsset: "MON", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 118, enabled: true },
  { symbol: "LIQD-SPOT", displayName: "LIQD-USDC", baseAsset: "LIQD", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 119, enabled: true },
  { symbol: "KNTQ-SPOT", displayName: "KNTQ-USDC", baseAsset: "KNTQ", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 120, enabled: true },
  { symbol: "KHYPE-SPOT", displayName: "KHYPE-USDC", baseAsset: "KHYPE", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 121, enabled: true },
  { symbol: "JEFF-SPOT", displayName: "JEFF-USDC", baseAsset: "JEFF", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 122, enabled: true },
  { symbol: "HPL-SPOT", displayName: "HPL-USDC", baseAsset: "HPL", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 123, enabled: true },
  { symbol: "HFUN-SPOT", displayName: "HFUN-USDC", baseAsset: "HFUN", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 124, enabled: true },
  { symbol: "HAR-SPOT", displayName: "HAR-USDC", baseAsset: "HAR", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 125, enabled: true },
  { symbol: "FEUSD-SPOT", displayName: "FEUSD-USDC", baseAsset: "FEUSD", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 126, enabled: true },
  { symbol: "FARTCOIN-SPOT", displayName: "FARTCOIN-USDC", baseAsset: "FARTCOIN", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 127, enabled: true },
  { symbol: "ENA-SPOT", displayName: "ENA-USDC", baseAsset: "ENA", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 128, enabled: true },
  { symbol: "DRV-SPOT", displayName: "DRV-USDC", baseAsset: "DRV", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 129, enabled: true },
  { symbol: "CATBAL-SPOT", displayName: "CATBAL-USDC", baseAsset: "CATBAL", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 130, enabled: true },
  { symbol: "BUDDY-SPOT", displayName: "BUDDY-USDC", baseAsset: "BUDDY", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 131, enabled: true },
  { symbol: "BONK-SPOT", displayName: "BONK-USDC", baseAsset: "BONK", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 132, enabled: true },
  { symbol: "BASED-SPOT", displayName: "BASED-USDC", baseAsset: "BASED", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 133, enabled: true },
  { symbol: "AVAX-SPOT", displayName: "AVAX-USDC", baseAsset: "AVAX", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 134, enabled: true },
  { symbol: "ATEHUN-SPOT", displayName: "ATEHUN-USDC", baseAsset: "ATEHUN", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 135, enabled: true },
  { symbol: "ANSEM-SPOT", displayName: "ANSEM-USDC", baseAsset: "ANSEM", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 136, enabled: true },
  { symbol: "2Z-SPOT", displayName: "2Z-USDC", baseAsset: "2Z", quoteAsset: "USDC", marketType: "SPOT", category: "ALL", logo: false, priority: 137, enabled: true },

  // --- STOCKS ---
  { symbol: "AAPL", displayName: "AAPL-USDC", baseAsset: "AAPL", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 140, enabled: true },
  { symbol: "NVDA", displayName: "NVDA-USDC", baseAsset: "NVDA", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 141, enabled: true },
  { symbol: "TSLA", displayName: "TSLA-USDC", baseAsset: "TSLA", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 142, enabled: true },
  { symbol: "MSFT", displayName: "MSFT-USDC", baseAsset: "MSFT", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 143, enabled: true },
  { symbol: "AMZN", displayName: "AMZN-USDC", baseAsset: "AMZN", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 144, enabled: true },
  { symbol: "GOOGL", displayName: "GOOGL-USDC", baseAsset: "GOOGL", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 145, enabled: true },
  { symbol: "META", displayName: "META-USDC", baseAsset: "META", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 146, enabled: true },
  { symbol: "COIN", displayName: "COIN-USDC", baseAsset: "COIN", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 147, enabled: true },
  { symbol: "AMD", displayName: "AMD-USDC", baseAsset: "AMD", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 148, enabled: true },
  { symbol: "PLTR", displayName: "PLTR-USDC", baseAsset: "PLTR", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 149, enabled: true },
  { symbol: "ZM", displayName: "ZM-USDC", baseAsset: "ZM", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 150, enabled: true },
  { symbol: "ZHIPU", displayName: "ZHIPU-USDC", baseAsset: "ZHIPU", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 151, enabled: true },
  { symbol: "XLE", displayName: "XLE-USDC", baseAsset: "XLE", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 152, enabled: true },
  { symbol: "WDC", displayName: "WDC-USDC", baseAsset: "WDC", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 153, enabled: true },
  { symbol: "USAR", displayName: "USAR-USDC", baseAsset: "USAR", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 154, enabled: true },
  { symbol: "TSM", displayName: "TSM-USDC", baseAsset: "TSM", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 155, enabled: true },
  { symbol: "STX", displayName: "STX-USDC", baseAsset: "STX", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 156, enabled: true },
  { symbol: "STRC", displayName: "STRC-USDC", baseAsset: "STRC", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 157, enabled: true },
  { symbol: "SOFTBANK", displayName: "SOFTBANK-USDC", baseAsset: "SOFTBANK", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 158, enabled: true },
  { symbol: "SNDK", displayName: "SNDK-USDC", baseAsset: "SNDK", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 159, enabled: true },
  { symbol: "SMH", displayName: "SMH-USDC", baseAsset: "SMH", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 160, enabled: true },
  { symbol: "SKHYNIX", displayName: "SKHYNIX-USDC", baseAsset: "SKHYNIX", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 161, enabled: true },
  { symbol: "SKHY", displayName: "SKHY-USDC", baseAsset: "SKHY", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 162, enabled: true },
  { symbol: "SHAZ", displayName: "SHAZ-USDC", baseAsset: "SHAZ", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 163, enabled: true },
  { symbol: "SAMSUNG", displayName: "SAMSUNG-USDC", baseAsset: "SAMSUNG", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 164, enabled: true },
  { symbol: "RKLB", displayName: "RKLB-USDC", baseAsset: "RKLB", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 165, enabled: true },
  { symbol: "RIVN", displayName: "RIVN-USDC", baseAsset: "RIVN", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 166, enabled: true },
  { symbol: "QCOM", displayName: "QCOM-USDC", baseAsset: "QCOM", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 167, enabled: true },
  { symbol: "PURRDAT", displayName: "PURRDAT-USDC", baseAsset: "PURRDAT", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 168, enabled: true },
  { symbol: "ORCL", displayName: "ORCL-USDC", baseAsset: "ORCL", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 169, enabled: true },
  { symbol: "NOW", displayName: "NOW-USDC", baseAsset: "NOW", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 170, enabled: true },
  { symbol: "NOK", displayName: "NOK-USDC", baseAsset: "NOK", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 171, enabled: true },
  { symbol: "NFLX", displayName: "NFLX-USDC", baseAsset: "NFLX", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 172, enabled: true },
  { symbol: "NET", displayName: "NET-USDC", baseAsset: "NET", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 173, enabled: true },
  { symbol: "NBIS", displayName: "NBIS-USDC", baseAsset: "NBIS", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 174, enabled: true },
  { symbol: "MU", displayName: "MU-USDC", baseAsset: "MU", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 175, enabled: true },
  { symbol: "MSTR", displayName: "MSTR-USDC", baseAsset: "MSTR", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 176, enabled: true },
  { symbol: "MRVL", displayName: "MRVL-USDC", baseAsset: "MRVL", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 177, enabled: true },
  { symbol: "MINIMAX", displayName: "MINIMAX-USDC", baseAsset: "MINIMAX", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 178, enabled: true },
  { symbol: "LRCX", displayName: "LRCX-USDC", baseAsset: "LRCX", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 179, enabled: true },
  { symbol: "LLY", displayName: "LLY-USDC", baseAsset: "LLY", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 180, enabled: true },
  { symbol: "LITE", displayName: "LITE-USDC", baseAsset: "LITE", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 181, enabled: true },
  { symbol: "KIOXIA", displayName: "KIOXIA-USDC", baseAsset: "KIOXIA", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 182, enabled: true },
  { symbol: "IREN", displayName: "IREN-USDC", baseAsset: "IREN", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 183, enabled: true },
  { symbol: "INTC", displayName: "INTC-USDC", baseAsset: "INTC", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 184, enabled: true },
  { symbol: "IBM", displayName: "IBM-USDC", baseAsset: "IBM", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 185, enabled: true },
  { symbol: "IBIDEN", displayName: "IBIDEN-USDC", baseAsset: "IBIDEN", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 186, enabled: true },
  { symbol: "HYUNDAI", displayName: "HYUNDAI-USDC", baseAsset: "HYUNDAI", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 187, enabled: true },
  { symbol: "HOOD", displayName: "HOOD-USDC", baseAsset: "HOOD", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 188, enabled: true },
  { symbol: "HIMS", displayName: "HIMS-USDC", baseAsset: "HIMS", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 189, enabled: true },
  { symbol: "GME", displayName: "GME-USDC", baseAsset: "GME", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 190, enabled: true },
  { symbol: "GLW", displayName: "GLW-USDC", baseAsset: "GLW", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 191, enabled: true },
  { symbol: "GIGADEV", displayName: "GIGADEV-USDC", baseAsset: "GIGADEV", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 192, enabled: true },
  { symbol: "EWZ", displayName: "EWZ-USDC", baseAsset: "EWZ", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 193, enabled: true },
  { symbol: "EWY", displayName: "EWY-USDC", baseAsset: "EWY", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 194, enabled: true },
  { symbol: "EWT", displayName: "EWT-USDC", baseAsset: "EWT", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 195, enabled: true },
  { symbol: "EWJ", displayName: "EWJ-USDC", baseAsset: "EWJ", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 196, enabled: true },
  { symbol: "EBAY", displayName: "EBAY-USDC", baseAsset: "EBAY", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 197, enabled: true },
  { symbol: "DRAM", displayName: "DRAM-USDC", baseAsset: "DRAM", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 198, enabled: true },
  { symbol: "DKNG", displayName: "DKNG-USDC", baseAsset: "DKNG", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 199, enabled: true },
  { symbol: "DELL", displayName: "DELL-USDC", baseAsset: "DELL", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 200, enabled: true },
  { symbol: "CRWV", displayName: "CRWV-USDC", baseAsset: "CRWV", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 201, enabled: true },
  { symbol: "CRDO", displayName: "CRDO-USDC", baseAsset: "CRDO", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 202, enabled: true },
  { symbol: "CRCL", displayName: "CRCL-USDC", baseAsset: "CRCL", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 203, enabled: true },
  { symbol: "COST", displayName: "COST-USDC", baseAsset: "COST", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 204, enabled: true },
  { symbol: "COHR", displayName: "COHR-USDC", baseAsset: "COHR", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 205, enabled: true },
  { symbol: "CBRS", displayName: "CBRS-USDC", baseAsset: "CBRS", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 206, enabled: true },
  { symbol: "BX", displayName: "BX-USDC", baseAsset: "BX", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 207, enabled: true },
  { symbol: "BOT", displayName: "BOT-USDC", baseAsset: "BOT", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 208, enabled: true },
  { symbol: "BIRD", displayName: "BIRD-USDC", baseAsset: "BIRD", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 209, enabled: true },
  { symbol: "BE", displayName: "BE-USDC", baseAsset: "BE", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 210, enabled: true },
  { symbol: "BB", displayName: "BB-USDC", baseAsset: "BB", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 211, enabled: true },
  { symbol: "BABA", displayName: "BABA-USDC", baseAsset: "BABA", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 212, enabled: true },
  { symbol: "AVGO", displayName: "AVGO-USDC", baseAsset: "AVGO", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 213, enabled: true },
  { symbol: "ASML", displayName: "ASML-USDC", baseAsset: "ASML", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 214, enabled: true },
  { symbol: "ARM", displayName: "ARM-USDC", baseAsset: "ARM", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 215, enabled: true },
  { symbol: "AMAT", displayName: "AMAT-USDC", baseAsset: "AMAT", quoteAsset: "USDC", marketType: "STOCKS", category: "ALL", logo: false, priority: 216, enabled: true },

  // --- COMMODITIES ---
  { symbol: "GOLD", displayName: "GOLD-USDC", baseAsset: "GOLD", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 220, enabled: true },
  { symbol: "SILVER", displayName: "SILVER-USDC", baseAsset: "SILVER", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 221, enabled: true },
  { symbol: "BRENTOIL", displayName: "BRENTOIL-USDC", baseAsset: "BRENTOIL", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 222, enabled: true },
  { symbol: "WTIOIL", displayName: "WTIOIL-USDC", baseAsset: "WTIOIL", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 223, enabled: true },
  { symbol: "COPPER", displayName: "COPPER-USDC", baseAsset: "COPPER", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 224, enabled: true },
  { symbol: "ALUMINIUM", displayName: "ALUMINIUM-USDC", baseAsset: "ALUMINIUM", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 225, enabled: true },
  { symbol: "PLATINUM", displayName: "PLATINUM-USDC", baseAsset: "PLATINUM", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 226, enabled: true },
  { symbol: "PALLADIUM", displayName: "PALLADIUM-USDC", baseAsset: "PALLADIUM", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 227, enabled: true },
  { symbol: "NATGAS", displayName: "NATGAS-USDC", baseAsset: "NATGAS", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 228, enabled: true },
  { symbol: "CORN", displayName: "CORN-USDC", baseAsset: "CORN", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 229, enabled: true },
  { symbol: "WHEAT", displayName: "WHEAT-USDC", baseAsset: "WHEAT", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 230, enabled: true },
  { symbol: "URNM", displayName: "URNM-USDC", baseAsset: "URNM", quoteAsset: "USDC", marketType: "COMMODITIES", category: "ALL", logo: false, priority: 231, enabled: true },

  // --- INDICES ---
  { symbol: "S&P500", displayName: "S&P500-USDC", baseAsset: "S&P500", quoteAsset: "USDC", marketType: "INDICES", category: "ALL", logo: false, priority: 240, enabled: true },
  { symbol: "QQQ", displayName: "QQQ-USDC", baseAsset: "QQQ", quoteAsset: "USDC", marketType: "INDICES", category: "ALL", logo: false, priority: 241, enabled: true },
  { symbol: "US500", displayName: "US500-USDC", baseAsset: "US500", quoteAsset: "USDC", marketType: "INDICES", category: "ALL", logo: false, priority: 242, enabled: true },
  { symbol: "XYZ100", displayName: "XYZ100-USDC", baseAsset: "XYZ100", quoteAsset: "USDC", marketType: "INDICES", category: "ALL", logo: false, priority: 243, enabled: true },
  { symbol: "JPN225", displayName: "JPN225-USDC", baseAsset: "JPN225", quoteAsset: "USDC", marketType: "INDICES", category: "ALL", logo: false, priority: 244, enabled: true },
  { symbol: "KR200", displayName: "KR200-USDC", baseAsset: "KR200", quoteAsset: "USDC", marketType: "INDICES", category: "ALL", logo: false, priority: 245, enabled: true },
  { symbol: "VOL", displayName: "VOL-USDC", baseAsset: "VOL", quoteAsset: "USDC", marketType: "INDICES", category: "ALL", logo: false, priority: 246, enabled: true },

  // --- FOREX ---
  { symbol: "EURUSD", displayName: "EURUSD", baseAsset: "EUR", quoteAsset: "USD", marketType: "FOREX", category: "ALL", logo: false, priority: 250, enabled: true },
  { symbol: "GBPUSD", displayName: "GBPUSD", baseAsset: "GBP", quoteAsset: "USD", marketType: "FOREX", category: "ALL", logo: false, priority: 251, enabled: true },
  { symbol: "USDJPY", displayName: "USDJPY", baseAsset: "USD", quoteAsset: "JPY", marketType: "FOREX", category: "ALL", logo: false, priority: 252, enabled: true },
  { symbol: "USDKRW", displayName: "USDKRW", baseAsset: "USD", quoteAsset: "KRW", marketType: "FOREX", category: "ALL", logo: false, priority: 253, enabled: true },
  { symbol: "DXY", displayName: "DXY", baseAsset: "DXY", quoteAsset: "USD", marketType: "FOREX", category: "ALL", logo: false, priority: 254, enabled: true },

  // --- PRE_IPO ---
  { symbol: "OPAI", displayName: "OPAI-PRE", baseAsset: "OPAI", quoteAsset: "USDC", marketType: "PRE_IPO", category: "ALL", logo: false, priority: 125, enabled: true },
  { symbol: "ANTHROPIC", displayName: "ANTHROPIC-PRE", baseAsset: "ANTHROPIC", quoteAsset: "USDC", marketType: "PRE_IPO", category: "ALL", logo: false, priority: 126, enabled: true },
  { symbol: "STRIP", displayName: "STRIP-PRE", baseAsset: "STRIP", quoteAsset: "USDC", marketType: "PRE_IPO", category: "ALL", logo: false, priority: 127, enabled: true },
  { symbol: "SPCX", displayName: "SPCX-PRE", baseAsset: "SPCX", quoteAsset: "USDC", marketType: "PRE_IPO", category: "ALL", logo: false, priority: 128, enabled: true },
  { symbol: "XAI-PRE", displayName: "XAI-PRE", baseAsset: "XAI-PRE", quoteAsset: "USDC", marketType: "PRE_IPO", category: "ALL", logo: false, priority: 129, enabled: true },
];

// Helper maps for O(1) registry lookups
const registryMapBySymbol = new Map<string, MarketMetadata>();

MARKET_REGISTRY.forEach((meta) => {
  registryMapBySymbol.set(meta.symbol.toUpperCase(), meta);
});

/**
 * Normalizes any raw ticker/symbol string into clean base asset and quote
 */
export function extractBaseSymbol(sym: string): string {
  if (!sym) return "";
  let upper = sym.toUpperCase().trim()
    .replace("-USDC", "")
    .replace("/USDC", "")
    .replace("-USD", "")
    .replace("-SPOT", "")
    .replace("SPOT-", "")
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
 * Primary MarketRegistry API Service
 */
export class MarketRegistryService {
  private static isValidated = false;
  private static validationPromise: Promise<MarketValidationReport> | null = null;
  private static lastReport: MarketValidationReport | null = null;

  /**
   * One-time Startup Validation Layer:
   * 1. Fetches Hyperliquid meta/universe REST endpoint on app startup.
   * 2. Verifies every asset in MarketRegistry against Universe.
   * 3. Disables invalid assets from UI, emits console warnings, records invalid report.
   * 4. Identifies unmapped assets in Universe without adding them to UI.
   * 5. Runs strictly once at startup and caches final report.
   */
  public static async validateAgainstUniverse(): Promise<MarketValidationReport> {
    if (this.isValidated && this.lastReport) {
      return this.lastReport;
    }
    if (this.validationPromise) {
      return this.validationPromise;
    }

    this.validationPromise = (async () => {
      const startTime = performance.now();
      const totalRegistryAssets = MARKET_REGISTRY.length;
      const invalidAssets: { symbol: string; displayName: string; reason: string }[] = [];
      const unmappedAssets: { name: string; szDecimals?: number; maxLeverage?: number }[] = [];

      const universeSet = new Set<string>();
      let universeList: any[] = [];

      // 1. Load Hyperliquid Perps Universe endpoint (Core + HIP-3)
      try {
        const res = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "metaAndAssetCtxs" }),
        });

        if (res.ok) {
          const [meta] = await res.json();
          if (meta?.universe && Array.isArray(meta.universe)) {
            universeList = meta.universe;
            for (const item of meta.universe) {
              if (item?.name) {
                const nameUpper = String(item.name).toUpperCase();
                universeSet.add(nameUpper);
                universeSet.add(extractBaseSymbol(nameUpper));
              }
            }
          }
        }

        // Load HIP-3 DEX markets into validation set
        const dexsRes = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "perpDexs" }),
        });
        if (dexsRes.ok) {
          const dexsData = await dexsRes.json();
          if (Array.isArray(dexsData)) {
            await Promise.all(
              dexsData.map(async (d: any) => {
                if (!d) return;
                const dexName = typeof d === "string" ? d : (d.name || d);
                try {
                  const dRes = await fetch("https://api.hyperliquid.xyz/info", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ type: "metaAndAssetCtxs", dex: dexName }),
                  });
                  if (dRes.ok) {
                    const [dMeta] = await dRes.json();
                    if (dMeta?.universe && Array.isArray(dMeta.universe)) {
                      dMeta.universe.forEach((item: any) => {
                        if (item?.name) {
                          const fullUpper = String(item.name).toUpperCase();
                          const cleanUpper = fullUpper.includes(":") ? fullUpper.split(":")[1] : fullUpper;
                          universeSet.add(fullUpper);
                          universeSet.add(cleanUpper);
                          universeSet.add(extractBaseSymbol(cleanUpper));
                        }
                      });
                    }
                  }
                } catch (e) {}
              })
            );
          }
        }
      } catch (err) {
        console.warn("[MarketRegistry Validation] Could not load Hyperliquid perp universe:", err);
      }

      // 2. Load Hyperliquid Spot Universe endpoint
      try {
        const spotRes = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "spotMetaAndAssetCtxs" }),
        });

        if (spotRes.ok) {
          const [spotMeta] = await spotRes.json();
          if (spotMeta?.tokens && Array.isArray(spotMeta.tokens)) {
            for (const tok of spotMeta.tokens) {
              if (tok?.name) {
                const tokUpper = String(tok.name).toUpperCase();
                universeSet.add(tokUpper);
                universeSet.add(extractBaseSymbol(tokUpper));
                universeSet.add(`${tokUpper}-SPOT`);
              }
            }
          }
        }
      } catch (err) {
        // Ignore optional spot endpoint errors
      }

      // 3. Verify MarketRegistry assets against Universe
      if (universeSet.size > 0) {
        MARKET_REGISTRY.forEach((meta) => {
          const symUpper = meta.symbol.toUpperCase();
          const baseUpper = meta.baseAsset.toUpperCase();
          const cleanBase = extractBaseSymbol(symUpper);

          // PERPS and SPOT assets must exist in Universe set.
          // Traditional/Pre-IPO assets retain valid status if explicitly registered as standard listings
          const existsInUniverse =
            universeSet.has(symUpper) ||
            universeSet.has(baseUpper) ||
            universeSet.has(cleanBase);

          // For PERPS & SPOT markets, verify against endpoint universe
          if ((meta.marketType === "PERPS" || meta.marketType === "SPOT") && !existsInUniverse) {
            meta.enabled = false;
            const reason = "Asset not found in Hyperliquid universe endpoint";
            console.warn(`[MarketRegistry Validation] Warning: Invalid asset '${meta.symbol}' (${meta.displayName}) removed from UI - ${reason}`);
            invalidAssets.push({
              symbol: meta.symbol,
              displayName: meta.displayName,
              reason,
            });
          }
        });

        // 4. Identify new unmapped Universe assets
        for (const u of universeList) {
          if (!u?.name) continue;
          const uName = String(u.name).toUpperCase();
          const uBase = extractBaseSymbol(uName);

          const isMapped = MARKET_REGISTRY.some(
            (m) =>
              m.symbol.toUpperCase() === uName ||
              m.baseAsset.toUpperCase() === uBase ||
              extractBaseSymbol(m.symbol) === uBase
          );

          if (!isMapped) {
            unmappedAssets.push({
              name: u.name,
              szDecimals: u.szDecimals,
              maxLeverage: u.maxLeverage,
            });
          }
        }
      }

      const totalValidAssets = MARKET_REGISTRY.filter((m) => m.enabled).length;
      const validationTimeMs = Math.round(performance.now() - startTime);

      const report: MarketValidationReport = {
        totalRegistryAssets,
        totalValidAssets,
        invalidAssets,
        unmappedAssets,
        validationTimeMs,
      };

      this.isValidated = true;
      this.lastReport = report;

      // 5. Emit formatted validation report
      console.log(
        `%c[MarketRegistry Validation Layer] Report Completed in ${validationTimeMs}ms:`,
        "color: #00f0ff; font-weight: bold;",
        report
      );

      return report;
    })();

    return this.validationPromise;
  }

  public static getValidationReport(): MarketValidationReport | null {
    return this.lastReport;
  }
  /**
   * Retrieves registered metadata for a given symbol.
   * If symbol is not statically listed, dynamically classifies it.
   */
  public static getMarket(symbol: string): MarketMetadata {
    if (!symbol) {
      return {
        symbol: "BTC",
        displayName: "BTC-USDC",
        baseAsset: "BTC",
        quoteAsset: "USDC",
        marketType: "PERPS",
        category: "LAYER1",
        logo: true,
        priority: 999,
        enabled: true,
      };
    }

    const upper = symbol.toUpperCase().trim();
    if (registryMapBySymbol.has(upper)) {
      return registryMapBySymbol.get(upper)!;
    }

    // Try base asset lookup
    const base = extractBaseSymbol(upper);
    if (registryMapBySymbol.has(base)) {
      const match = registryMapBySymbol.get(base)!;
      return {
        ...match,
        symbol: upper,
        displayName: upper.includes("-") ? upper : `${upper}-USDC`,
      };
    }

    // Fallback dynamic classification for new runtime symbols
    const isSpot = upper.endsWith("-SPOT") || upper.startsWith("SPOT-");
    const isStock = ["AAPL", "NVDA", "TSLA", "MSFT", "AMZN", "GOOGL", "META", "COIN", "AMD", "PLTR"].includes(base);
    const isCommodity = ["GOLD", "SILVER", "BRENTOIL", "WTIOIL", "COPPER", "ALUMINIUM", "PLATINUM"].includes(base);
    const isIndex = ["S&P500", "QQQ", "US500", "XYZ100", "JPN225"].includes(base);
    const isForex = ["EURUSD", "GBPUSD", "USDJPY", "DXY"].includes(base);
    const isPreIpo = upper.includes("PRE") || ["OPAI", "ANTHROPIC", "STRIP", "SPCX"].includes(base);

    let mType: MarketType = "PERPS";
    if (isSpot) mType = "SPOT";
    else if (isStock) mType = "STOCKS";
    else if (isCommodity) mType = "COMMODITIES";
    else if (isIndex) mType = "INDICES";
    else if (isForex) mType = "FOREX";
    else if (isPreIpo) mType = "PRE_IPO";

    let cat: PerpCategory = "ALL";
    if (mType === "PERPS") {
      if (["NEAR", "RENDER", "TAO", "FET", "WLD", "AIXBT", "VIRTUAL", "GRIFFAIN", "CHIP", "GRASS", "IO", "KAITO"].includes(base)) cat = "AI";
      else if (["ONDO", "AAVE", "LINK", "UNI", "ENA", "PENDLE", "JUP", "PYTH", "DYDX", "CRV", "LDO", "AERO", "MORPHO", "ETHFI", "EIGEN", "COMP", "SNX"].includes(base)) cat = "DEFI";
      else if (["GALA", "APE", "AXS", "IMX", "SAND", "BIGTIME", "NOT", "HMSTR", "SUPER", "YGG"].includes(base)) cat = "GAMING";
      else if (["BTC", "ETH", "SOL", "HYPE", "XRP", "AVAX", "SUI", "ADA", "BNB", "DOT", "TRX", "APT", "SEI", "TIA", "TON", "LTC", "BCH", "ATOM", "ALGO", "MON", "BERA", "INIT", "ZEC", "2Z"].includes(base)) cat = "LAYER1";
      else if (["ARB", "OP", "POL", "MNT", "STRK", "ZK", "MOVE", "LINEA", "AZTEC", "HEMI"].includes(base)) cat = "LAYER2";
      else if (["DOGE", "SHIB", "PEPE", "BONK", "FLOKI", "WIF", "POPCAT", "PENGU", "FARTCOIN", "GOAT", "MOODENG", "NEIRO", "PNUT", "BOME", "BRETT", "PURR", "TRUMP"].includes(base)) cat = "MEMES";
    }

    const hasLogo = TOP_10_LOGO_SYMBOLS.has(base);
    const dName = upper.includes("-") ? upper : `${upper}-USDC`;

    return {
      symbol: upper,
      displayName: dName,
      baseAsset: base,
      quoteAsset: upper.includes("USD") ? "USD" : "USDC",
      marketType: mType,
      category: cat,
      logo: hasLogo,
      priority: 99,
      enabled: true,
    };
  }

  /**
   * Filter markets by marketType (PERPS, SPOT, STOCKS, etc.)
   */
  public static getMarketsByType(mType: MarketType): MarketMetadata[] {
    return MARKET_REGISTRY.filter((m) => m.marketType === mType && m.enabled);
  }

  /**
   * Check if a given asset/symbol supports Spot trading
   */
  public static hasSpotMarket(symbol: string): boolean {
    if (!symbol) return false;
    const meta = this.getMarket(symbol);
    if (meta.marketType === "SPOT") return true;

    // Non-crypto asset classes (STOCKS, COMMODITIES, INDICES, FOREX, PRE_IPO) never have Spot pairs
    if (["STOCKS", "COMMODITIES", "INDICES", "FOREX", "PRE_IPO"].includes(meta.marketType)) {
      return false;
    }

    // For PERPS, check if a corresponding SPOT market exists in registry
    const base = meta.baseAsset.toUpperCase();
    return MARKET_REGISTRY.some(
      (m) => m.marketType === "SPOT" && m.enabled && (m.baseAsset.toUpperCase() === base || m.symbol.toUpperCase().startsWith(base))
    );
  }

  /**
   * Check if a given asset/symbol supports Perpetual trading
   */
  public static hasPerpMarket(symbol: string): boolean {
    if (!symbol) return true;
    const meta = this.getMarket(symbol);
    if (["PERPS", "STOCKS", "COMMODITIES", "INDICES", "FOREX", "PRE_IPO"].includes(meta.marketType)) {
      return true;
    }
    const base = meta.baseAsset.toUpperCase();
    return MARKET_REGISTRY.some(
      (m) => m.marketType !== "SPOT" && m.enabled && (m.baseAsset.toUpperCase() === base || m.symbol.toUpperCase() === base)
    );
  }

  /**
   * Returns the Spot symbol for a given asset (e.g. BTC -> BTC-SPOT)
   */
  public static getSpotSymbol(symbol: string): string {
    const meta = this.getMarket(symbol);
    if (meta.marketType === "SPOT") return meta.symbol;
    const base = meta.baseAsset.toUpperCase();
    const spotMatch = MARKET_REGISTRY.find(
      (m) => m.marketType === "SPOT" && m.enabled && (m.baseAsset.toUpperCase() === base || m.symbol.toUpperCase().startsWith(base))
    );
    return spotMatch ? spotMatch.symbol : `${base}-SPOT`;
  }

  /**
   * Returns the Perpetual symbol for a given asset (e.g. BTC-SPOT -> BTC)
   */
  public static getPerpSymbol(symbol: string): string {
    const meta = this.getMarket(symbol);
    if (meta.marketType !== "SPOT") return meta.symbol;
    const base = meta.baseAsset.toUpperCase();
    const perpMatch = MARKET_REGISTRY.find(
      (m) => m.marketType !== "SPOT" && m.enabled && (m.baseAsset.toUpperCase() === base || m.symbol.toUpperCase() === base)
    );
    return perpMatch ? perpMatch.symbol : base;
  }

  /**
   * Filter PERPS markets by subcategory (AI, DEFI, GAMING, etc.)
   */
  public static getPerpMarketsByCategory(cat: PerpCategory): MarketMetadata[] {
    if (cat === "ALL") {
      return MARKET_REGISTRY.filter((m) => m.marketType === "PERPS" && m.enabled);
    }
    return MARKET_REGISTRY.filter((m) => m.marketType === "PERPS" && m.category === cat && m.enabled);
  }

  /**
   * Returns all active markets from registry
   */
  public static getAllMarkets(): MarketMetadata[] {
    return MARKET_REGISTRY.filter((m) => m.enabled);
  }

  /**
   * Diagnostic statistics report helper
   */
  public static getRegistryStats() {
    const total = MARKET_REGISTRY.length;
    const perps = MARKET_REGISTRY.filter((m) => m.marketType === "PERPS").length;
    const spot = MARKET_REGISTRY.filter((m) => m.marketType === "SPOT").length;
    const stocks = MARKET_REGISTRY.filter((m) => m.marketType === "STOCKS").length;
    const forex = MARKET_REGISTRY.filter((m) => m.marketType === "FOREX").length;
    const commodities = MARKET_REGISTRY.filter((m) => m.marketType === "COMMODITIES").length;
    const indices = MARKET_REGISTRY.filter((m) => m.marketType === "INDICES").length;
    const preIpo = MARKET_REGISTRY.filter((m) => m.marketType === "PRE_IPO").length;

    const perpsList = MARKET_REGISTRY.filter((m) => m.marketType === "PERPS");
    const ai = perpsList.filter((m) => m.category === "AI").length;
    const defi = perpsList.filter((m) => m.category === "DEFI").length;
    const gaming = perpsList.filter((m) => m.category === "GAMING").length;
    const layer1 = perpsList.filter((m) => m.category === "LAYER1").length;
    const layer2 = perpsList.filter((m) => m.category === "LAYER2").length;
    const memes = perpsList.filter((m) => m.category === "MEMES").length;

    return {
      total,
      perps,
      spot,
      stocks,
      forex,
      commodities,
      indices,
      preIpo,
      ai,
      defi,
      gaming,
      layer1,
      layer2,
      memes,
    };
  }
}
