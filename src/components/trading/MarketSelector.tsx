/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import { Search, Star, X, ChevronDown, Check } from "lucide-react";
import { TokenMetadata, getPerpLeverageFormatted } from "../../types";
import {
  HOME_SPOT_MARKET_ORDER,
  HOME_SPOT_WHITELIST,
} from "../../lib/homeSpotMarkets";
import { usePricesRef } from "../../providers/WebSocketProvider";
import { pickPrice } from "../../lib/priceKeys";

const PRIMARY_MARKET_ORDER = {
  all: [
    "SP500",
    "NDX100",
    "GOLD",
    "SILVER",
    "BTC",
    "NVDA",
    "AAPL",
    "GOOGL",
    "MSFT",
    "AMZN",
    "HYPE",
    "ETH",
    "OIL",
    "META",
    "TSLA",
    "ANTH",
    "SOL",
    "XRP",
    "EUR",
    "JPY",
  ],

  stocks: [
    "NVDA",
    "AAPL",
    "TSLA",
    "ANTH",
    "GOOGL",
    "MSFT",
    "META",
    "AMZN",
    "SPCX",
    "CXMT",
    "UNITREE",
    "MRNA",
    "LITE",
    "MSTR",
    "COIN",
    "CRCL",
    "PLTR",
    "NFLX",
    "AVGO",
    "ORCL",
    "BABA",
    "RIVN",
    "MU",
    "INTC",
    "AMD",
    "CRWV",
    "CBRS",
    "MRVL",
    "IBM",
    "DELL",
    "HOOD",
    "PURRDAT",
    "TSM",
    "GME",
    "LLY",
    "SMSN",
    "SNDK",
    "SKHY",
  ],

  crypto: [
    "BTC",
    "HYPE",
    "ETH",
    "SOL",
    "XRP",
    "BNB",
    "ZEC",
    "SUI",
    "LINK",
    "AAVE",
    "NEAR",
    "XMR",
    "UNI",
    "ONDO",
    "ARB",
    "JUP",
    "GRAM",
    "TRX",
    "LTC",
    "BCH",
    "XLM",
    "HBAR",
    "ADA",
    "AVAX",
    "APT",
    "TAO",
    "ENA",
    "PUMP",
    "MON",
    "WLD",
    "XPL",
    "ZRO",
    "PYTH",
    "WLFI",
    "JTO",
    "LIT",
    "VIRTUAL",
    "VVV",
    "MEGA",
    "PONS",
    "ASTER",
  ],

  commodities: [
    "GOLD",
    "SILVER",
    "PLATINUM",
    "PALLADIUM",
    "COPPER",
    "OIL",
    "BRENTOIL",
    "NATGAS",
    "URNM",
  ],

  forex: [
    "EUR",
    "JPY",
  ],

  indices: [
    "NDX100",
    "SP500",
    "EWY",
    "DRAM",
  ],
} as const;

export const TOP_10_LOGO_SYMBOLS = new Set([
  "BTC", "ETH", "SOL", "HYPE", "BNB", "XRP", "DOGE", "AVAX", "SUI", "LINK"
]);

export function extractBaseSymbol(sym: string): string {
  if (!sym) return "";
  return sym.replace("-PERP", "").replace("-SPOT", "").replace("/USDC", "").toUpperCase();
}

interface MarketSelectorProps {
  tokens: TokenMetadata[];
  selectedSymbol: string;
  onSelectToken: (
    symbol: string,
    mode: "spot" | "perp"
  ) => void;
  onClose: () => void;
  initialCategory?: MainCategory;
}

// First row category IDs - Restricted strictly to PERPETUAL and SPOT markets
export type MainCategory = "perps" | "spot";

// Second row subcategory IDs (for Perps)
export type PerpSubcategory =
  | "all"
  | "crypto"
  | "stocks"
  | "commodities"
  | "forex"
  | "indices"
  | "ai"
  | "defi"
  | "gaming"
  | "layer 1"
  | "layer 2"
  | "memes";

export type SortOption = "default" | "volume_desc" | "symbol_asc" | "symbol_desc";

