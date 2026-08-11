/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum ActiveTab {
  Landing = "landing",
  Introduction = "introduction",
  Markets = "markets",
  Spot = "spot",
  Perp = "perp",
  Portfolio = "portfolio",
  Leaderboard = "leaderboard",
  Referral = "referral",
  Blog = "blog",
  API = "api",
  Support = "support",
  Legal = "legal",
  Admin = "admin",
  Profile = "profile",
  Dashboard = "dashboard",
  Orders = "orders",
  TradeHistory = "trade_history",
  Prediction = "prediction",
  Vaults = "vaults",
  Rewards = "rewards",
  Analytics = "analytics",
  DeveloperCenter = "developer_center",
  Builder = "builder",
  Points = "points",
}

const LEVERAGE_MAP: Record<string, number> = {
  "ZM-USDC": 10,
  "ZM": 10,
  "ZHIPU-USDC": 10,
  "ZHIPU": 10,
  "XLE-USDC": 20,
  "XLE": 20,
  "WDC-USDC": 10,
  "WDC": 10,
  "USAR-USDC": 10,
  "USAR": 10,
  "TSM-USDC": 10,
  "TSM": 10,
  "TSLA-USDC": 20,
  "TSLA": 20,
  "STX-USDC": 10,
  "STX": 10,
  "STRC-USDC": 10,
  "STRC": 10,
  "SPCX-USDC": 20,
  "SPCX": 20,
  "SOFTBANK-USDC": 10,
  "SOFTBANK": 10,
  "SNDK-USDC": 10,
  "SNDK": 10,
  "SMH-USDC": 20,
  "SMH": 20,
  "SKHYNIX-USDC": 10,
  "SKHYNIX": 10,
  "SKHY-USDC": 10,
  "SKHY": 10,
  "SHAZ-USDC": 10,
  "SHAZ": 10,
  "SAMSUNG-USDC": 10,
  "SAMSUNG": 10,
  "RKLB-USDC": 10,
  "RKLB": 10,
  "RIVN-USDC": 10,
  "RIVN": 10,
  "QCOM-USDC": 10,
  "QCOM": 10,
  "PURRDAT-USDC": 10,
  "PURRDAT": 10,
  "PLTR-USDC": 12,
  "PLTR": 12,
  "ORCL-USDC": 10,
  "ORCL": 10,
  "NVDA-USDC": 20,
  "NVDA": 20,
  "NOW-USDC": 10,
  "NOW": 10,
  "NOK-USDC": 10,
  "NOK": 10,
  "NFLX-USDC": 10,
  "NFLX": 10,
  "NET-USDC": 10,
  "NET": 10,
  "NBIS-USDC": 10,
  "NBIS": 10,
  "MU-USDC": 10,
  "MU": 10,
  "MSTR-USDC": 10,
  "MSTR": 10,
  "MSFT-USDC": 20,
  "MSFT": 20,
  "MRVL-USDC": 10,
  "MRVL": 10,
  "MINIMAX-USDC": 10,
  "MINIMAX": 10,
  "META-USDC": 20,
  "META": 20,
  "LRCX-USDC": 10,
  "LRCX": 10,
  "LLY-USDC": 10,
  "LLY": 10,
  "LITE-USDC": 10,
  "LITE": 10,
  "KIOXIA-USDC": 10,
  "KIOXIA": 10,
  "IREN-USDC": 10,
  "IREN": 10,
  "INTC-USDC": 10,
  "INTC": 10,
  "IBM-USDC": 10,
  "IBM": 10,
  "IBIDEN-USDC": 10,
  "IBIDEN": 10,
  "HYUNDAI-USDC": 10,
  "HYUNDAI": 10,
  "HOOD-USDC": 10,
  "HOOD": 10,
  "HIMS-USDC": 10,
  "HIMS": 10,
  "GOOGL-USDC": 20,
  "GOOGL": 20,
  "GME-USDC": 10,
  "GME": 10,
  "GLW-USDC": 10,
  "GLW": 10,
  "GIGADEV-USDC": 10,
  "GIGADEV": 10,
  "EWZ-USDC": 20,
  "EWZ": 20,
  "EWY-USDC": 20,
  "EWY": 20,
  "EWT-USDC": 20,
  "EWT": 20,
  "EWJ-USDC": 20,
  "EWJ": 20,
  "EBAY-USDC": 10,
  "EBAY": 10,
  "DRAM-USDC": 20,
  "DRAM": 20,
  "DKNG-USDC": 10,
  "DKNG": 10,
  "DELL-USDC": 10,
  "DELL": 10,
  "CRWV-USDC": 10,
  "CRWV": 10,
  "CRDO-USDC": 10,
  "CRDO": 10,
  "CRCL-USDC": 10,
  "CRCL": 10,
  "COST-USDC": 20,
  "COST": 20,
  "COIN-USDC": 10,
  "COIN": 10,
  "COHR-USDC": 10,
  "COHR": 10,
  "CBRS-USDC": 10,
  "CBRS": 10,
  "BX-USDC": 10,
  "BX": 10,
  "BOT-USDC": 10,
  "BOT": 10,
  "BIRD-USDC": 10,
  "BIRD": 10,
  "BE-USDC": 10,
  "BE": 10,
  "BB-USDC": 10,
  "BB": 10,
  "BABA-USDC": 10,
  "BABA": 10,
  "AVGO-USDC": 10,
  "AVGO": 10,
  "ASML-USDC": 10,
  "ASML": 10,
  "ARM-USDC": 10,
  "ARM": 10,
  "AMZN-USDC": 20,
  "AMZN": 20,
  "AMD-USDC": 10,
  "AMD": 10,
  "AMAT-USDC": 10,
  "AMAT": 10,
  "AAPL-USDC": 20,
  "AAPL": 20,
  "XYZ100-USDC": 30,
  "XYZ100": 30,
  "VVV-USDC": 3,
  "VVV": 3,
  "VOL-USDC": 10,
  "VOL": 10,
  "US500-USDC": 25,
  "US500": 25,
  "S&P500-USDC": 50,
  "S&P500": 50,
  "QQQ-USDC": 25,
  "QQQ": 25,
  "KR200-USDC": 20,
  "KR200": 20,
  "JP225-USDC": 20,
  "JP225": 20,
  "WTIOIL-USDC": 20,
  "WTIOIL": 20,
  "WHEAT-USDC": 20,
  "WHEAT": 20,
  "URNM-USDC": 10,
  "URNM": 10,
  "SILVER-USDC": 25,
  "SILVER": 25,
  "PLATINUM-USDC": 20,
  "PLATINUM": 20,
  "PALLADIUM-USDC": 20,
  "PALLADIUM": 20,
  "NATGAS-USDC": 10,
  "NATGAS": 10,
  "GOLD-USDC": 25,
  "GOLD": 25,
  "CORN-USDC": 20,
  "CORN": 20,
  "COPPER-USDC": 20,
  "COPPER": 20,
  "BRENTOIL-USDC": 20,
  "BRENTOIL": 20,
  "ALUMINIUM-USDC": 20,
  "ALUMINIUM": 20,
  "USDKRW-USDC": 50,
  "USDKRW": 50,
  "USDJPY-USDC": 50,
  "USDJPY": 50,
  "GBPUSD-USDC": 50,
  "GBPUSD": 50,
  "EURUSD-USDC": 50,
  "EURUSD": 50,
  "DXY-USDC": 20,
  "DXY": 20,
  "OG-USDC": 3,
  "OG": 3,
  "2Z-USDC": 3,
  "2Z": 3,
  "AAVE-USDC": 10,
  "AAVE": 10,
  "ACE-USDC": 3,
  "ACE": 3,
  "ADA-USDC": 10,
  "ADA": 10,
  "AERO-USDC": 3,
  "AERO": 3,
  "AIXBT-USDC": 3,
  "AIXBT": 3,
  "ALGO-USDC": 5,
  "ALGO": 5,
  "ALT-USDC": 3,
  "ALT": 3,
  "ANIME-USDC": 3,
  "ANIME": 3,
  "APE-USDC": 5,
  "APE": 5,
  "APEX-USDC": 3,
  "APEX": 3,
  "APT-USDC": 10,
  "APT": 10,
  "AR-USDC": 5,
  "AR": 5,
  "ARB-USDC": 10,
  "ARB": 10,
  "ASTER-USDC": 5,
  "ASTER": 5,
  "ATOM-USDC": 5,
  "ATOM": 5,
  "AVAX-USDC": 10,
  "AVAX": 10,
  "AVNT-USDC": 5,
  "AVNT": 5,
  "AXS-USDC": 5,
  "AXS": 5,
  "AZTEC-USDC": 3,
  "AZTEC": 3,
  "BABY-USDC": 3,
  "BABY": 3,
  "BANANA-USDC": 3,
  "BANANA": 3,
  "BCH-USDC": 10,
  "BCH": 10,
  "BERA-USDC": 5,
  "BERA": 5,
  "BIGTIME-USDC": 3,
  "BIGTIME": 3,
  "BIO-USDC": 3,
  "BIO": 3,
  "BLUR-USDC": 3,
  "BLUR": 3,
  "BMNR-USDC": 10,
  "BMNR": 10,
  "BNB-USDC": 10,
  "BNB": 10,
  "BOME-USDC": 3,
  "BOME": 3,
  "KBONK-USDC": 10,
  "KBONK": 10,
  "BRETT-USDC": 3,
  "BRETT": 3,
  "BSV-USDC": 3,
  "BSV": 3,
  "BTC-USDC": 40,
  "BTC": 40,
  "BTC.D-USDC": 20,
  "BTC.D": 20,
  "CAKE-USDC": 3,
  "CAKE": 3,
  "CASHCAT-USDC": 3,
  "CASHCAT": 3,
  "CC-USDC": 3,
  "CC": 3,
  "CELO-USDC": 3,
  "CELO": 3,
  "CFX-USDC": 5,
  "CFX": 5,
  "CHIP-USDC": 3,
  "CHIP": 3,
  "COMP-USDC": 5,
  "COMP": 5,
  "CXMT-USDC": 5,
  "CXMT": 5,
  "DASH-USDC": 5,
  "DASH": 5,
  "DOGE-USDC": 10,
  "DOGE": 10,
  "DOT-USDC": 10,
  "DOT": 10,
  "DYDX-USDC": 5,
  "DYDX": 5,
  "DYM-USDC": 3,
  "DYM": 3,
  "EIGEN-USDC": 5,
  "EIGEN": 5,
  "ENA-USDC": 10,
  "ENA": 10,
  "ENS-USDC": 5,
  "ENS": 5,
  "ETC-USDC": 5,
  "ETC": 5,
  "ETH-USDC": 25,
  "ETH": 25,
  "ETHFI-USDC": 5,
  "ETHFI": 5,
  "EUR-USDC": 50,
  "EUR": 50,
  "FARTCOIN-USDC": 10,
  "FARTCOIN": 10,
  "FET-USDC": 5,
  "FET": 5,
  "FIL-USDC": 5,
  "FIL": 5,
  "KFLOKI-USDC": 5,
  "KFLOKI": 5,
  "FOGO-USDC": 3,
  "FOGO": 3,
  "GALA-USDC": 3,
  "GALA": 3,
  "GAS-USDC": 3,
  "GAS": 3,
  "GEV-USDC": 10,
  "GEV": 10,
  "GLDMINE-USDC": 10,
  "GLDMINE": 10,
  "GMT-USDC": 3,
  "GMT": 3,
  "GMX-USDC": 3,
  "GMX": 3,
  "GOAT-USDC": 3,
  "GOAT": 3,
  "GRAM-USDC": 5,
  "GRAM": 5,
  "GRASS-USDC": 3,
  "GRASS": 3,
  "GRIFFAIN-USDC": 3,
  "GRIFFAIN": 3,
  "H100-USDC": 10,
  "H100": 10,
  "HBAR-USDC": 5,
  "HBAR": 5,
  "HEMI-USDC": 3,
  "HEMI": 3,
  "HMSTR-USDC": 3,
  "HMSTR": 3,
  "HYPE-USDC": 10,
  "HYPE": 10,
  "HYPER-USDC": 3,
  "HYPER": 3,
  "IBOV-USDC": 20,
  "IBOV": 20,
  "ICP-USDC": 5,
  "ICP": 5,
  "IMX-USDC": 5,
  "IMX": 5,
  "INIT-USDC": 3,
  "INIT": 3,
  "INJ-USDC": 5,
  "INJ": 5,
  "IO-USDC": 3,
  "IO": 3,
  "IOTA-USDC": 3,
  "IOTA": 3,
  "JPN225-USDC": 25,
  "JPN225": 25,
  "JTO-USDC": 5,
  "JTO": 5,
  "JUP-USDC": 10,
  "JUP": 10,
  "KAITO-USDC": 5,
  "KAITO": 5,
  "KAS-USDC": 3,
  "KAS": 3,
  "KSTR-USDC": 10,
  "KSTR": 10,
  "LAYER-USDC": 3,
  "LAYER": 3,
  "LDO-USDC": 5,
  "LDO": 5,
  "LINEA-USDC": 3,
  "LINEA": 3,
  "LINK-USDC": 10,
  "LINK": 10,
  "LIT-USDC": 5,
  "LIT": 5,
  "LTC-USDC": 10,
  "LTC": 10,
  "KLUNC-USDC": 3,
  "KLUNC": 3,
  "MANTA-USDC": 3,
  "MANTA": 3,
  "ME-USDC": 3,
  "ME": 3,
  "MEGA-USDC": 3,
  "MEGA": 3,
  "MELANIA-USDC": 3,
  "MELANIA": 3,
  "MEME-USDC": 3,
  "MEME": 3,
  "MERL-USDC": 3,
  "MERL": 3,
  "MET-USDC": 3,
  "MET": 3,
  "MINA-USDC": 3,
  "MINA": 3,
  "MNT-USDC": 5,
  "MNT": 5,
  "MON-USDC": 5,
  "MON": 5,
  "MOODENG-USDC": 3,
  "MOODENG": 3,
  "MORPHO-USDC": 5,
  "MORPHO": 5,
  "MOVE-USDC": 3,
  "MOVE": 3,
  "NEAR-USDC": 10,
  "NEAR": 10,
  "KNEIRO-USDC": 3,
  "KNEIRO": 3,
  "NEO-USDC": 5,
  "NEO": 5,
  "NIFTY-USDC": 20,
  "NIFTY": 20,
  "NIL-USDC": 3,
  "NIL": 3,
  "NOT-USDC": 3,
  "NOT": 3,
  "NXPC-USDC": 3,
  "NXPC": 3,
  "ONDO-USDC": 10,
  "ONDO": 10,
  "OP-USDC": 5,
  "OP": 5,
  "ORDI-USDC": 3,
  "ORDI": 3,
  "OTHERS-USDC": 10,
  "OTHERS": 10,
  "PAXG-USDC": 10,
  "PAXG": 10,
  "PENDLE-USDC": 5,
  "PENDLE": 5,
  "PENGU-USDC": 5,
  "PENGU": 5,
  "PEOPLE-USDC": 5,
  "PEOPLE": 5,
  "KPEPE-USDC": 10,
  "KPEPE": 10,
  "PNUT-USDC": 3,
  "PNUT": 3,
  "POL-USDC": 5,
  "POL": 5,
  "POLYX-USDC": 3,
  "POLYX": 3,
  "POPCAT-USDC": 3,
  "POPCAT": 3,
  "PROVE-USDC": 3,
  "PROVE": 3,
  "PUMP-USDC": 10,
  "PUMP": 10,
  "PURR-USDC": 3,
  "PURR": 3,
  "PYTH-USDC": 5,
  "PYTH": 5,
  "QNT-USDC": 10,
  "QNT": 10,
  "RENDER-USDC": 5,
  "RENDER": 5,
  "RESOLV-USDC": 3,
  "RESOLV": 3,
  "REZ-USDC": 3,
  "REZ": 3,
  "RSR-USDC": 3,
  "RSR": 3,
  "RTX-USDC": 10,
  "RTX": 10,
  "RUNE-USDC": 5,
  "RUNE": 5,
  "S-USDC": 5,
  "S": 5,
  "SAGA-USDC": 3,
  "SAGA": 3,
  "SAND-USDC": 5,
  "SAND": 5,
  "SEI-USDC": 5,
  "SEI": 5,
  "SEMI-USDC": 15,
  "SEMI": 15,
  "KSHIB-USDC": 10,
  "KSHIB": 10,
  "SKR-USDC": 3,
  "SKR": 3,
  "SKY-USDC": 3,
  "SKY": 3,
  "SMALL2000-USDC": 20,
  "SMALL2000": 20,
  "SNX-USDC": 3,
  "SNX": 3,
  "SOL-USDC": 20,
  "SOL": 20,
  "SOPH-USDC": 3,
  "SOPH": 3,
  "SPX-USDC": 5,
  "SPX": 5,
  "STABLE-USDC": 3,
  "STABLE": 3,
  "STBL-USDC": 3,
  "STBL": 3,
  "STRK-USDC": 5,
  "STRK": 5,
  "SUI-USDC": 10,
  "SUI": 10,
  "SUPER-USDC": 3,
  "SUPER": 3,
  "SUSHI-USDC": 3,
  "SUSHI": 3,
  "SYRUP-USDC": 3,
  "SYRUP": 3,
  "TENCENT-USDC": 10,
  "TENCENT": 10,
  "TIA-USDC": 5,
  "TIA": 5,
  "TNSR-USDC": 3,
  "TNSR": 3,
  "TOTAL2-USDC": 20,
  "TOTAL2": 20,
  "TRB-USDC": 3,
  "TRB": 3,
  "TRUMP-USDC": 10,
  "TRUMP": 10,
  "TRX-USDC": 10,
  "TRX": 10,
  "TTF-USDC": 20,
  "TTF": 20,
  "TURBO-USDC": 3,
  "TURBO": 3,
  "UMA-USDC": 3,
  "UMA": 3,
  "UNI-USDC": 10,
  "UNI": 10,
  "URANIUM-USDC": 10,
  "URANIUM": 10,
  "USBOND-USDC": 10,
  "USBOND": 10,
  "USENERGY-USDC": 15,
  "USENERGY": 15,
  "USOIL-USDC": 10,
  "USOIL": 10,
  "USUAL-USDC": 3,
  "USUAL": 3,
  "VINE-USDC": 3,
  "VINE": 3,
  "VIRTUAL-USDC": 5,
  "VIRTUAL": 5,
  "W-USDC": 5,
  "W": 5,
  "WCT-USDC": 3,
  "WCT": 3,
  "WIF-USDC": 5,
  "WIF": 5,
  "WLD-USDC": 10,
  "WLD": 10,
  "WLFI-USDC": 5,
  "WLFI": 5,
  "XAI-USDC": 3,
  "XAI": 3,
  "XIAOMI-USDC": 10,
  "XIAOMI": 10,
  "XLM-USDC": 5,
  "XLM": 5,
  "XMR-USDC": 5,
  "XMR": 5,
  "XPL-USDC": 10,
  "XPL": 10,
  "XRP-USDC": 20,
  "XRP": 20,
  "YGG-USDC": 3,
  "YGG": 3,
  "ZEC-USDC": 10,
  "ZEC": 10,
  "ZEN-USDC": 5,
  "ZEN": 5,
  "ZETA-USDC": 3,
  "ZETA": 3,
  "ZK-USDC": 5,
  "ZK": 5,
  "ZORA-USDC": 3,
  "ZORA": 3,
  "ZRO-USDC": 5,
  "ZRO": 5,
};

