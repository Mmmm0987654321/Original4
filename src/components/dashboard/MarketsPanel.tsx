/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "motion/react";
import { 
  ChevronDown, 
  Search, 
  Star, 
  RefreshCw, 
  X, 
  SlidersHorizontal, 
  ArrowUpDown, 
  Activity, 
  Sparkles, 
  TrendingUp, 
  TrendingDown, 
  ArrowUpRight, 
  ArrowDownRight, 
  Check, 
  Layers, 
  Settings, 
  Eye, 
  EyeOff,
  Wallet,
  Coins
} from "lucide-react";
import { TokenMetadata, ActiveTab, Position, OpenOrder, TradeHistoryItem, getPerpLeverageFormatted } from "../../types";
import { getSpotAssetData } from "../../lib/hyperliquid";
import { useLiveAssetCtxs, useLivePrices } from "../../providers/WebSocketProvider";

import TVChart from "../trading/TVChart";
import OrderBook from "../trading/OrderBook";
import RecentTrades from "../trading/RecentTrades";
import TradingDashboardTabs from "../trading/TradingDashboardTabs";
import MarketSelector from "../trading/MarketSelector";
import ClosePositionModal from "../trading/ClosePositionModal";
import OrderForm, { OrderOptions } from "../trading/OrderForm";

interface MarketsPanelProps {
  tokens: TokenMetadata[];
  onSelectToken: (symbol: string, mode: "spot" | "perp" | "prediction") => void;
  setActiveTab?: (tab: ActiveTab) => void;
  
  // Custom trading states passed from parent
  selectedSymbol?: string;
  setSelectedSymbol?: (symbol: string) => void;
  positions?: Position[];
  openOrders?: OpenOrder[];
  tradeHistory?: TradeHistoryItem[];
  fundingHistory?: any[];
  onCancelOrder?: (id: string) => Promise<void> | void;
  onClosePosition?: (position: Position) => Promise<void> | void;
  onCloseAllPositions?: () => Promise<void> | void;
  onModifyOrder?: (id: string, newPrice: number, newSize: number) => void;
  balanceUSDC?: number;
  walletConnected?: boolean;
  tokenBalances?: Record<string, number>;
  walletAddress?: string;
  onConnectWallet?: () => void;
  setupComplete?: boolean;
  hasBalance?: boolean;
  onSetupRequired?: () => void;
}

