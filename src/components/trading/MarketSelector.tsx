/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { Search, Star, X, Loader2 } from "lucide-react";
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
export type PerpSubcategory = "all" | "ai" | "defi" | "gaming" | "layer 1" | "layer 2" | "memes";

const CATEGORIES: { id: MainCategory; name: string }[] = [
  { id: "perps", name: "Perpetuals" },
  { id: "spot", name: "Spot" },
];

const SUBCATEGORIES: { id: PerpSubcategory; name: string }[] = [
  { id: "all", name: "All" },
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
  const normalizedSub = sub.replace(" ", "").toUpperCase();
  const normalizedMetaCat = meta.category.replace(" ", "").toUpperCase();
  return normalizedMetaCat === normalizedSub;
}

export function classifyToken(token: TokenMetadata): { category: MainCategory; subcategory: PerpSubcategory } {
  const meta = MarketRegistryService.getMarket(token.symbol);
  const mainCat = meta.marketType === "SPOT" ? "spot" : "perps";

  let perpSub: PerpSubcategory = "all";
  if (meta.marketType === "PERPS") {
    switch (meta.category) {
      case "AI": perpSub = "ai"; break;
      case "DEFI": perpSub = "defi"; break;
      case "GAMING": perpSub = "gaming"; break;
      case "LAYER1": perpSub = "layer 1"; break;
      case "LAYER2": perpSub = "layer 2"; break;
      case "MEMES": perpSub = "memes"; break;
      default: perpSub = "all"; break;
    }
  }

  return { category: mainCat, subcategory: perpSub };
}

function renderTop10Logo(sym: string) {
  const base = extractBaseSymbol(sym);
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

    // 1. Load active props tokens from live REST API
    (tokens || []).forEach((t) => {
      if (t && t.symbol) {
        map.set(t.symbol.toUpperCase(), t);
      }
    });

    // 2. Hydrate missing markets directly from live MarketRegistry Service (No fake/static assets)
    const registryMarkets = MarketRegistryService.getAllMarkets();
    registryMarkets.forEach((m) => {
      const upperSym = m.symbol.toUpperCase();
      if (!map.has(upperSym)) {
        const livePx = MarketDataManager.getPrice(m.symbol) || 0;
        map.set(upperSym, {
          symbol: m.symbol,
          name: m.displayName,
          price: livePx,
          change24h: 0,
          volume24h: 0,
          high24h: livePx,
          low24h: livePx,
          maxLeverage: m.maxLeverage || 50,
          category: m.marketType === "SPOT" ? "spot" : "perps",
          subcategory: m.category ? (m.category.toLowerCase() as any) : "all",
        });
      }
    });

    return Array.from(map.values());
  }, [tokens, isRegistryReady]);

  // Dynamic filtering strictly driven by MarketRegistryService
  const filteredTokens = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return combinedTokens.filter((tok) => {
      const meta: MarketMetadata = MarketRegistryService.getMarket(tok.symbol);

      if (!meta.enabled) {
        return false;
      }

      // 1. Favorites filter
      if (showFavoritesOnly && !favorites.includes(tok.symbol) && !favorites.includes(meta.baseAsset)) {
        return false;
      }

      // 2. Search query filter
      if (q) {
        const matchSymbol = tok.symbol.toLowerCase().includes(q);
        const matchDisplay = meta.displayName.toLowerCase().includes(q);
        const matchBase = meta.baseAsset.toLowerCase().includes(q);
        if (!matchSymbol && !matchDisplay && !matchBase) return false;
      }

      // 3. Category filter (Strictly PERPS or SPOT)
      const targetType = activeCategory === "perps" ? "PERPS" : "SPOT";
      if (meta.marketType !== targetType) {
        return false;
      }

      // 4. Subcategory filter (For PERPS tab)
      if (activeCategory === "perps" && activeSubcategory !== "all") {
        const reqSub = activeSubcategory.replace(" ", "").toUpperCase();
        const metaCat = meta.category.replace(" ", "").toUpperCase();
        if (metaCat !== reqSub) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      const metaA = MarketRegistryService.getMarket(a.symbol);
      const metaB = MarketRegistryService.getMarket(b.symbol);

      if (metaA.logo && !metaB.logo) return -1;
      if (!metaA.logo && metaB.logo) return 1;

      if (metaA.priority !== metaB.priority) {
        return metaA.priority - metaB.priority;
      }

      return (b.volume24h || 0) - (a.volume24h || 0);
    });
  }, [combinedTokens, searchQuery, activeCategory, activeSubcategory, showFavoritesOnly, favorites]);

  const formatVolume = (vol: number | undefined | null) => {
    if (vol === undefined || vol === null || isNaN(vol) || vol < 0) return "--";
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
      <div className="grid grid-cols-12 text-[8px] font-black tracking-wider text-brand-muted uppercase px-1 border-b border-brand-border/40 pb-1 mt-0.5">
        <div className="col-span-6 text-left">Symbol</div>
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
            const formattedVol = formatVolume(tok.volume24h || 0);

            const coinIcon = meta.logo ? renderTop10Logo(tok.symbol) : null;
            const fullName = meta.displayName;

            if (meta.marketType === "PERPS") {
              const leverage = getPerpLeverageFormatted(tok.symbol, tok.maxLeverage || meta.maxLeverage);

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
                        {fullName.replace("-", " ")}
                      </span>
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
                      {fullName.replace("-", " ")}
                    </span>
                    <span className="text-[8px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1 py-0.2 rounded w-fit leading-none mt-0.5">
                      Spot
                    </span>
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