export function getMaxLeverageForSymbol(symbol: string, maxLeverageFromMeta?: number): number {
  if (typeof maxLeverageFromMeta === "number" && maxLeverageFromMeta > 0) {
    return maxLeverageFromMeta;
  }
  if (!symbol) return 10;
  const clean = symbol.trim().toUpperCase().replace("-USDC", "").replace("/USDC", "").replace("-SPOT", "").replace("SPOT-", "");
  const norm = (clean.startsWith("K") && ["KPEPE", "KBONK", "KFLOKI", "KSHIB", "KNEIRO", "KLUNC"].includes(clean)) ? clean.substring(1) : clean;
  if (LEVERAGE_MAP[symbol.toUpperCase()]) return LEVERAGE_MAP[symbol.toUpperCase()];
  if (LEVERAGE_MAP[clean]) return LEVERAGE_MAP[clean];
  if (LEVERAGE_MAP[norm]) return LEVERAGE_MAP[norm];
  return 10;
}

export function getPerpLeverageFormatted(symbol: string, maxLeverageFromMeta?: number): string {
  const lev = getMaxLeverageForSymbol(symbol, maxLeverageFromMeta);
  return `${lev}x`;
}

export interface TokenMetadata {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  volume24h: number;
  openInterest?: number; // Perpetuals only
  fundingRate?: number; // Perpetuals only
  nextFundingIn?: string; // Perpetuals only
  high24h: number;
  low24h: number;
  maxLeverage?: number;
  category?: "perps" | "spot" | "stocks" | "commodities" | "indices" | "forex" | "pre_ipo";
  subcategory?: "all" | "ai" | "defi" | "gaming" | "layer 1" | "layer 2" | "memes";
}

