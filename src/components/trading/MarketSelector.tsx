/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import { Search, Star, X, Loader2, ChevronDown, Check } from "lucide-react";
import { TokenMetadata, getPerpLeverageFormatted } from "../../types";
import {
  MarketRegistryService,
  MarketMetadata,
  TOP_10_LOGO_SYMBOLS,
  extractBaseSymbol,
} from "../../lib/exchange/MarketRegistry";
import { MarketDataManager } from "../../lib/exchange/MarketDataManager";

interface MarketSelectorProps {
  tokens: TokenMetadata[];
  selectedSymbol: string;
  onSelectToken: (symbol: string) => void;
  onClose: () => void;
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

export function getDisplaySymbol(tok: TokenMetadata, meta: MarketMetadata): string {
  if (meta.isSpot || meta.marketType === "SPOT") {
    return meta.displayName || tok.name || tok.symbol;
  }
  if (meta.dex && meta.dex !== "default") {
    return meta.baseAsset || tok.symbol;
  }
  return meta.displayName?.replace("-USDC", "").replace("-", " ") || tok.symbol;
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

export function tokenMatchesSubcategory(sym: string, sub: PerpSubcategory): boolean {
  if (sub === "all") return true;
  const meta = MarketRegistryService.getMarket(sym);
  const cat = (meta.category || "").toUpperCase().trim();
  const mType = (meta.marketType || "").toUpperCase().trim();

  if (sub === "crypto") {
    return (
      cat !== "STOCKS" &&
      cat !== "COMMODITIES" &&
      cat !== "FOREX" &&
      cat !== "INDICES" &&
      mType !== "STOCKS" &&
      mType !== "COMMODITIES" &&
      mType !== "FOREX" &&
      mType !== "INDICES"
    );
  }
  if (sub === "stocks") {
    return cat === "STOCKS" || mType === "STOCKS";
  }
  if (sub === "commodities") {
    return cat === "COMMODITIES" || mType === "COMMODITIES";
  }
  if (sub === "forex") {
    return cat === "FOREX" || mType === "FOREX";
  }
  if (sub === "indices") {
    return cat === "INDICES" || mType === "INDICES";
  }
  const normalizedSub = sub.replace(/\s+/g, "").toUpperCase();
  const normalizedMetaCat = cat.replace(/\s+/g, "").toUpperCase();
  return normalizedMetaCat === normalizedSub;
}

export function classifyToken(token: TokenMetadata): { category: MainCategory; subcategory: PerpSubcategory } {
  const meta = MarketRegistryService.getMarket(token.symbol);
  const isSpot = meta.isSpot || meta.marketType === "SPOT";
  const mainCat: MainCategory = isSpot ? "spot" : "perps";

  let perpSub: PerpSubcategory = "all";
  if (!isSpot) {
    const cat = (meta.category || "").toUpperCase().trim();
    switch (cat) {
      case "STOCKS": perpSub = "stocks"; break;
      case "COMMODITIES": perpSub = "commodities"; break;
      case "FOREX": perpSub = "forex"; break;
      case "INDICES": perpSub = "indices"; break;
      case "AI": perpSub = "ai"; break;
      case "DEFI": perpSub = "defi"; break;
      case "GAMING": perpSub = "gaming"; break;
      case "LAYER1": perpSub = "layer 1"; break;
      case "LAYER2": perpSub = "layer 2"; break;
      case "MEMES": perpSub = "memes"; break;
      default: perpSub = "crypto"; break;
    }
  }

  return { category: mainCat, subcategory: perpSub };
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
}: MarketSelectorProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<MainCategory>("perps");
  const [activeSubcategory, setActiveSubcategory] = useState<PerpSubcategory>("all");
  const [sortMode, setSortMode] = useState<SortOption>("default");
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement>(null);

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

  const isRegistryReady = MarketRegistryService.isReady();

  // Combine passed tokens with Central Dynamic Market Registry
  const combinedTokens = useMemo(() => {
    if (!isRegistryReady) {
      return [];
    }
    const map = new Map<string, TokenMetadata>();
    const seenSpotPairIndices = new Set<number>();

    // 1. Load active props tokens from live REST API
    (tokens || []).forEach((t) => {
      if (t && t.symbol) {
        const meta = MarketRegistryService.getMarket(t.symbol);
        if (meta.marketType === "SPOT") {
          const spotMeta = MarketRegistryService.getSpotMarket(t.symbol);
          if (spotMeta) {
            if (seenSpotPairIndices.has(spotMeta.pairIndex)) {
              return; // skip duplicate alias
            }
            seenSpotPairIndices.add(spotMeta.pairIndex);
            map.set(spotMeta.symbol.toUpperCase(), {
              ...t,
              symbol: spotMeta.symbol,
              name: spotMeta.displayName,
              category: "spot",
              fullName: spotMeta.fullName || undefined,
              displayBaseAsset: spotMeta.displayBaseAsset,
            });
            return;
          }
        }
        map.set(t.symbol.toUpperCase(), {
          ...t,
          fullName: meta.fullName || undefined,
          displayBaseAsset: meta.displayBaseAsset,
        });
      }
    });

    // 2. Hydrate missing markets directly from live MarketRegistry Service
    const registryMarkets = MarketRegistryService.getAllMarkets();
    registryMarkets.forEach((m) => {
      if (m.marketType === "SPOT") {
        const spotMeta = MarketRegistryService.getSpotMarket(m.symbol);
        if (spotMeta) {
          if (seenSpotPairIndices.has(spotMeta.pairIndex)) {
            return; // skip duplicate alias
          }
          seenSpotPairIndices.add(spotMeta.pairIndex);
        }
      }
      const upperSym = m.symbol.toUpperCase();
      if (!map.has(upperSym)) {
        const livePx = MarketDataManager.getPrice(m.symbol) || 0;
        map.set(upperSym, {
          symbol: m.symbol,
          name: m.displayName,
          price: livePx,
          change24h: 0,
          volume24h: m.dayNtlVlm !== undefined ? m.dayNtlVlm : (undefined as any),
          high24h: livePx,
          low24h: livePx,
          maxLeverage: m.maxLeverage || 50,
          category: m.marketType === "SPOT" ? "spot" : "perps",
          subcategory: m.category ? (m.category.toLowerCase() as any) : "all",
          fullName: m.fullName || undefined,
          displayBaseAsset: m.displayBaseAsset,
        });
      }
    });

    return Array.from(map.values());
  }, [tokens, isRegistryReady]);

  // Dynamic filtering strictly driven by MarketRegistryService
  const filteredTokens = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const seenSpotPairIndicesInFilter = new Set<number>();

    // 1. Initial Filtering
    const baseFiltered = combinedTokens.filter((tok) => {
      const meta: MarketMetadata = MarketRegistryService.getMarket(tok.symbol);

      if (!meta.enabled) {
        return false;
      }

      // Canonical deduplication for Spot
      if (meta.marketType === "SPOT") {
        const spotMeta = MarketRegistryService.getSpotMarket(tok.symbol);
        if (spotMeta) {
          if (seenSpotPairIndicesInFilter.has(spotMeta.pairIndex)) {
            return false;
          }
          seenSpotPairIndicesInFilter.add(spotMeta.pairIndex);
        }
      }

      // 1. Favorites filter
      if (showFavoritesOnly && !favorites.includes(tok.symbol) && !favorites.includes(meta.baseAsset)) {
        return false;
      }

      // 2. Search query filter (matches symbol, displayName, baseAsset, displayBaseAsset, fullName, coinIdentifier, dex)
      if (q) {
        const matchSymbol = tok.symbol.toLowerCase().includes(q);
        const matchDisplay = meta.displayName.toLowerCase().includes(q);
        const matchBase = meta.baseAsset.toLowerCase().includes(q);
        const matchDisplayBase = meta.displayBaseAsset ? meta.displayBaseAsset.toLowerCase().includes(q) : false;
        const matchFullName = meta.fullName ? meta.fullName.toLowerCase().includes(q) : false;
        const matchCoinId = meta.coinIdentifier ? meta.coinIdentifier.toLowerCase().includes(q) : false;
        const matchDex = meta.dex ? meta.dex.toLowerCase().includes(q) : false;
        const matchDexFull = meta.dexFullName ? meta.dexFullName.toLowerCase().includes(q) : false;
        if (!matchSymbol && !matchDisplay && !matchBase && !matchDisplayBase && !matchFullName && !matchCoinId && !matchDex && !matchDexFull) {
          return false;
        }
      }

      // 3. Category filter (Strictly PERPS vs SPOT)
      const isSpotMarket = meta.isSpot || meta.marketType === "SPOT";
      if (activeCategory === "spot") {
        if (!isSpotMarket) return false;
      } else {
        if (isSpotMarket) return false;
      }

      // 4. Subcategory filter (For PERPS tab)
      if (activeCategory === "perps" && activeSubcategory !== "all") {
        if (!tokenMatchesSubcategory(tok.symbol, activeSubcategory)) {
          return false;
        }
      }

      return true;
    });

    // 2. User-Facing Preferred Listing Deduplication for Stocks subcategory
    let processedTokens = baseFiltered;
    if (activeCategory === "perps" && activeSubcategory === "stocks") {
      const byBaseAsset = new Map<string, TokenMetadata[]>();
      for (const tok of baseFiltered) {
        const meta = MarketRegistryService.getMarket(tok.symbol);
        const baseKey = (meta.baseAsset || tok.symbol).toUpperCase().trim();
        if (!byBaseAsset.has(baseKey)) {
          byBaseAsset.set(baseKey, []);
        }
        byBaseAsset.get(baseKey)!.push(tok);
      }

      processedTokens = [];
      for (const [, candidates] of byBaseAsset.entries()) {
        if (candidates.length === 1) {
          processedTokens.push(candidates[0]);
        } else {
          // Select highest volume listing; fallback to lowest wireAssetId / stable ordering
          const sorted = [...candidates].sort((a, b) => {
            const volA = typeof a.volume24h === "number" && !isNaN(a.volume24h) ? a.volume24h : 0;
            const volB = typeof b.volume24h === "number" && !isNaN(b.volume24h) ? b.volume24h : 0;
            if (volB !== volA) return volB - volA;
            const metaA = MarketRegistryService.getMarket(a.symbol);
            const metaB = MarketRegistryService.getMarket(b.symbol);
            return (metaA.wireAssetId || 0) - (metaB.wireAssetId || 0);
          });
          processedTokens.push(sorted[0]);
        }
      }
    }

    // 3. Sorting based on selected sortMode (Non-mutating copy)
    return [...processedTokens].sort((a, b) => {
      const metaA = MarketRegistryService.getMarket(a.symbol);
      const metaB = MarketRegistryService.getMarket(b.symbol);

      if (sortMode === "volume_desc") {
        const getVol = (tok: TokenMetadata): number | null => {
          const v = tok.volume24h;
          if (typeof v === "number" && !isNaN(v)) return v;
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
        // Stable deterministic tie-breaker for equal or missing volume
        return (metaA.wireAssetId || 0) - (metaB.wireAssetId || 0) || a.symbol.localeCompare(b.symbol);
      }

      if (sortMode === "symbol_asc") {
        const symA = getDisplaySymbol(a, metaA).toUpperCase();
        const symB = getDisplaySymbol(b, metaB).toUpperCase();
        const cmp = symA.localeCompare(symB);
        if (cmp !== 0) return cmp;
        return a.symbol.localeCompare(b.symbol);
      }

      if (sortMode === "symbol_desc") {
        const symA = getDisplaySymbol(a, metaA).toUpperCase();
        const symB = getDisplaySymbol(b, metaB).toUpperCase();
        const cmp = symB.localeCompare(symA);
        if (cmp !== 0) return cmp;
        return b.symbol.localeCompare(a.symbol);
      }

      // Default sorting:
      // A. Default / Core Hyperliquid DEX first, Builder DEXs second
      const isDefaultA = !metaA.dex || metaA.dex === "default" || metaA.dexIndex === 0;
      const isDefaultB = !metaB.dex || metaB.dex === "default" || metaB.dexIndex === 0;

      if (isDefaultA && !isDefaultB) return -1;
      if (!isDefaultA && isDefaultB) return 1;

      // Within each DEX group:
      if (metaA.logo && !metaB.logo) return -1;
      if (!metaA.logo && metaB.logo) return 1;

      if (metaA.priority !== metaB.priority) {
        return metaA.priority - metaB.priority;
      }

      return (b.volume24h || 0) - (a.volume24h || 0);
    });
  }, [combinedTokens, searchQuery, activeCategory, activeSubcategory, showFavoritesOnly, favorites, sortMode]);