export const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: "default", label: "Default" },
  { id: "volume_desc", label: "Volume: High → Low" },
  { id: "symbol_asc", label: "A → Z" },
  { id: "symbol_desc", label: "Z → A" },
];

export function getDisplaySymbol(tok: TokenMetadata): string {
  return tok.name || tok.symbol;
}

const CATEGORIES: { id: MainCategory; name: string }[] = [
  { id: "perps", name: "Perpetuals" },
  { id: "spot", name: "Spot" },
];

const SUBCATEGORIES: { id: PerpSubcategory; name: string }[] = [
  { id: "all", name: "All" },
  { id: "crypto", name: "Crypto" },
  { id: "stocks", name: "Stocks" },
  { id: "commodities", name: "Commodities" },
  { id: "forex", name: "Forex" },
  { id: "indices", name: "Indices" },
  { id: "ai", name: "AI" },
  { id: "defi", name: "DeFi" },
  { id: "gaming", name: "Gaming" },
  { id: "layer 1", name: "Layer 1" },
  { id: "layer 2", name: "Layer 2" },
  { id: "memes", name: "Memes" },
];

export function getBaseSymbol(sym: string): string {
  return extractBaseSymbol(sym);
}

export function tokenMatchesSubcategory(tok: TokenMetadata, sub: PerpSubcategory): boolean {
  if (sub === "all") return true;
  const tokenSub = (tok.subcategory || "").toLowerCase().trim();
  return tokenSub === sub.toLowerCase().trim();
}

export function classifyToken(token: TokenMetadata): { category: MainCategory; subcategory: PerpSubcategory } {
  const mainCat: MainCategory = token.category === "spot" ? "spot" : "perps";
  return { category: mainCat, subcategory: (token.subcategory as PerpSubcategory) || "all" };
}

function renderTop10Logo(sym: string, displayBase?: string) {
  const base = (displayBase && TOP_10_LOGO_SYMBOLS.has(displayBase)) ? displayBase : extractBaseSymbol(sym);
  if (!TOP_10_LOGO_SYMBOLS.has(base)) {
    return null;
  }

  switch (base) {
    case "BTC":
      return (
        <div className="w-5 h-5 rounded-full bg-[#f7931a] flex items-center justify-center font-sans font-black text-white text-[10px] select-none shadow shadow-[#f7931a]/20 shrink-0">
          ₿
        </div>
      );
    case "ETH":
      return (
        <div className="w-5 h-5 rounded-full bg-[#627eea] flex items-center justify-center font-sans font-black text-white text-[10px] select-none shadow shadow-[#627eea]/20 shrink-0">
          Ξ
        </div>
      );
    case "SOL":
      return (
        <div className="w-5 h-5 rounded-full bg-[#9945ff] flex items-center justify-center font-sans font-black text-white text-[9px] select-none shadow shadow-[#9945ff]/20 shrink-0">
          S
        </div>
      );
    case "HYPE":
      return (
        <div className="w-5 h-5 rounded-full bg-[#a3e635] flex items-center justify-center font-sans font-black text-[#030610] text-[9px] select-none shadow shadow-[#a3e635]/20 shrink-0">
          H
        </div>
      );
    case "XRP":
      return (
        <div className="w-5 h-5 rounded-full bg-[#23292f] border border-[#00aae4]/50 flex items-center justify-center font-sans font-black text-[#00aae4] text-[9px] select-none shadow shadow-[#00aae4]/20 shrink-0">
          ✕
        </div>
      );
    case "AVAX":
      return (
        <div className="w-5 h-5 rounded-full bg-[#e84142] flex items-center justify-center font-sans font-black text-white text-[9px] select-none shadow shadow-[#e84142]/20 shrink-0">
          A
        </div>
      );
    case "SUI":
      return (
        <div className="w-5 h-5 rounded-full bg-[#4ca2ff] flex items-center justify-center font-sans font-black text-white text-[9px] select-none shadow shadow-[#4ca2ff]/20 shrink-0">
          S
        </div>
      );
    case "ARB":
      return (
        <div className="w-5 h-5 rounded-full bg-[#28a0f0] flex items-center justify-center font-sans font-black text-white text-[9px] select-none shadow shadow-[#28a0f0]/20 shrink-0">
          A
        </div>
      );
    case "OP":
      return (
        <div className="w-5 h-5 rounded-full bg-[#ff0420] flex items-center justify-center font-sans font-black text-white text-[9px] select-none shadow shadow-[#ff0420]/20 shrink-0">
          O
        </div>
      );
    case "ONDO":
      return (
        <div className="w-5 h-5 rounded-full bg-[#1e3a8a] flex items-center justify-center font-sans font-black text-white text-[9px] select-none shadow shadow-[#1e3a8a]/20 shrink-0">
          O
        </div>
      );
    default:
      return null;
  }
}