export interface Position {
  id: string;
  symbol: string;
  type: "LONG" | "SHORT";
  leverage: number;
  size: number; // in token unit
  entryPrice: number;
  markPrice: number;
  liqPrice: number;
  margin: number;
  unrealizedPnl: number;
  unrealizedPnlPercent: number;
  isSpot?: boolean;
  fees?: number;
  funding?: number;
  status?: "OPEN" | "CLOSED";
  openTime?: string;
  closeTime?: string;
  tpPrice?: number | null;
  slPrice?: number | null;
}

export interface OpenOrder {
  id: string;
  symbol: string;
  type: "LIMIT" | "STOP_MARKET" | "TAKE_PROFIT" | "STOP_LIMIT" | "TAKE_LIMIT" | "SCALE" | "TWAP";
  side: "BUY" | "SELL";
  price: number;
  size: number;
  filled: number;
  status: "OPEN" | "PARTIAL" | "CANCELLED" | "FILLED";
  timestamp: string;
  timestampMs?: number;
  reduceOnly?: boolean;
  timeInForce?: "GTC" | "IOC" | "ALO";
}

export interface TradeHistoryItem {
  id: string;
  symbol: string;
  side: "BUY" | "SELL" | "LONG" | "SHORT";
  price: number;
  size: number;
  value: number;
  fee: number;
  timestamp: string;
  timestampMs?: number;
  entryPrice?: number;
  exitPrice?: number;
  pnl?: number;
  pnlPercent?: number;
  openTime?: string;
  closeTime?: string;
  duration?: string;
  isSpot?: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  type: "info" | "success" | "warning" | "error";
  timestamp: string;
}