  const formatVolume = (vol: number | undefined | null) => {
    if (vol === undefined || vol === null || isNaN(vol) || vol < 0) return "--";
    if (vol === 0) return "$0";
    if (vol >= 1000000000) return `$${(vol / 1000000000).toFixed(1)}B`;
    if (vol >= 1000000) return `$${(vol / 1000000).toFixed(1)}M`;
    if (vol >= 1000) return `$${(vol / 1000).toFixed(1)}K`;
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

      {/* Registry Loading State Banner */}
      {!isRegistryReady && (
        <div className="flex items-center justify-center gap-2 py-3 px-2 bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-indigo-400 text-xs font-mono">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading Live Market Registry...</span>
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
            {isRegistryReady ? "No live markets available in this section." : "Initializing live markets..."}
          </div>
        ) : (
          filteredTokens.map((tok) => {
            const meta = MarketRegistryService.getMarket(tok.symbol);
            const isFavorite = favorites.includes(tok.symbol) || favorites.includes(meta.baseAsset);
            const isCurrent = tok.symbol === selectedSymbol;
            const formattedVol = formatVolume(tok.volume24h);

            const coinIcon = meta.logo ? renderTop10Logo(tok.symbol, meta.displayBaseAsset) : null;
            const fullName = meta.displayName;

            if (!meta.isSpot) {
              const leverage = getPerpLeverageFormatted(tok.symbol, tok.maxLeverage || meta.maxLeverage);
              const isBuilderDex = !!(meta.dex && meta.dex !== "default");
              const displayTicker = isBuilderDex ? meta.baseAsset : meta.displayName.replace("-USDC", "").replace("-", " ");
              const dexBadge = isBuilderDex ? (meta.dexFullName || meta.dex.toUpperCase()) : null;

              return (
                <div
                  key={tok.symbol}
                  onClick={() => {
                    onSelectToken(tok.symbol);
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
                        {dexBadge && (
                          <span className="text-[7.5px] font-extrabold uppercase px-1 py-0.2 rounded bg-purple-500/15 text-purple-400 border border-purple-500/25 shrink-0">
                            {dexBadge}
                          </span>
                        )}
                      </div>
                      <span className="text-[9px] font-mono text-cyan-500 dark:text-cyan-400 font-medium leading-none mt-0.5">
                        {leverage} Perp
                      </span>
                    </div>
                  </div>

                  <div className="col-span-3 text-right font-mono text-[10px] font-bold text-brand-text">
                    {tok.price > 0
                      ? `$${tok.price.toLocaleString(undefined, { minimumFractionDigits: tok.price < 1 ? 4 : (tok.price >= 1000 ? 0 : 2) })}`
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
                  onSelectToken(tok.symbol);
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
                      {fullName}
                    </span>
                    <div className="flex items-center gap-1 mt-0.5 min-w-0">
                      <span className="text-[8px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1 py-0.2 rounded w-fit leading-none shrink-0">
                        Spot
                      </span>
                      {meta.fullName && (
                        <span className="text-[8.5px] text-brand-muted truncate max-w-[110px] sm:max-w-[150px]" title={meta.fullName}>
                          {meta.fullName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="col-span-3 text-right font-mono text-[10px] font-bold text-brand-text">
                  {tok.price > 0
                    ? `$${tok.price.toLocaleString(undefined, { minimumFractionDigits: tok.price < 1 ? 4 : 2 })}`
                    : "--"}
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