export default function MarketSelector({
  tokens,
  selectedSymbol,
  onSelectToken,
  onClose,
  initialCategory,
}: MarketSelectorProps) {
  const pricesRef = usePricesRef();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<MainCategory>(
    initialCategory ?? "perps"
  );
  const [activeSubcategory, setActiveSubcategory] = useState<PerpSubcategory>("all");
  const [sortMode, setSortMode] = useState<SortOption>("default");
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialCategory) {
      setActiveCategory(initialCategory);
    }
  }, [initialCategory]);

  const getSourceMarketSymbol = (
    tok: TokenMetadata
  ): string =>
    String(
      tok.displayBaseAsset ||
      tok.sourceCoin ||
      extractBaseSymbol(tok.symbol) ||
      ""
    ).toUpperCase();

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("hl_market_favorites");
      return saved ? JSON.parse(saved) : ["BTC", "ETH", "SOL", "HYPE"];
    } catch {
      return ["BTC", "ETH", "SOL", "HYPE"];
    }
  });
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(event.target as Node)) {
        setIsSortMenuOpen(false);
      }
    };

    if (isSortMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [isSortMenuOpen]);

  useEffect(() => {
    try {
      localStorage.setItem("hl_market_favorites", JSON.stringify(favorites));
    } catch {
      // Ignore storage errors
    }
  }, [favorites]);

  const toggleFavorite = (sym: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  // Combine passed tokens
  const combinedTokens = useMemo(() => {
    return tokens || [];
  }, [tokens]);

  // Dynamic filtering strictly driven by tokens list
  const filteredTokens = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    // 1. Initial Filtering
    const baseFiltered = combinedTokens.filter((tok) => {
      // 1. Favorites filter
      if (showFavoritesOnly && !favorites.includes(tok.symbol)) {
        return false;
      }

      // 2. Search query filter
      if (q) {
        const matchSymbol = tok.symbol.toLowerCase().includes(q);
        const matchName = (tok.name || "").toLowerCase().includes(q);
        if (!matchSymbol && !matchName) {
          return false;
        }
      }

      // 3. Category filter (Strictly PERPS vs SPOT)
      const sourceMarketSymbol =
        getSourceMarketSymbol(tok);

      if (activeCategory === "spot") {
        const isHomeSpotAsset =
          (
            tok.hasSpot === true ||
            tok.isSpotOnly === true
          ) &&
          HOME_SPOT_WHITELIST.has(
            sourceMarketSymbol
          );

        if (!isHomeSpotAsset) {
          return false;
        }
      } else {
        if (
          tok.isSpotOnly === true ||
          tok.category === "spot"
        ) {
          return false;
        }
      }

      // 4. Subcategory filter (For PERPS tab)
      if (activeCategory === "perps" && activeSubcategory !== "all") {
        if (!tokenMatchesSubcategory(tok, activeSubcategory)) {
          return false;
        }
      }

      return true;
    });

    // 2. Sorting based on selected sortMode (Non-mutating copy)
    return [...baseFiltered].sort((a, b) => {
      if (
        activeCategory === "spot" &&
        sortMode === "default"
      ) {
        const rankMap = new Map(
          HOME_SPOT_MARKET_ORDER.map(
            (symbol, index) => [
              symbol.toUpperCase(),
              index,
            ]
          )
        );

        const aSymbol =
          getSourceMarketSymbol(a);

        const bSymbol =
          getSourceMarketSymbol(b);

        const aRank =
          rankMap.get(aSymbol) ??
          Number.MAX_SAFE_INTEGER;

        const bRank =
          rankMap.get(bSymbol) ??
          Number.MAX_SAFE_INTEGER;

        if (aRank !== bRank) {
          return aRank - bRank;
        }

        return aSymbol.localeCompare(bSymbol);
      }

      if (
        activeCategory === "perps" &&
        sortMode === "default"
      ) {
        let orderList: readonly string[] | undefined = undefined;
        if (activeSubcategory === "all") orderList = PRIMARY_MARKET_ORDER.all;
        else if (activeSubcategory === "crypto") orderList = PRIMARY_MARKET_ORDER.crypto;
        else if (activeSubcategory === "stocks") orderList = PRIMARY_MARKET_ORDER.stocks;
        else if (activeSubcategory === "commodities") orderList = PRIMARY_MARKET_ORDER.commodities;
        else if (activeSubcategory === "forex") orderList = PRIMARY_MARKET_ORDER.forex;
        else if (activeSubcategory === "indices") orderList = PRIMARY_MARKET_ORDER.indices;

        if (orderList) {
          const rankMap = new Map(
            orderList.map((symbol, index) => [symbol.toUpperCase(), index])
          );

          const aSym = String(a.symbol || "").toUpperCase();
          const bSym = String(b.symbol || "").toUpperCase();

          const aRank = rankMap.get(aSym) ?? Number.MAX_SAFE_INTEGER;
          const bRank = rankMap.get(bSym) ?? Number.MAX_SAFE_INTEGER;

          if (aRank !== bRank) {
            return aRank - bRank;
          }

          if (aRank === Number.MAX_SAFE_INTEGER && bRank === Number.MAX_SAFE_INTEGER) {
            return aSym.localeCompare(bSym);
          }
        }
      }

      if (sortMode === "volume_desc") {
        const getVol = (tok: TokenMetadata): number | null => {
          if (activeCategory === "spot") {
            if (tok.spotCtx?.dayNtlVlm !== undefined && tok.spotCtx.dayNtlVlm !== null) {
              const parsed = parseFloat(String(tok.spotCtx.dayNtlVlm));
              if (Number.isFinite(parsed) && !isNaN(parsed) && parsed >= 0) return parsed;
            }
            return null;
          }
          const v = tok.volume24h;
          if (typeof v === "number" && !isNaN(v) && v >= 0) return v;
          return null;
        };

        const volA = getVol(a);
        const volB = getVol(b);

        if (volA !== null && volB !== null) {
          if (volB !== volA) return volB - volA;
        } else if (volA !== null && volB === null) {
          return -1;
        } else if (volA === null && volB !== null) {
          return 1;
        }
        return a.symbol.localeCompare(b.symbol);
      }

      if (sortMode === "symbol_asc") {
        const symA = getDisplaySymbol(a).toUpperCase();
        const symB = getDisplaySymbol(b).toUpperCase();
        const cmp = symA.localeCompare(symB);
        if (cmp !== 0) return cmp;
        return a.symbol.localeCompare(b.symbol);
      }

      if (sortMode === "symbol_desc") {
        const symA = getDisplaySymbol(a).toUpperCase();
        const symB = getDisplaySymbol(b).toUpperCase();
        const cmp = symB.localeCompare(symA);
        if (cmp !== 0) return cmp;
        return a.symbol.localeCompare(b.symbol);
      }

      if (activeCategory === "spot") {
        const getSpotVol = (tok: TokenMetadata): number | null => {
          if (tok.spotCtx?.dayNtlVlm !== undefined && tok.spotCtx.dayNtlVlm !== null) {
            const parsed = parseFloat(String(tok.spotCtx.dayNtlVlm));
            if (Number.isFinite(parsed) && !isNaN(parsed) && parsed >= 0) return parsed;
          }
          return null;
        };
        const volA = getSpotVol(a);
        const volB = getSpotVol(b);
        if (volA !== null && volB !== null) {
          if (volB !== volA) return volB - volA;
        } else if (volA !== null && volB === null) {
          return -1;
        } else if (volA === null && volB !== null) {
          return 1;
        }
        return a.symbol.localeCompare(b.symbol);
      }

      return (b.volume24h ?? 0) - (a.volume24h ?? 0);
    });
  }, [combinedTokens, searchQuery, activeCategory, activeSubcategory, showFavoritesOnly, favorites, sortMode]);

  const formatVolume = (vol: number | undefined | null) => {
    if (vol === undefined || vol === null || isNaN(vol) || vol < 0) return "--";
    if (vol === 0) return "$0";
    if (vol >= 1000000000) return `${(vol / 1000000000).toFixed(1)}B`;
    if (vol >= 1000000) return `${(vol / 1000000).toFixed(1)}M`;
    if (vol >= 1000) return `${(vol / 1000).toFixed(1)}K`;
    return `$${vol.toFixed(0)}`;
  };

  return (
    <div className="flex flex-col gap-2.5 max-w-full">
      {/* Search Header and Favorites Toggle */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-brand-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search market (e.g. BTC, ETH...)"
            className="w-full bg-brand-surface border border-brand-border rounded-xl pl-8 pr-7 py-1.5 text-[11px] font-medium text-brand-text placeholder:text-brand-muted focus:outline-none focus:ring-1 focus:ring-cyan-500/50 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-muted hover:text-brand-text text-xs cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
          className={`p-1.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center ${
            showFavoritesOnly
              ? "bg-amber-400/15 border-amber-400/40 text-amber-400"
              : "bg-brand-surface border-brand-border text-brand-muted hover:text-brand-text"
          }`}
          title="Toggle Favorites Only"
        >
          <Star className={`w-4 h-4 ${showFavoritesOnly ? "fill-amber-400 text-amber-400" : ""}`} />
        </button>
      </div>

      {/* Row 1: Main Category selector (Strictly Perps & Spot) */}
      <div className="flex items-center gap-4 overflow-x-auto whitespace-nowrap scrollbar-none border-b border-brand-border/40 pb-1.5 px-1">
        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setActiveCategory(cat.id);
                setActiveSubcategory("all");
              }}
              className={`relative pb-1 text-xs sm:text-sm font-bold tracking-tight transition-colors cursor-pointer select-none ${
                isActive ? "text-brand-text font-extrabold" : "text-brand-sub hover:text-brand-text"
              }`}
            >
              {cat.name}
              {isActive && (
                <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#ff5c4c] rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* Row 2: Perps Subcategory selector (ONLY visible for PERPS tab) */}
      {activeCategory === "perps" && (
        <div className="flex items-center gap-x-3 overflow-x-auto whitespace-nowrap scrollbar-none py-1 px-1 border-b border-brand-border/30 animate-in fade-in slide-in-from-top-1 duration-100">
          {SUBCATEGORIES.map((sub) => {
            const isActive = activeSubcategory === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setActiveSubcategory(sub.id)}
                className={`relative pb-1 text-[10.5px] font-bold tracking-tight transition-colors cursor-pointer select-none ${
                  isActive ? "text-brand-text" : "text-brand-muted hover:text-brand-text"
                }`}
              >
                {sub.name}
                {isActive && (
                  <div className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#ff5c4c] rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Market table header */}
      <div className="grid grid-cols-12 text-[8px] font-black tracking-wider text-brand-muted uppercase px-1 border-b border-brand-border/40 pb-1 mt-0.5 relative select-none">
        <div className="col-span-6 text-left relative" ref={sortMenuRef}>
          <button
            type="button"
            onClick={() => setIsSortMenuOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 hover:text-brand-text transition-colors cursor-pointer"
            title="Sort options"
          >
            <span className={sortMode !== "default" ? "text-cyan-400 font-black" : ""}>
              Symbol
            </span>
            <ChevronDown
              className={`w-2.5 h-2.5 transition-transform duration-150 ${
                isSortMenuOpen ? "rotate-180 text-brand-text" : "text-brand-muted"
              } ${sortMode !== "default" ? "text-cyan-400" : ""}`}
            />
          </button>

          {/* Sort Dropdown Menu attached strictly to SYMBOL header */}
          {isSortMenuOpen && (
            <div className="absolute left-0 top-full mt-1 w-44 bg-brand-surface border border-brand-border rounded-xl shadow-2xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100 backdrop-blur-md">
              <div className="px-2.5 py-1 text-[8.5px] font-bold text-brand-muted uppercase tracking-wider border-b border-brand-border/30">
                Sort By
              </div>
              {SORT_OPTIONS.map((opt) => {
                const isSelected = sortMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSortMode(opt.id);
                      setIsSortMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-medium text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-cyan-500/15 text-cyan-400 font-semibold"
                        : "text-brand-sub hover:bg-brand-overlay-normal hover:text-brand-text"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <Check className="w-3 h-3 text-cyan-400 shrink-0 ml-1" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="col-span-3 text-right">Last Price</div>
        <div className="col-span-3 text-right">24h Vol</div>
      </div>

      {/* Filtered Token List */}
      <div className="max-h-[260px] overflow-y-auto space-y-0.5 scrollbar-thin pr-0.5">
        {filteredTokens.length === 0 ? (
          <div className="py-12 text-center text-brand-muted text-[10px] font-mono">
            No live markets available in this section.
          </div>
        ) : (
          filteredTokens.map((tok) => {
            const isFavorite = favorites.includes(tok.symbol);
            const isCurrent = tok.symbol === selectedSymbol;
            const isSpot =
              activeCategory === "spot";
            const spotVolNumber =
              isSpot && tok.spotCtx?.dayNtlVlm !== undefined && tok.spotCtx.dayNtlVlm !== null
                ? parseFloat(String(tok.spotCtx.dayNtlVlm))
                : null;
            const effectiveVol =
              isSpot
                ? (spotVolNumber !== null && Number.isFinite(spotVolNumber) && spotVolNumber >= 0 ? spotVolNumber : null)
                : tok.volume24h;
            const formattedVol = formatVolume(effectiveVol);
            const coinIcon = renderTop10Logo(tok.symbol);

            if (!isSpot) {
              const leverage = getPerpLeverageFormatted(tok.symbol, tok.maxLeverage);
              const displayTicker = tok.name || tok.symbol;

              const livePriceRaw = pickPrice(pricesRef.current, {
                coin: tok.sourceCoin,
                symbol: tok.symbol,
                isHip3: String(tok.sourceCoin || "").includes(":"),
              });
              const parsedLivePrice =
                livePriceRaw !== undefined && livePriceRaw !== null
                  ? parseFloat(String(livePriceRaw))
                  : NaN;
              const displayPrice =
                typeof parsedLivePrice === "number" &&
                Number.isFinite(parsedLivePrice) &&
                parsedLivePrice > 0
                  ? parsedLivePrice
                  : typeof tok.price === "number" &&
                    Number.isFinite(tok.price) &&
                    tok.price > 0
                  ? tok.price
                  : null;

              return (
                <div
                  key={tok.symbol}
                  onClick={() => {
                    onSelectToken(
                      tok.symbol,
                      (activeCategory as string) === "spot"
                        ? "spot"
                        : "perp"
                    );
                    onClose();
                  }}
                  className={`grid grid-cols-12 items-center px-1.5 py-1.5 rounded-lg transition-all cursor-pointer group text-left ${
                    isCurrent
                      ? "bg-cyan-500/10 border border-cyan-500/20 text-brand-text font-semibold"
                      : "hover:bg-brand-overlay-normal border border-transparent text-brand-sub hover:text-brand-text"
                  }`}
                >
                  <div className="col-span-6 flex items-center gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => toggleFavorite(tok.symbol, e)}
                      className={`p-0.5 rounded hover:bg-brand-overlay-normal transition-colors cursor-pointer shrink-0 ${
                        isFavorite ? "text-amber-400" : "text-brand-muted group-hover:text-brand-text"
                      }`}
                    >
                      <Star className={`w-3 h-3 ${isFavorite ? "fill-amber-400" : ""}`} />
                    </button>

                    {coinIcon && (
                      <div className="shrink-0">
                        {coinIcon}
                      </div>
                    )}

                    <div className="flex flex-col min-w-0 ml-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-bold tracking-tight leading-snug text-brand-text whitespace-nowrap uppercase">
                          {displayTicker}
                        </span>
                      </div>
                      <span className="text-[9px] font-mono text-cyan-500 dark:text-cyan-400 font-medium leading-none mt-0.5">
                        {leverage} Perp
                      </span>
                    </div>
                  </div>

                  <div className="col-span-3 text-right font-mono text-[10px] font-bold text-brand-text">
                    {displayPrice !== null
                      ? `${displayPrice.toLocaleString(undefined, { minimumFractionDigits: displayPrice < 1 ? 4 : (displayPrice >= 1000 ? 0 : 2) })}`
                      : "--"}
                  </div>

                  <div className="col-span-3 text-right font-mono text-[9px] text-brand-muted font-medium">
                    {formattedVol}
                  </div>
                </div>
              );
            }

            // SPOT Market Item
            return (
              <div
                key={tok.symbol}
                onClick={() => {
                  onSelectToken(
                    tok.symbol,
                    activeCategory === "spot"
                      ? "spot"
                      : "perp"
                  );
                  onClose();
                }}
                className={`grid grid-cols-12 items-center px-1.5 py-1.5 rounded-lg transition-all cursor-pointer group text-left ${
                  isCurrent
                    ? "bg-cyan-500/10 border border-cyan-500/20 text-brand-text font-semibold"
                    : "hover:bg-brand-overlay-normal border border-transparent text-brand-sub hover:text-brand-text"
                }`}
              >
                <div className="col-span-6 flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={(e) => toggleFavorite(tok.symbol, e)}
                    className={`p-0.5 rounded hover:bg-brand-overlay-normal transition-colors cursor-pointer shrink-0 ${
                      isFavorite ? "text-amber-400" : "text-brand-muted group-hover:text-brand-text"
                    }`}
                  >
                    <Star className={`w-3 h-3 ${isFavorite ? "fill-amber-400" : ""}`} />
                  </button>

                  {coinIcon && (
                    <div className="shrink-0">
                      {coinIcon}
                    </div>
                  )}

                  <div className="flex flex-col min-w-0 ml-0.5">
                    <span className="text-[11px] font-bold tracking-tight leading-snug text-brand-text whitespace-nowrap uppercase">
                      {tok.name || tok.symbol}
                    </span>
                    <div className="flex items-center gap-1 mt-0.5 min-w-0">
                      <span className="text-[8px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1 py-0.2 rounded w-fit leading-none shrink-0">
                        Spot
                      </span>
                    </div>
                  </div>
                </div>

                <div className="col-span-3 text-right font-mono text-[10px] font-bold text-brand-text">
                  {(() => {
                    const spotKey = tok.spotSymbol;
                    const livePriceRaw = spotKey
                      ? pickPrice(pricesRef.current, {
                          coin: spotKey,
                          symbol: spotKey,
                        })
                      : undefined;
                    const parsedLivePrice =
                      livePriceRaw !== undefined && livePriceRaw !== null
                        ? parseFloat(String(livePriceRaw))
                        : NaN;
                    const spotMark =
                      tok.spotCtx?.markPx !== undefined && tok.spotCtx.markPx !== null
                        ? parseFloat(String(tok.spotCtx.markPx))
                        : null;
                    const displayPrice =
                      typeof parsedLivePrice === "number" &&
                      Number.isFinite(parsedLivePrice) &&
                      parsedLivePrice > 0
                        ? parsedLivePrice
                        : spotMark !== null && Number.isFinite(spotMark) && spotMark > 0
                        ? spotMark
                        : null;
                    return displayPrice !== null
                      ? `${displayPrice.toLocaleString(undefined, { minimumFractionDigits: displayPrice < 1 ? 4 : (displayPrice >= 1000 ? 0 : 2) })}`
                      : "--";
                  })()}
                </div>

                <div className="col-span-3 text-right font-mono text-[9px] text-brand-muted font-medium">
                  {formattedVol}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