export default function MarketsPanel({
  tokens = [],
  onSelectToken,
  setActiveTab,
  selectedSymbol = "",
  setSelectedSymbol = () => {},
  positions = [],
  openOrders = [],
  tradeHistory = [],
  fundingHistory = [],
  onCancelOrder = () => {},
  onClosePosition = () => {},
  onCloseAllPositions = () => {},
  onModifyOrder = () => {},
  balanceUSDC = 0,
  walletConnected = false,
  tokenBalances,
  walletAddress = "",
  onConnectWallet = () => {},
  setupComplete = false,
  hasBalance = false,
  onSetupRequired = () => {},
}: MarketsPanelProps) {
  // Navigation tabs inside the terminal
  const [activeCenterTab, setActiveCenterTab] = useState<"CHART" | "ORDER_BOOK" | "TRADES">("CHART");
  
  // Chart subtabs: Balances, Add Position, Open Orders, Order History, Trade History, Funding History, TWAP History
  const [activeSubTab, setActiveSubTab] = useState<"BALANCES" | "POSITIONS" | "OPEN_ORDERS" | "ORDER_HISTORY" | "TRADE_HISTORY" | "FUNDING_HISTORY" | "TWAP_HISTORY">("POSITIONS");

  // Close Position Modal state
  const [selectedClosePosition, setSelectedClosePosition] = useState<Position | null>(null);

  // Coin selection dropdown state
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const selectorRef = useRef<HTMLDivElement>(null);

  // Market info dropdown state
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const infoDropdownRef = useRef<HTMLDivElement>(null);

  // Favorites / Watchlist local state
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("aether_watchlist");
      return saved ? JSON.parse(saved) : ["BTC", "ETH", "SOL", "PURR"];
    }
    return ["BTC", "ETH", "SOL", "PURR"];
  });



  // Save watchlist to localstorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("aether_watchlist", JSON.stringify(watchlist));
    }
  }, [watchlist]);

  // Handle click outside of asset selector
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (selectorRef.current && !selectorRef.current.contains(e.target as Node)) {
        setIsSelectorOpen(false);
      }
    };
    if (isSelectorOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isSelectorOpen]);

  // Handle click outside of info dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (infoDropdownRef.current && !infoDropdownRef.current.contains(e.target as Node)) {
        setIsInfoOpen(false);
      }
    };
    if (isInfoOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isInfoOpen]);

  // Find currently active token safely from live tokens list
  const currentToken: TokenMetadata | null = React.useMemo(() => {
    return tokens.find((t) => t.symbol === selectedSymbol) || tokens[0] || null;
  }, [tokens, selectedSymbol]);

  const chartIsSpot =
    currentToken?.isSpotOnly ===
    true;

  const chartMarketCoin =
    React.useMemo(() => {
      if (!currentToken) {
        return "";
      }

      if (
        currentToken.isSpotOnly ===
        true
      ) {
        return currentToken
          .spotSymbol
          ? String(
              currentToken
                .spotSymbol
            )
          : "";
      }

      if (
        currentToken
          .displayBaseAsset
      ) {
        return String(
          currentToken
            .displayBaseAsset
        );
      }

      if (
        currentToken
          .sourceCoin
      ) {
        return String(
          currentToken
            .sourceCoin
        );
      }

      return "";
    }, [
      currentToken,
    ]);

  const {
    data:
      marketsSpotAssetData,
  } = useQuery({
    queryKey: [
      "hl_spot_asset",
      chartMarketCoin,
    ],

    queryFn:
      () =>
        getSpotAssetData(
          chartMarketCoin
        ),

    enabled:
      chartIsSpot &&
      !!chartMarketCoin,

    staleTime:
      10_000,

    refetchInterval:
      30_000,
  });

  const chartCandleCoin =
    React.useMemo(() => {
      if (chartIsSpot) {
        return marketsSpotAssetData?.spotSymbol || "";
      }
      return currentToken?.sourceCoin || "";
    }, [
      chartIsSpot,
      marketsSpotAssetData?.spotSymbol,
      currentToken?.sourceCoin,
    ]);

  const marketsLiveCoins =
    React.useMemo(
      () => {
        const coins:
          string[] = [];

        if (
          chartIsSpot
        ) {
          if (
            marketsSpotAssetData
              ?.spotSymbol
          ) {
            coins.push(
              String(
                marketsSpotAssetData
                  .spotSymbol
              )
            );
          }
        } else if (
          chartMarketCoin
        ) {
          coins.push(
            String(
              chartMarketCoin
            )
          );
        }

        const uniq: string[] =
          Array.from(
            new Set(coins)
          ).filter(Boolean) as string[];

        uniq.sort();

        return uniq;
      },
      [
        chartIsSpot,
        chartMarketCoin,
        marketsSpotAssetData
          ?.spotSymbol,
      ],
    );

  const marketsLivePrices =
    useLivePrices(
      marketsLiveCoins
    );

  const [
    marketsPriceNow,
    setMarketsPriceNow,
  ] =
    useState(
      () => Date.now()
    );

  useEffect(() => {
    const id =
      setInterval(
        () =>
          setMarketsPriceNow(
            Date.now()
          ),
        2_000,
      );

    return () =>
      clearInterval(id);
  }, []);

  const getFreshMarketsLivePrice =
    React.useCallback(
      (
        coin?:
          string |
          null,
      ) => {
        if (!coin) {
          return undefined;
        }

        const live =
          marketsLivePrices?.[
            coin
          ];

        if (
          !live?.price ||
          !live.time
        ) {
          return undefined;
        }

        return (
          marketsPriceNow -
            live.time <=
          10_000
        )
          ? live.price
          : undefined;
      },
      [
        marketsLivePrices,
        marketsPriceNow,
      ],
    );

  const marketsLiveAssetCtxs =
    useLiveAssetCtxs(
      !chartIsSpot &&
      chartMarketCoin
        ? [
            chartMarketCoin
          ]
        : []
    );

  const marketsCurrentPrice =
    React.useMemo(
      () => {
        let raw:
          unknown = "";

        if (
          chartIsSpot
        ) {
          const spotKey =
            marketsSpotAssetData
              ?.spotSymbol;

          const liveSpot =
            getFreshMarketsLivePrice(
              spotKey
            );

          raw =
            liveSpot ??
            marketsSpotAssetData
              ?.midPx ??
            marketsSpotAssetData
              ?.markPx ??
            "";
        } else {
          raw =
            marketsLiveAssetCtxs?.[
              chartMarketCoin
            ]?.markPx ??
            getFreshMarketsLivePrice(
              chartMarketCoin
            ) ??
            "";
        }

        const value =
          parseFloat(
            String(raw)
          );

        return (
          Number.isFinite(
            value
          ) &&
          value > 0
        )
          ? value
          : null;
      },
      [
        chartIsSpot,
        chartMarketCoin,
        marketsSpotAssetData
          ?.spotSymbol,
        marketsSpotAssetData
          ?.midPx,
        marketsSpotAssetData
          ?.markPx,
        marketsLiveAssetCtxs,
        getFreshMarketsLivePrice,
      ],
    );

  const isCurrentTokenPerp = currentToken?.openInterest !== undefined;

  // Dynamic coin logo renderer - ONLY Top 10 Major Assets render circular logos.
  // All other assets return null for clean text-only rendering.
  const renderCoinIcon = (sym: string) => {
    const cleanSym = sym.replace("-SPOT", "").replace("SPOT-", "").replace("-USDC", "").replace("/USDC", "").toUpperCase();
    switch (cleanSym) {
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
          <div className="w-5 h-5 rounded-full bg-[#a3e635] flex items-center justify-center font-black text-[#030610] text-[9px] select-none shadow shadow-[#a3e635]/20 shrink-0">
            H
          </div>
        );
      case "XRP":
        return (
          <div className="w-5 h-5 rounded-full bg-[#23292f] border border-[#00aae4]/50 flex items-center justify-center font-black text-[#00aae4] text-[9px] select-none shadow shadow-[#00aae4]/20 shrink-0">
            ✕
          </div>
        );
      case "AVAX":
        return (
          <div className="w-5 h-5 rounded-full bg-[#e84142] flex items-center justify-center font-black text-white text-[9px] select-none shadow shadow-[#e84142]/20 shrink-0">
            A
          </div>
        );
      case "SUI":
        return (
          <div className="w-5 h-5 rounded-full bg-[#4ca2ff] flex items-center justify-center font-black text-white text-[9px] select-none shadow shadow-[#4ca2ff]/20 shrink-0">
            S
          </div>
        );
      case "ARB":
        return (
          <div className="w-5 h-5 rounded-full bg-[#28a0f0] flex items-center justify-center font-black text-white text-[9px] select-none shadow shadow-[#28a0f0]/20 shrink-0">
            A
          </div>
        );
      case "OP":
        return (
          <div className="w-5 h-5 rounded-full bg-[#ff0420] flex items-center justify-center font-black text-white text-[9px] select-none shadow shadow-[#ff0420]/20 shrink-0">
            O
          </div>
        );
      case "ONDO":
        return (
          <div className="w-5 h-5 rounded-full bg-[#1e3a8a] flex items-center justify-center font-black text-white text-[9px] select-none shadow shadow-[#1e3a8a]/20 shrink-0">
            O
          </div>
        );
      default:
        return null;
    }
  };

  // Switch active token
  const handleSelectAsset = (
    symbol: string,
    mode: "spot" | "perp"
  ) => {
    setSelectedSymbol(symbol);
    setIsSelectorOpen(false);
    onSelectToken(symbol, mode);
  };



  return (
    <div className="w-full space-y-1.5" id="trading-terminal-markets-container">
      {/* 1. TOP INTERACTIVE HEADER SECTION */}
      <div className="glass-panel rounded-xl border border-brand-border bg-brand-surface py-1 px-2.5 flex items-center justify-between gap-4">
        
        {/* Left Side: Selected Coin Display with Dropdown trigger */}
        <div className="relative" ref={selectorRef}>
          <div 
            onClick={() => setIsSelectorOpen(!isSelectorOpen)}
            className="flex items-center gap-2.5 bg-brand-overlay-subtle hover:bg-brand-overlay-normal border border-brand-border hover:border-brand-border px-3 py-1.5 rounded-lg cursor-pointer transition-all select-none"
            id="coin-selector-trigger"
          >
            {/* Logo - ONLY Top 10 Assets */}
            {currentToken && renderCoinIcon(currentToken.symbol) && (
              <div className="shrink-0">
                {renderCoinIcon(currentToken.symbol)}
              </div>
            )}
            
            {/* Symbols */}
            <div className="text-left">
              <div className="flex items-center gap-1.5">
                <span className="font-display font-bold text-brand-text text-xs sm:text-sm tracking-tight uppercase leading-none">
                  {currentToken?.name || (currentToken ? (isCurrentTokenPerp ? `${currentToken.symbol}-USDC` : currentToken.symbol) : (selectedSymbol || "--"))}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </div>
              <span className="text-[8px] text-gray-500 font-mono font-bold uppercase tracking-wider block leading-none mt-0.5">
                {isCurrentTokenPerp ? `${getPerpLeverageFormatted(currentToken?.symbol || "", currentToken?.maxLeverage)} Perpetual` : "Spot Asset"}
              </span>
            </div>
          </div>

          {/* ASSET SELECTOR DROPDOWN OVERLAY */}
          <AnimatePresence>
            {isSelectorOpen && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.15 }}
                className="absolute left-0 mt-2 w-80 sm:w-96 bg-brand-surface border border-brand-border rounded-2xl shadow-2xl z-50 p-3"
                id="coin-selector-dropdown"
              >
                <MarketSelector
                  tokens={tokens}
                  selectedSymbol={selectedSymbol}
                  onSelectToken={handleSelectAsset}
                  onClose={() => setIsSelectorOpen(false)}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Side: Market Information with dropdown trigger */}
        <div className="flex items-center gap-2 select-none">
          {/* Market Info Dropdown Button */}
          <div className="relative" ref={infoDropdownRef}>
            <button
              onClick={() => setIsInfoOpen(!isInfoOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] md:text-xs font-bold text-gray-300 hover:text-white bg-brand-overlay-subtle hover:bg-brand-overlay-normal rounded-lg border border-brand-border transition-all select-none uppercase tracking-wider cursor-pointer shadow-sm"
            >
              <span>{isInfoOpen ? "▲" : "▼"} Market Info</span>
            </button>

            {/* Dropdown Card */}
            <AnimatePresence>
              {isInfoOpen && (
                <motion.div 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 5 }}
                  transition={{ duration: 0.12 }}
                  className="absolute right-0 mt-2 w-72 md:w-80 bg-brand-surface border border-brand-border rounded-xl shadow-2xl z-50 p-3.5 space-y-3"
                  id="market-info-dropdown"
                >
                  <div className="flex items-center justify-between border-b border-brand-border pb-1.5">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest font-sans">
                      {currentToken?.symbol || "--"} Market Metrics
                    </span>
                    <span className="text-[9px] font-mono font-bold text-emerald-400 uppercase">
                      Anonymous Liquid L1 Live
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 font-mono text-xs">
                    {/* Current Price / Mark Price */}
                    <div className="border-b border-brand-border/20 pb-1.5">
                      <span className="text-gray-500 block text-[9px] font-sans font-bold uppercase tracking-wider leading-tight">Mark Price</span>
                      <span className="text-success font-extrabold text-sm block mt-0.5">
                        {typeof marketsCurrentPrice === "number" && Number.isFinite(marketsCurrentPrice)
                          ? `$${marketsCurrentPrice.toLocaleString(undefined, { minimumFractionDigits: currentToken?.symbol === "PURR" ? 4 : 2 })}` 
                          : "--"}
                      </span>
                    </div>

                    {/* 24H Change */}
                    <div className="border-b border-brand-border/20 pb-1.5">
                      <span className="text-gray-500 block text-[9px] font-sans font-bold uppercase tracking-wider leading-tight">24H Change</span>
                      <span className={`text-xs font-extrabold flex items-center gap-0.5 mt-1 leading-none ${
                        typeof currentToken?.change24h === "number" && Number.isFinite(currentToken.change24h)
                          ? (currentToken.change24h >= 0 ? "text-emerald-400" : "text-rose-500") 
                          : "text-gray-400"
                      }`}>
                        {typeof currentToken?.change24h === "number" && Number.isFinite(currentToken.change24h)
                          ? `${currentToken.change24h >= 0 ? "+" : ""}${currentToken.change24h.toFixed(2)}%` 
                          : "--"}
                      </span>
                    </div>

                    {/* 24H High */}
                    <div>
                      <span className="text-gray-500 block text-[9px] font-sans font-bold uppercase tracking-wider leading-tight">24H High</span>
                      <span className="text-gray-200 font-bold block mt-0.5">
                        {typeof currentToken?.high24h === "number" && Number.isFinite(currentToken.high24h)
                          ? `$${currentToken.high24h.toLocaleString(undefined, { minimumFractionDigits: currentToken.symbol === "PURR" ? 3 : 2 })}`
                          : "--"}
                      </span>
                    </div>

                    {/* 24H Low */}
                    <div>
                      <span className="text-gray-500 block text-[9px] font-sans font-bold uppercase tracking-wider leading-tight">24H Low</span>
                      <span className="text-gray-200 font-bold block mt-0.5">
                        {typeof currentToken?.low24h === "number" && Number.isFinite(currentToken.low24h)
                          ? `$${currentToken.low24h.toLocaleString(undefined, { minimumFractionDigits: currentToken.symbol === "PURR" ? 3 : 2 })}`
                          : "--"}
                      </span>
                    </div>

                    {/* Index Price */}
                    <div>
                      <span className="text-gray-500 block text-[9px] font-sans font-bold uppercase tracking-wider leading-tight">Index Price</span>
                      <span className="text-cyan-400 font-bold block mt-0.5">
                        --
                      </span>
                    </div>

                    {/* 24H Volume */}
                    <div>
                      <span className="text-gray-500 block text-[9px] font-sans font-bold uppercase tracking-wider leading-tight">24H Volume</span>
                      <span className="text-gray-200 font-bold block mt-0.5">
                        {typeof currentToken?.volume24h === "number" && Number.isFinite(currentToken.volume24h)
                          ? (currentToken.volume24h >= 1_000_000_000
                              ? `$${(currentToken.volume24h / 1_000_000_000).toFixed(1)}B`
                              : currentToken.volume24h >= 1_000_000
                              ? `$${(currentToken.volume24h / 1_000_000).toFixed(1)}M`
                              : currentToken.volume24h >= 1_000
                              ? `$${(currentToken.volume24h / 1_000).toFixed(1)}K`
                              : `$${currentToken.volume24h.toFixed(0)}`)
                          : "--"}
                      </span>
                    </div>

                    {/* Funding Rate */}
                    <div className="border-t border-brand-border/20 pt-2">
                      <span className="text-gray-500 block text-[9px] font-sans font-bold uppercase tracking-wider leading-tight">Funding Rate</span>
                      <span className={`font-bold block mt-0.5 text-xs ${
                        typeof currentToken?.fundingRate === "number" && Number.isFinite(currentToken.fundingRate)
                          ? (currentToken.fundingRate >= 0 ? "text-violet-400" : "text-rose-400")
                          : "text-gray-400"
                      }`}>
                        {typeof currentToken?.fundingRate === "number" && Number.isFinite(currentToken.fundingRate)
                          ? `${currentToken.fundingRate >= 0 ? "+" : ""}${currentToken.fundingRate.toFixed(4)}%`
                          : "--"}
                      </span>
                    </div>

                    {/* Next Funding Time countdown */}
                    <div className="border-t border-brand-border/20 pt-2">
                      <span className="text-gray-500 block text-[9px] font-sans font-bold uppercase tracking-wider leading-tight">Next Funding</span>
                      <span className="text-yellow-500 font-bold block mt-0.5 text-xs">
                        {currentToken?.nextFundingIn ?? "--"}
                      </span>
                    </div>

                    {/* Open Interest (if Perp) */}
                    {isCurrentTokenPerp && (
                      <div className="col-span-2 border-t border-brand-border/20 pt-2">
                        <span className="text-gray-500 block text-[9px] font-sans font-bold uppercase tracking-wider leading-tight">Open Interest</span>
                        <span className="text-indigo-400 font-bold block mt-0.5">
                          {typeof currentToken?.openInterest === "number" && Number.isFinite(currentToken.openInterest)
                            ? `$${(currentToken.openInterest / 1_000_000).toFixed(1)}M`
                            : "--"}
                        </span>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

      </div>

      {/* 2. TOP TABS ROW: CHART | ORDER BOOK | TRADES (Single horizontal row for all screen sizes) */}
      <div className="flex w-full bg-brand-surface p-1 rounded-xl border border-brand-border select-none shadow-sm" id="trading-view-mode-tabs">
        {(["CHART", "ORDER_BOOK", "TRADES"] as const).map((tab) => {
          const isTabActive = activeCenterTab === tab;
          return (
            <button
              key={tab}
              onClick={() => setActiveCenterTab(tab)}
              className={`flex-1 text-center py-2 rounded-lg text-xs sm:text-sm font-black uppercase tracking-wider transition-all cursor-pointer ${
                isTabActive 
                  ? "bg-violet-600 text-white shadow-md font-black" 
                  : "text-gray-400 hover:text-white hover:bg-brand-overlay-subtle"
              }`}
            >
              {tab.replace("_", " ")}
            </button>
          );
        })}
      </div>

      {/* 3. MAIN WORKSPACE AREA BASED ON SELECTED TOP TAB */}
      
      {/* CASE A: CHART TAB (DEFAULT ACTIVE) */}
      {activeCenterTab === "CHART" && (
        <div className="w-full space-y-2.5">
          {/* Full Width Trading Chart - Max available area with no extra gap */}
          <div className="w-full bg-brand-surface border border-brand-border rounded-xl p-0.5 shadow-xl overflow-hidden" id="desktop-main-chart">
            <TVChart 
              symbol={selectedSymbol} 
              marketCoin={chartCandleCoin}
              isSpot={chartIsSpot}
              currentPrice={marketsCurrentPrice}
              high24h={currentToken?.high24h ?? null}
              low24h={currentToken?.low24h ?? null}
              volume24h={currentToken?.volume24h ?? null}
              fundingRate={currentToken?.fundingRate ?? null}
              openInterest={currentToken?.openInterest ?? null}
              change24h={currentToken?.change24h ?? null}
            />
          </div>

          {/* SIDE-BY-SIDE MIDDLE SECTION BELOW CHART */}
          {/* Left Side: Buy/Sell Order Panel (Desktop/Tablet) | Right Side: Order Book & Live Trades */}
          <div className="grid grid-cols-12 gap-2.5 items-start">
            
            {/* LEFT SIDE: BUY/SELL ORDER PANEL (Hidden on Mobile < md, visible on md+) */}
            <div className="hidden md:block col-span-12 md:col-span-6 bg-brand-surface border border-brand-border rounded-xl p-3 shadow-lg">
              <OrderForm
                symbol={selectedSymbol}
                currentToken={currentToken ?? undefined}
                isPerp={isCurrentTokenPerp}
                currentPrice={marketsCurrentPrice}
                balanceUSDC={balanceUSDC}
                tokenBalances={tokenBalances}
                setupComplete={setupComplete}
                hasBalance={hasBalance}
                walletAddress={walletAddress}
                onConnectWallet={onConnectWallet}
                onSetupRequired={onSetupRequired}
              />
            </div>

            {/* RIGHT SIDE: ORDER BOOK & RECENT TRADES (Hidden on mobile < md, visible on md+) */}
            <div className="hidden md:block col-span-12 md:col-span-6 space-y-2.5">
              <div className="bg-brand-surface border border-brand-border rounded-xl p-2.5 shadow-lg">
                <OrderBook 
                  symbol={selectedSymbol} 
                  marketCoin={chartMarketCoin}
                  currentPrice={marketsCurrentPrice} 
                  onSelectPrice={() => {}} 
                />
              </div>
              <div className="bg-brand-surface border border-brand-border rounded-xl p-2.5 shadow-lg">
                <RecentTrades 
                  symbol={selectedSymbol} 
                  currentPrice={marketsCurrentPrice} 
                />
              </div>
            </div>

          </div>

          {/* BOTTOM SECTION: POSITIONS / OPEN ORDERS / HISTORY TABS */}
          <div className="w-full bg-brand-surface border border-brand-border rounded-xl p-1.5 shadow-lg">
            <TradingDashboardTabs
              symbol={selectedSymbol}
              currentToken={currentToken}
              tokens={tokens}
              balanceUSDC={balanceUSDC}
              tokenBalances={tokenBalances}
              positions={positions}
              openOrders={openOrders}
              tradeHistory={tradeHistory}
              fundingHistory={fundingHistory}
              onCancelOrder={onCancelOrder}
              onClosePosition={onClosePosition}
              onCloseAllPositions={onCloseAllPositions}
              onSelectToken={(s) => onSelectToken(s, "spot")}
              walletConnected={walletConnected}
            />
          </div>
        </div>
      )}

      {/* CASE B: ORDER BOOK TAB */}
      {activeCenterTab === "ORDER_BOOK" && (
        <div className="w-full space-y-2.5">
          <div className="grid grid-cols-12 gap-2.5">
            <div className="col-span-12 md:col-span-6 bg-brand-surface border border-brand-border rounded-xl p-3 shadow-lg">
              <OrderBook 
                symbol={selectedSymbol} 
                marketCoin={chartMarketCoin}
                currentPrice={marketsCurrentPrice} 
                onSelectPrice={() => {}} 
              />
            </div>
            <div className="hidden md:block col-span-12 md:col-span-6 bg-brand-surface border border-brand-border rounded-xl p-3 shadow-lg">
              <OrderForm
                symbol={selectedSymbol}
                currentToken={currentToken ?? undefined}
                isPerp={isCurrentTokenPerp}
                currentPrice={marketsCurrentPrice}
                balanceUSDC={balanceUSDC}
                tokenBalances={tokenBalances}
                setupComplete={setupComplete}
                hasBalance={hasBalance}
                walletAddress={walletAddress}
                onConnectWallet={onConnectWallet}
                onSetupRequired={onSetupRequired}
              />
            </div>
          </div>
          <div className="w-full bg-brand-surface border border-brand-border rounded-xl p-1.5 shadow-lg">
            <TradingDashboardTabs
              symbol={selectedSymbol}
              currentToken={currentToken}
              tokens={tokens}
              balanceUSDC={balanceUSDC}
              tokenBalances={tokenBalances}
              positions={positions}
              openOrders={openOrders}
              tradeHistory={tradeHistory}
              fundingHistory={fundingHistory}
              onCancelOrder={onCancelOrder}
              onClosePosition={onClosePosition}
              onCloseAllPositions={onCloseAllPositions}
              onSelectToken={(s) => onSelectToken(s, "spot")}
              walletConnected={walletConnected}
            />
          </div>
        </div>
      )}

      {/* CASE C: TRADES TAB */}
      {activeCenterTab === "TRADES" && (
        <div className="w-full space-y-2.5">
          <div className="grid grid-cols-12 gap-2.5">
            <div className="col-span-12 md:col-span-6 bg-brand-surface border border-brand-border rounded-xl p-3 shadow-lg">
              <RecentTrades 
                symbol={selectedSymbol} 
                currentPrice={marketsCurrentPrice} 
              />
            </div>
            <div className="hidden md:block col-span-12 md:col-span-6 bg-brand-surface border border-brand-border rounded-xl p-3 shadow-lg">
              <OrderForm
                symbol={selectedSymbol}
                currentToken={currentToken ?? undefined}
                isPerp={isCurrentTokenPerp}
                currentPrice={marketsCurrentPrice} 
                balanceUSDC={balanceUSDC}
                tokenBalances={tokenBalances}
                setupComplete={setupComplete}
                hasBalance={hasBalance}
                walletAddress={walletAddress}
                onConnectWallet={onConnectWallet}
                onSetupRequired={onSetupRequired}
              />
            </div>
          </div>
          <div className="w-full bg-brand-surface border border-brand-border rounded-xl p-1.5 shadow-lg">
            <TradingDashboardTabs
              symbol={selectedSymbol}
              currentToken={currentToken}
              tokens={tokens}
              balanceUSDC={balanceUSDC}
              tokenBalances={tokenBalances}
              positions={positions}
              openOrders={openOrders}
              tradeHistory={tradeHistory}
              fundingHistory={fundingHistory}
              onCancelOrder={onCancelOrder}
              onClosePosition={onClosePosition}
              onCloseAllPositions={onCloseAllPositions}
              onSelectToken={(s) => onSelectToken(s, "spot")}
              walletConnected={walletConnected}
            />
          </div>
        </div>
      )}

      {selectedClosePosition && (
        <ClosePositionModal
          position={positions.find(p => p.id === selectedClosePosition.id) || selectedClosePosition}
          onClose={() => setSelectedClosePosition(null)}
        />
      )}

    </div>
  );
}