export interface LeaderboardTrader {
  rank: number;
  address: string;
  pnlUSD: number;
  roi: number;
  volume30d: number;
}

export interface ReferralStat {
  code: string;
  totalReferees: number;
  totalVolume: number;
  totalEarnings: number;
}

export interface AppState {
  walletConnected: boolean;
  walletAddress: string;
  walletType: "MetaMask" | "Rabby" | "Coinbase" | "WalletConnect" | "Injected" | "ReadOnly" | "Phantom" | null;

  balanceUSDC: number;
  builderFeeApproved: boolean;
  selectedSymbol: string;
  activeTab: ActiveTab;
  currentSubLegalTab?: string;
}

export interface PriceAlert {
  id: string;
  symbol: string;
  targetPrice: number;
  type: "ABOVE" | "BELOW";
  isActive: boolean;
  timestamp: string;
}

export interface UserProfile {
  displayName: string;
  email: string;
  avatarId: number;
  tier: "Standard" | "VIP" | "Pro" | "Institutional";
  antiPhishingCode: string;
}

export interface UserSettings {
  theme: "dark" | "light";
  language: "EN" | "HI" | "ES" | "ZH";
  pushEnabled: boolean;
  emailEnabled: boolean;
  soundEnabled: boolean;
  orderFills: boolean;
  priceAlerts: boolean;
}

export interface AdminActivityLog {
  id: string;
  address: string;
  action: string;
  details: string;
  status: "SUCCESS" | "WARNING" | "FAILED";
  timestamp: string;
}

export interface AdminErrorLog {
  id: string;
  error: string;
  source: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  timestamp: string;
}

export interface SystemAnnouncement {
  id: string;
  message: string;
  severity: "info" | "warning" | "success";
  isActive: boolean;
  timestamp: string;
}

