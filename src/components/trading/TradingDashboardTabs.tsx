/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { 
  ChevronDown, 
  Trash2, 
  RefreshCw, 
  Layers,
  X,
  Wallet,
  Activity,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  FileText,
  TrendingUp,
  Info,
  Share2
} from "lucide-react";
import { Position, OpenOrder, TradeHistoryItem, TokenMetadata } from "../../types";
import { useTrustShield } from "../../lib/TrustShieldManager";
import TpSlModal from "./TpSlModal";
import LeverageModal from "./LeverageModal";
import ClosePositionModal from "./ClosePositionModal";
import CloseAllConfirmationModal from "./CloseAllConfirmationModal";
import ShareCardPopup from "./share/ShareCardManager";

interface TradingDashboardTabsProps {
  symbol: string;
  currentToken: TokenMetadata;
  tokens: TokenMetadata[];
  balanceUSDC: number;
  tokenBalances?: Record<string, number>;
  positions: Position[];
  openOrders: OpenOrder[];
  tradeHistory: TradeHistoryItem[];
  orderHistory?: OpenOrder[];
  fundingHistory?: any[];
  onCancelOrder?: (id: string) => void;
  onClosePosition?: (position: Position) => Promise<void> | void;
  onCloseAllPositions?: () => Promise<void> | void;
  onSavePositionTpSl?: (position: Position, tpPrice: number | null, slPrice: number | null) => Promise<void> | void;
  onSelectToken: (symbol: string) => void;
  walletConnected?: boolean;
}

export default function TradingDashboardTabs({
  symbol,
  currentToken,
  tokens,
  balanceUSDC,
  tokenBalances,
  positions,
  openOrders,
  tradeHistory,
  orderHistory = [],
  fundingHistory = [],
  onCancelOrder = () => {},
  onClosePosition,
  onCloseAllPositions = () => {},
  onSavePositionTpSl,
  onSelectToken,
  walletConnected = false,
}: TradingDashboardTabsProps) {
  const { mode: trustShieldMode, isFieldHidden } = useTrustShield();
  // Listen to visual preference/theme changes to adjust button text color contrast instantly
  const [activeThemeId, setActiveThemeId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("pref_theme_id") || "cosmic-slate";
    }
    return "cosmic-slate";
  });

  useEffect(() => {
    const handlePrefUpdate = () => {
      setActiveThemeId(localStorage.getItem("pref_theme_id") || "cosmic-slate");
    };
    window.addEventListener("preferences-updated", handlePrefUpdate);
    return () => {
      window.removeEventListener("preferences-updated", handlePrefUpdate);
    };
  }, []);

  const getButtonTextStyle = (themeId: string) => {
    if (themeId === "light") {
      return "#FFFFFF"; // White text on Blue button in light mode
    }
    if (themeId === "cosmic-slate" || themeId === "classic-gold") {
      return "#040812"; // Black text on high-vibrancy Green/Gold button backgrounds
    }
    if (themeId === "stealth-matte") {
      return "#060608"; // Black text on carbon neutral accent color
    }
    return "#FFFFFF"; // White text on other theme accents (purple, red, Tokyo blue, emerald)
  };

  // Bottom Tabs
  const [activeBottomTab, setActiveBottomTab] = useState<
    "BALANCES" | "POSITIONS" | "OPEN_ORDERS" | "ORDER_HISTORY" | "TRADE_HISTORY" | "FUNDING_HISTORY" | "TWAP_HISTORY"
  >(() => {
    const isSpot = symbol.endsWith("-SPOT") || currentToken?.category === "spot";
    return isSpot ? "BALANCES" : "POSITIONS";
  });

  useEffect(() => {
    const isSpot = symbol.endsWith("-SPOT") || currentToken?.category === "spot";
    if (isSpot) {
      setActiveBottomTab("BALANCES");
    } else {
      setActiveBottomTab("POSITIONS");
    }
  }, [symbol]);

  useEffect(() => {
    if (trustShieldMode === "PRIVATE" || trustShieldMode === "ANONYMOUS") {
      if (
        activeBottomTab === "ORDER_HISTORY" ||
        activeBottomTab === "TRADE_HISTORY" ||
        activeBottomTab === "FUNDING_HISTORY" ||
        activeBottomTab === "TWAP_HISTORY"
      ) {
        setActiveBottomTab("POSITIONS");
      }
    }
  }, [trustShieldMode, activeBottomTab]);

  // Sorting and expanding state for Positions list
  const [sortBy, setSortBy] = useState<"DEFAULT" | "SYMBOL" | "SIZE" | "PNL" | "ROI" | "RISK">("DEFAULT");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [isAllExpanded, setIsAllExpanded] = useState(false);
  const [expandedPositionIds, setExpandedPositionIds] = useState<Record<string, boolean>>({});

  // TP/SL Modal state
  const [selectedTpSlPosition, setSelectedTpSlPosition] = useState<Position | null>(null);
  // Custom Remove TP/SL confirmation states
  const [positionForTpSlRemoval, setPositionForTpSlRemoval] = useState<Position | null>(null);
  const [removeTpChecked, setRemoveTpChecked] = useState(false);
  const [removeSlChecked, setRemoveSlChecked] = useState(false);
  // Leverage Modal state
  const [selectedLeveragePosition, setSelectedLeveragePosition] = useState<Position | null>(null);
  // Close Position Modal state
  const [selectedClosePosition, setSelectedClosePosition] = useState<Position | null>(null);
  // Share Position Card state
  const [selectedSharePosition, setSelectedSharePosition] = useState<Position | null>(null);
  // Close All confirmation modal state
  const [showCloseAllModal, setShowCloseAllModal] = useState<boolean>(false);

  // Localized refresh state for individual tabs
  const [refreshingSections, setRefreshingSections] = useState<Record<string, boolean>>({});

  const handleRefreshSection = (tab: typeof activeBottomTab) => {
    // Disconnected (pure frontend shell)
  };

  const handleOpenTpSlModal = (pos: Position) => {
    setSelectedTpSlPosition(pos);
  };

  const handleSaveTpSl = async (tpPrice: number | null, slPrice: number | null) => {
    if (!selectedTpSlPosition) return;
    if (onSavePositionTpSl) {
      await onSavePositionTpSl(selectedTpSlPosition, tpPrice, slPrice);
    }
    setSelectedTpSlPosition(null);
  };

  const handleOpenRemoveTpSlConfirm = (pos: Position) => {
    setPositionForTpSlRemoval(pos);
    setRemoveTpChecked(!!pos.tpPrice);
    setRemoveSlChecked(!!pos.slPrice);
  };

  const handleConfirmRemoveTpSl = async () => {
    if (!positionForTpSlRemoval) return;
    setPositionForTpSlRemoval(null);
  };

  const handleOpenLeverageModal = (pos: Position) => {
    setSelectedLeveragePosition(pos);
  };

  const handleSaveLeverage = async (leverage: number) => {
    if (!selectedLeveragePosition) return;
    setSelectedLeveragePosition(null);
  };

  const handleConfirmCloseAll = async () => {
    await onCloseAllPositions();
  };

  const sortDropdownRef = useRef<HTMLDivElement>(null);

  // Handle outside click to close sort dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(target)) {
        setShowSortDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredPositions = positions;
  const filteredOrders = openOrders;

  // Sorted positions using useMemo
  const sortedPositions = useMemo(() => {
    if (sortBy === "DEFAULT") return filteredPositions;
    return [...filteredPositions].sort((a, b) => {
      if (sortBy === "SYMBOL") {
        return a.symbol.localeCompare(b.symbol);
      } else if (sortBy === "SIZE") {
        return b.size - a.size;
      } else if (sortBy === "PNL") {
        return b.unrealizedPnl - a.unrealizedPnl;
      } else if (sortBy === "ROI") {
        return b.unrealizedPnlPercent - a.unrealizedPnlPercent;
      } else if (sortBy === "RISK") {
        const getRisk = (p: Position) => {
          if (p.liqPrice <= 0) return p.leverage;
          const dist = Math.abs(p.markPrice - p.liqPrice) / p.markPrice;
          return p.leverage / (dist + 0.01);
        };
        return getRisk(b) - getRisk(a);
      }
      return 0;
    });
  }, [filteredPositions, sortBy]);

  // Dynamically compute balances and allocations
  const dynamicBalances = useMemo(() => {
    const list = [];
    
    const spotUsdc =
      tokenBalances?.USDC !== undefined
        ? tokenBalances["USDC"]
        : 0;

    const totalUsdc = balanceUSDC || 0;

    let totalValue = totalUsdc;

    // First item is USDC
    list.push({
      symbol: "USDC",
      name: "USD Coin (Unified)",
      balance: totalUsdc,
      price: 1,
      valueUSD: totalUsdc,
      color: "bg-[#2775ca]",
      bgColor: "#2775ca"
    });

    // Other registry tokens
    const seenSymbols = new Set<string>(["USDC"]);
    tokens.forEach(tok => {
      if (seenSymbols.has(tok.symbol)) return;
      seenSymbols.add(tok.symbol);

      // Exclude perpetual contract assets from Balances (Spot only)
      const isPerp = tok.openInterest !== undefined || tok.category === "perps" || tok.name.toLowerCase().includes("perpetual") || tok.name.toLowerCase().includes("perp");
      if (isPerp) return;

      const bal = tokenBalances?.[tok.symbol] || 0;
      
      // Filter: Only show token if its balance is greater than 0
      if (bal <= 0) return;

      const isRealPrice = typeof tok.price === "number" && Number.isFinite(tok.price);
      const price = isRealPrice ? tok.price : null;
      const valUSD = isRealPrice ? bal * tok.price : null;
      if (valUSD !== null) {
        totalValue += valUSD;
      }
      
      let bgColor = "#2a2e3f";
      if (tok.symbol === "BTC") bgColor = "#f7931a";
      else if (tok.symbol === "ETH") bgColor = "#627eea";
      else if (tok.symbol === "SOL") bgColor = "#9945ff";
      else if (tok.symbol === "PURR") bgColor = "#e654bf";
      else if (tok.symbol === "ARB") bgColor = "#1e80ea";

      list.push({
        symbol: tok.symbol,
        name: tok.name,
        balance: bal,
        price,
        valueUSD: valUSD,
        color: `bg-[${bgColor}]`,
        bgColor
      });
    });

    return {
      items: list,
      totalValue
    };
  }, [balanceUSDC, tokenBalances, tokens]);

  // Dynamic Order History derived strictly from real orderHistory prop when wallet is connected
  const orderHistoryData = useMemo(() => {
    if (!walletConnected) return [];
    return orderHistory.map(o => ({
      id: o.id,
      symbol: o.symbol,
      side: o.side,
      type: o.type + (o.timeInForce ? ` (${o.timeInForce})` : ""),
      price: o.price,
      size: o.size,
      filled: o.filled !== undefined ? o.filled : (o.status === "FILLED" ? o.size : 0),
      status: o.status,
      time: o.timestamp
    }));
  }, [walletConnected, orderHistory]);

  // Funding History data derived from real user funding query
  const fundingHistoryData = useMemo(() => {
    if (
      !walletConnected ||
      !Array.isArray(fundingHistory) ||
      fundingHistory.length === 0
    ) {
      return [];
    }

    const safeNum = (value: any) => {
      const n =
        typeof value === 'number'
          ? value
          : parseFloat(
              String(value ?? ''),
            );

      return Number.isFinite(n)
        ? n
        : NaN;
    };

    const normalizeTimeMs =
      (value: any) => {
        const raw =
          safeNum(value);

        if (!Number.isFinite(raw)) {
          return NaN;
        }

        return raw < 1e12
          ? raw * 1000
          : raw;
      };

    return fundingHistory
      .map((f: any, index: number) => {
        const coin = String(
          f?.coin ??
          f?.symbol ??
          f?.asset ??
          f?.market ??
          ''
        );

        if (!coin) {
          return null;
        }

        const timeMs =
          normalizeTimeMs(
            f?.time ??
            f?.timestamp,
          );

        if (!Number.isFinite(timeMs)) {
          return null;
        }

        const payment =
          safeNum(
            f?.funding ??
            f?.fundingUsd ??
            f?.amount ??
            f?.delta ??
            f?.pnl ??
            f?.fundingPayment ??
            f?.usd ??
            f?.value,
          );

        if (!Number.isFinite(payment)) {
          return null;
        }

        const id = String(
          f?.hash ??
          f?.id ??
          `${coin}:${timeMs}:${index}`
        );

        return {
          id,
          symbol: coin,
          payment,
          time:
            new Date(timeMs)
              .toLocaleString(),
          timestampMs: timeMs,
          rate: null,
          total: null,
        };
      })
      .filter(
        (item) =>
          item !== null,
      )
      .sort(
        (a, b) =>
          b!.timestampMs -
          a!.timestampMs,
      );
  }, [walletConnected, fundingHistory]);

  // TWAP History data derived strictly from active/past TWAP orders
  const twapHistoryData = useMemo(() => {
    if (!walletConnected) {
      return [];
    }

    return openOrders
      .filter(
        (o) =>
          o.type === "TWAP" &&
          typeof o.filled === 'number'
      )
      .map((o) => {
        const filledVal =
          o.filled as number;

        return {
          id: o.id,
          symbol: o.symbol,
          side: o.side,
          progress:
            `${filledVal.toFixed(1)}%`,
          progressPct:
            filledVal,
          duration: "--",
          remainingTime: "--",
          filledAmt:
            o.size *
            (filledVal / 100),
          size:
            o.size,
          avgPrice:
            o.price,
          status:
            o.status === "FILLED"
              ? "FINISHED"
              : "RUNNING",
          time:
            o.timestamp,
        };
      });
  }, [walletConnected, openOrders]);

  return (
    <div className="bg-brand-bg border border-brand-border rounded-xl overflow-hidden shadow-xl" id="terminal-dashboard-panel-unified">
      
      {/* Navigation Tabs (Horizontal Scrollable) */}
      <div className="flex items-center justify-between border-b border-brand-border px-2 py-1.5 bg-brand-surface/20">
        <div 
          className="flex items-center overflow-x-auto whitespace-nowrap gap-1.5 py-0.5 px-1 scrollbar-none flex-1 max-w-[92%]"
          style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}
        >
          {[
            { id: "BALANCES" as const, name: "Balances", field: "balances" },
            { id: "POSITIONS" as const, name: "Positions", field: "positions" },
            { id: "OPEN_ORDERS" as const, name: "Open Orders", field: "openOrders" },
            { id: "ORDER_HISTORY" as const, name: "Order History", field: "orderHistory" },
            { id: "TRADE_HISTORY" as const, name: "Trade History", field: "tradeHistory" },
            { id: "FUNDING_HISTORY" as const, name: "Funding History", field: "fundingHistory" },
            { id: "TWAP_HISTORY" as const, name: "TWAP History", field: "twapHistory" },
          ].filter(tab => !isFieldHidden(tab.field)).map((tab) => {
            const isSelected = activeBottomTab === tab.id;
            let labelSuffix = "";
            if (tab.id === "POSITIONS") labelSuffix = ` (${filteredPositions.length})`;
            else if (tab.id === "OPEN_ORDERS") labelSuffix = ` (${filteredOrders.length})`;
            
            return (
              <button
                key={tab.id}
                onClick={() => setActiveBottomTab(tab.id)}
                className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer select-none shrink-0 ${
                  isSelected
                    ? "border font-extrabold"
                    : "border border-brand-border/30 hover:bg-brand-overlay-subtle text-gray-400 hover:text-brand-text"
                }`}
                style={isSelected ? {
                  backgroundColor: "var(--accent-primary)",
                  borderColor: "var(--accent-primary)",
                  color: "var(--bg-main, #060608)"
                } : undefined}
              >
                {tab.name}{labelSuffix}
              </button>
            );
          })}
        </div>

        <button 
          onClick={() => handleRefreshSection(activeBottomTab)}
          disabled={refreshingSections[activeBottomTab]}
          className={`p-1.5 rounded-lg text-gray-500 hover:text-accent hover:bg-accent/10 transition-all shrink-0 cursor-pointer ${
            refreshingSections[activeBottomTab] ? "text-accent" : ""
          }`}
          title={`Refresh ${activeBottomTab.replace("_", " ")}`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshingSections[activeBottomTab] ? "animate-spin text-accent" : "animate-spin-hover"}`} />
        </button>
      </div>

      {/* Sub-Header Row: Sort by, Expand All, Close All */}
      {activeBottomTab === "POSITIONS" && (
        <div className="flex items-center justify-between px-2.5 py-1.5 bg-brand-bg/50 border-b border-brand-border text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider relative">
          <div className="relative shrink-0" ref={sortDropdownRef}>
            <button 
              onClick={() => setShowSortDropdown(!showSortDropdown)}
              className="flex items-center gap-1 hover:text-brand-text transition-colors cursor-pointer"
            >
              <span>Sort By: {
                sortBy === "DEFAULT" ? "Default" :
                sortBy === "SYMBOL" ? "Symbol" :
                sortBy === "SIZE" ? "Size" :
                sortBy === "ROI" ? "ROI" :
                sortBy === "RISK" ? "Risk Ratio" :
                "PnL"
              }</span>
              <ChevronDown className="w-3 h-3 text-gray-500" />
            </button>
            {showSortDropdown && (
              <div className="absolute left-0 mt-1.5 w-28 bg-brand-bg border border-brand-border rounded-lg shadow-xl z-30 p-0.5">
                {[
                  { id: "DEFAULT" as const, name: "Default" },
                  { id: "SYMBOL" as const, name: "Symbol" },
                  { id: "SIZE" as const, name: "Size" },
                  { id: "PNL" as const, name: "PnL" },
                  { id: "ROI" as const, name: "ROI" },
                  { id: "RISK" as const, name: "Risk Ratio" }
                ].map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setSortBy(s.id);
                      setShowSortDropdown(false);
                    }}
                    className={`w-full text-left px-2 py-1 text-[9px] rounded transition-colors font-bold ${
                      sortBy === s.id ? "text-cyan-400 bg-brand-overlay-normal" : "text-gray-400 hover:text-brand-text"
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => {
                const nextVal = !isAllExpanded;
                setIsAllExpanded(nextVal);
                const updated: Record<string, boolean> = {};
                positions.forEach(p => { updated[p.id] = nextVal; });
                setExpandedPositionIds(updated);
              }}
              className="hover:text-brand-text transition-colors cursor-pointer"
            >
              {isAllExpanded ? "Collapse All" : "Expand All"}
            </button>
            <button 
              onClick={() => {
                setShowCloseAllModal(true);
              }}
              className="text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
            >
              Close All
            </button>
          </div>
        </div>
      )}

      {/* Dynamic Inner Tab View Table */}
      <div className="p-2 md:p-3 min-h-[110px] overflow-y-auto overflow-x-hidden relative">
        {refreshingSections[activeBottomTab] ? (
          <div className="flex flex-col items-center justify-center py-12 text-gray-400 gap-3 animate-pulse">
            <RefreshCw className="w-7 h-7 text-accent animate-spin" />
            <div className="text-[10px] uppercase tracking-widest font-black text-accent">Refreshing live {activeBottomTab.replace("_", " ")} stream...</div>
            <div className="text-[9px] text-gray-500 font-medium">Querying real-time oracle smart contracts...</div>
          </div>
        ) : (
          <>
            {/* TAB 1: BALANCES */}
            {activeBottomTab === "BALANCES" && (
          <>
            {/* Mobile Card View */}
            <div className="block md:hidden flex flex-col gap-3 w-full max-h-[360px] overflow-y-auto pr-1">
              {dynamicBalances.items.map((item) => {
                const hasValueUSD = typeof item.valueUSD === "number" && Number.isFinite(item.valueUSD);
                const allocPercent = hasValueUSD && dynamicBalances.totalValue > 0 ? (item.valueUSD / dynamicBalances.totalValue) * 100 : null;
                let locked = 0;
                if (item.symbol === "USDC") {
                  locked = openOrders.filter(o => o.side === "BUY").reduce((sum, o) => sum + (o.price * o.size), 0);
                } else {
                  locked = openOrders.filter(o => o.symbol === item.symbol && o.side === "SELL").reduce((sum, o) => sum + o.size, 0);
                }
                const available = Math.max(0, item.balance - locked);
                const isTop10 = ["BTC", "ETH", "SOL", "HYPE", "XRP", "AVAX", "SUI", "ARB", "OP", "ONDO"].includes(item.symbol.replace("-SPOT", "").replace("-USDC", "").toUpperCase());
                return (
                  <div key={item.symbol} className="bg-brand-card border border-brand-border/60 hover:border-brand-primary/30 rounded-xl p-3 flex flex-col gap-2.5 transition-all duration-150 shadow-md text-brand-sub">
                    <div className="flex items-center justify-between border-b border-brand-divider/30 pb-2">
                      <div className="flex items-center gap-2">
                        {isTop10 && (
                          <div 
                            className="w-[24px] h-[24px] rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0"
                            style={{ backgroundColor: item.bgColor }}
                          >
                            {item.symbol === "BTC" ? "₿" : item.symbol === "ETH" ? "Ξ" : item.symbol === "XRP" ? "✕" : item.symbol.slice(0, 1)}
                          </div>
                        )}
                        <div>
                          <span className="font-bold text-brand-text text-[12px]">{item.symbol}</span>
                          <span className="text-[9px] text-brand-muted block -mt-1">{item.name}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-brand-text font-bold text-[12px]">
                          {hasValueUSD ? `$${item.valueUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "--"}
                        </div>
                        {allocPercent !== null ? (
                          <span className="text-[9px] font-bold text-brand-primary bg-brand-primary/10 px-1.5 py-0.2 rounded border border-brand-primary/15">
                            {allocPercent.toFixed(1)}% Alloc
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold text-brand-muted bg-brand-overlay-normal px-1.5 py-0.2 rounded border border-brand-border">
                            --
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[10px] text-brand-sub font-mono">
                      <div>
                        <span className="text-brand-muted block text-[8px] font-bold uppercase tracking-wider">Total</span>
                        <span className="font-semibold text-brand-text">
                          {item.balance.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                        </span>
                      </div>
                      <div>
                        <span className="text-brand-muted block text-[8px] font-bold uppercase tracking-wider">Available</span>
                        <span className="font-semibold text-brand-profit">
                          {available.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                        </span>
                      </div>
                      <div>
                        <span className="text-brand-muted block text-[8px] font-bold uppercase tracking-wider">Locked</span>
                        <span className="font-semibold text-brand-muted">
                          {locked.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block max-h-[360px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-brand-border/60 scrollbar-track-transparent">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="text-[10px] font-mono text-brand-muted uppercase border-b border-brand-border pb-2">
                    <th className="py-2.5">Asset</th>
                    <th className="py-2.5">Available Balance</th>
                    <th className="py-2.5">Locked Balance</th>
                    <th className="py-2.5">Total Balance</th>
                    <th className="py-2.5">USD Value</th>
                    <th className="py-2.5 text-right">Allocation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-divider/30 text-brand-sub">
                  {dynamicBalances.items.map((item) => {
                    const hasValueUSD = typeof item.valueUSD === "number" && Number.isFinite(item.valueUSD);
                    const allocPercent = hasValueUSD && dynamicBalances.totalValue > 0 ? (item.valueUSD / dynamicBalances.totalValue) * 100 : null;
                    let locked = 0;
                    if (item.symbol === "USDC") {
                      locked = openOrders.filter(o => o.side === "BUY").reduce((sum, o) => sum + (o.price * o.size), 0);
                    } else {
                      locked = openOrders.filter(o => o.symbol === item.symbol && o.side === "SELL").reduce((sum, o) => sum + o.size, 0);
                    }
                    const available = Math.max(0, item.balance - locked);
                    const isTop10 = ["BTC", "ETH", "SOL", "HYPE", "XRP", "AVAX", "SUI", "ARB", "OP", "ONDO"].includes(item.symbol.replace("-SPOT", "").replace("-USDC", "").toUpperCase());
                    return (
                      <tr key={item.symbol} className="hover:bg-brand-overlay-subtle transition-colors">
                        <td className="py-2.5 font-bold text-brand-text flex items-center gap-2">
                          {isTop10 && (
                            <div 
                              className="w-[20px] h-[20px] rounded-full flex items-center justify-center text-[8px] font-black text-white shrink-0"
                              style={{ backgroundColor: item.bgColor }}
                            >
                              {item.symbol === "BTC" ? "₿" : item.symbol === "ETH" ? "Ξ" : item.symbol === "XRP" ? "✕" : item.symbol.slice(0, 1)}
                            </div>
                          )}
                          <div>
                            <span className="text-brand-text font-bold">{item.symbol}</span>
                            <span className="text-[9px] text-brand-muted block">{item.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 font-semibold text-brand-profit">
                          {available.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                        </td>
                        <td className="py-2.5 font-semibold text-brand-muted">
                          {locked.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                        </td>
                        <td className="py-2.5 font-semibold text-brand-text">
                          {item.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                        </td>
                        <td className="py-2.5 font-bold text-brand-text">
                          {hasValueUSD ? `$${item.valueUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "--"}
                        </td>
                        <td className="py-2.5 text-right">
                          {allocPercent !== null ? (
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-brand-sub">{allocPercent.toFixed(1)}%</span>
                              <div className="w-16 h-1.5 bg-brand-overlay-normal rounded-full overflow-hidden hidden sm:block">
                                <div className="h-full bg-brand-primary" style={{ width: `${allocPercent}%` }} />
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-brand-muted">--</span>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* TAB 2: POSITIONS */}
        {activeBottomTab === "POSITIONS" && (
          filteredPositions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-gray-500 text-center">
              <Layers className="w-6 h-6 text-brand-text/5 mb-1" />
              <p className="text-[10px]">No active positions held.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3 w-full pr-1 overflow-y-auto max-h-[420px] scrollbar-thin scrollbar-thumb-brand-border/60 scrollbar-track-transparent" id="positions-card-container">
              {sortedPositions.map((pos) => {
                const isLong = pos.type === "LONG";
                const positionValue = pos.size * pos.markPrice;
                const marginRatio = pos.marginRatio !== undefined ? pos.marginRatio : 0;
                const isExpanded = expandedPositionIds[pos.id] !== false;

                // Static background colors for token logo dot to prevent dynamic visual pollution
                let logoColor = "#2775ca";
                if (pos.symbol === "BTC") logoColor = "#f7931a";
                else if (pos.symbol === "ETH") logoColor = "#627eea";
                else if (pos.symbol === "SOL") logoColor = "#9945ff";

                return (
                  <div 
                    key={pos.id}
                    className="bg-brand-card hover:bg-brand-surface border border-brand-border/60 hover:border-brand-primary/30 rounded-xl p-3 md:p-4 transition-all duration-150 shadow-md flex flex-col gap-2.5 w-full text-xs font-mono text-brand-sub"
                    id={`pos-card-${pos.id}`}
                  >
                    {/* Clickable Header Row: Symbol, Size, Direction, Leverage Badge & PnL */}
                    <div 
                      onClick={() => {
                        setExpandedPositionIds(prev => ({
                          ...prev,
                          [pos.id]: !isExpanded
                        }));
                      }}
                      className="flex items-center justify-between cursor-pointer select-none pb-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <ChevronDown className={`w-3.5 h-3.5 text-brand-muted transition-transform duration-200 shrink-0 ${isExpanded ? "rotate-180 text-brand-primary" : ""}`} />
                        <div 
                          className="w-2 h-2 rounded-full shrink-0" 
                          style={{ backgroundColor: logoColor }}
                        />
                        <span className="font-bold text-[13px] text-brand-text tracking-tight">{pos.symbol}-PERP</span>
                        <span className={`px-1.5 py-0.2 rounded text-[8px] font-black tracking-wider ${
                          isLong ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                        }`}>
                          {pos.type}
                        </span>
                        <span className="text-[9px] text-brand-muted font-bold bg-brand-overlay-subtle px-1.5 py-0.2 rounded border border-brand-border/30">
                          {pos.marginType === 'isolated' ? 'Isolated' : pos.marginType === 'cross' ? 'Cross' : '--'} {Number.isFinite(pos.leverage) && pos.leverage > 0 ? `${pos.leverage}x` : '--'}
                        </span>
                      </div>

                      {/* Right side: Real-time Unrealized PnL & ROI with small Share button beside it */}
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        {!isFieldHidden("sharePosition") && (
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setSelectedSharePosition(pos);
                            }}
                            id={`share-pos-btn-${pos.id}`}
                            className="p-1 rounded bg-violet-600/10 hover:bg-violet-600/20 text-violet-400 hover:text-violet-300 border border-violet-500/10 hover:border-violet-500/30 transition-all duration-150 cursor-pointer active:scale-95"
                            title="Share Position"
                          >
                            <Share2 className="w-3 h-3" />
                          </button>
                        )}
                        <div className="text-right flex flex-col items-end shrink-0 select-none">
                          <span className={`text-[13px] font-bold tracking-tight leading-none ${pos.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                            {pos.unrealizedPnl >= 0 ? "+$" : "-$"}{Math.abs(pos.unrealizedPnl).toFixed(2)}
                          </span>
                          <span className={`text-[9px] font-bold mt-1 leading-none ${pos.unrealizedPnlPercent >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                            ROI: {pos.unrealizedPnlPercent >= 0 ? "+" : ""}{pos.unrealizedPnlPercent.toFixed(2)}%
                          </span>
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="flex flex-col gap-3 pt-2.5 border-t border-brand-divider/30 animate-fadeIn duration-150">
                        {/* 2-Column Side-by-Side Layout to optimize vertical spacing of the right column without affecting the left column */}
                        <div className="grid grid-cols-2 gap-x-8 sm:gap-x-12 text-[10.5px] w-full px-0.5">
                          
                          {/* Left Column - 4 fields with exact existing spacing and position */}
                          <div className="space-y-3">
                            {/* Position Size */}
                            <div className="flex flex-col">
                              <span className="text-brand-muted uppercase text-[8px] sm:text-[9px] font-bold tracking-wider">Position Size</span>
                              <span className="font-bold text-brand-text text-[11px] sm:text-[12px] mt-0.5 leading-tight">
                                {pos.size} {pos.symbol}
                              </span>
                              <span className="text-[10px] text-brand-muted font-normal mt-0.5">
                                (${(pos.size * pos.entryPrice).toLocaleString(undefined, { maximumFractionDigits: 1 })})
                              </span>
                            </div>

                            {/* Entry Price */}
                            <div className="flex flex-col">
                              <span className="text-brand-muted uppercase text-[8px] sm:text-[9px] font-bold tracking-wider">Entry Price</span>
                              <span className="font-bold text-brand-text text-[11px] sm:text-[12px] mt-0.5 leading-tight">
                                ${pos.entryPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}
                              </span>
                            </div>

                            {/* Margin Ratio */}
                            <div className="flex flex-col">
                              <span className="text-brand-muted uppercase text-[8px] sm:text-[9px] font-bold tracking-wider">Margin Ratio</span>
                              <span className={`font-bold text-[11px] sm:text-[12px] mt-0.5 leading-tight ${
                                marginRatio > 80 ? "text-brand-loss animate-pulse" : marginRatio > 50 ? "text-amber-400" : "text-brand-profit"
                              }`}>
                                {marginRatio.toFixed(2)}%
                              </span>
                            </div>

                            {/* Liquidation Price */}
                            <div className="flex flex-col">
                              <span className="text-brand-muted uppercase text-[8px] sm:text-[9px] font-bold tracking-wider">Liquidation Price</span>
                              <span className="font-bold text-brand-loss text-[11px] sm:text-[12px] mt-0.5 leading-tight">
                                {pos.liqPrice > 0 ? `$${pos.liqPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}` : "None"}
                              </span>
                            </div>
                          </div>

                          {/* Right Column - 3 fields vertically optimized with compact, balanced spacing */}
                          <div className="flex flex-col gap-y-3 pt-0">
                            {/* Margin */}
                            <div className="flex flex-col">
                              <span className="text-brand-muted uppercase text-[8px] sm:text-[9px] font-bold tracking-wider">Margin</span>
                              <span className="font-bold text-brand-text text-[11px] sm:text-[12px] mt-0.5 leading-tight">
                                ${pos.margin.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>

                            {/* Mark Price */}
                            <div className="flex flex-col">
                              <span className="text-brand-muted uppercase text-[8px] sm:text-[9px] font-bold tracking-wider">Mark Price</span>
                              <span className="font-bold text-brand-text text-[11px] sm:text-[12px] mt-0.5 leading-tight">
                                {Number.isFinite(pos.markPrice) && pos.markPrice > 0
                                  ? `$${pos.markPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}`
                                  : "--"}
                              </span>
                            </div>

                            {/* TP/SL Target */}
                            <div className="flex flex-col">
                              <span className="text-brand-muted uppercase text-[8px] sm:text-[9px] font-bold tracking-wider">TP / SL Target</span>
                              <div className="font-bold text-brand-text text-[10px] sm:text-[11.5px] mt-0.5 leading-tight">
                                {pos.tpPrice || pos.slPrice ? (
                                  (() => {
                                    const isLong = pos.type === "LONG";
                                    const tpDiff = pos.tpPrice ? (isLong ? pos.tpPrice - pos.entryPrice : pos.entryPrice - pos.tpPrice) : 0;
                                    const tpEstPnL = tpDiff * pos.size;
                                    const slDiff = pos.slPrice ? (isLong ? pos.entryPrice - pos.slPrice : pos.slPrice - pos.entryPrice) : 0;
                                    const slEstPnL = slDiff * pos.size;

                                    return (
                                      <div className="flex flex-col gap-0.5">
                                        {pos.tpPrice && (
                                          <div className="flex items-center justify-between gap-1.5 w-full">
                                            <span className="text-brand-profit">
                                              TP: ${pos.tpPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}
                                            </span>
                                            <span className="text-brand-profit font-bold text-[9px] font-mono shrink-0">
                                              +${tpEstPnL.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </span>
                                          </div>
                                        )}
                                        {pos.slPrice && (
                                          <div className="flex items-center justify-between gap-1.5 w-full">
                                            <span className="text-brand-loss">
                                              SL: ${pos.slPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}
                                            </span>
                                            <span className="text-brand-loss font-bold text-[9px] font-mono shrink-0">
                                              -${slEstPnL.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })()
                                ) : (
                                  <span className="text-brand-muted font-medium">Not set</span>
                                )}
                              </div>

                              {/* Compact Remove TP / SL Button below the targets - disabled in this phase */}
                              {(pos.tpPrice || pos.slPrice) && (
                                <button
                                  type="button"
                                  disabled
                                  title="Cancel active trigger orders directly in the Open Orders tab"
                                  className="mt-2 self-start px-2 py-0.5 text-[9px] font-bold font-mono uppercase tracking-wider text-brand-muted bg-brand-overlay-subtle border border-brand-border/30 rounded opacity-40 cursor-not-allowed select-none"
                                >
                                  Remove TP/SL
                                </button>
                              )}
                            </div>
                          </div>

                        </div>

                        {/* Standardized, Identically-Sized 3 Action Buttons in a perfect grid */}
                        <div className="grid grid-cols-3 gap-1.5 border-t border-brand-divider/30 pt-2 mt-0.5">
                          <button
                            onClick={() => handleOpenTpSlModal(pos)}
                            className="w-full h-8 px-1 rounded-lg border bg-brand-overlay-subtle hover:bg-brand-overlay-normal border-brand-primary/30 hover:border-brand-primary/50 text-brand-primary text-[8px] sm:text-[10px] font-extrabold uppercase tracking-widest flex items-center justify-center text-center transition-all duration-150 cursor-pointer active:scale-95 select-none disabled:opacity-50"
                          >
                            TP/SL
                          </button>
                          
                          <button
                            disabled
                            title="Position leverage modification is not supported"
                            className="w-full h-8 px-1 rounded-lg border bg-brand-overlay-subtle border-brand-border/30 text-brand-muted text-[8px] sm:text-[10px] font-extrabold uppercase tracking-widest flex items-center justify-center text-center opacity-40 cursor-not-allowed select-none"
                          >
                            Leverage
                          </button>
                          
                          <button
                            onClick={() => setSelectedClosePosition(pos)}
                            className="w-full h-8 px-1 rounded-lg border bg-brand-loss/10 hover:bg-brand-loss/20 border-brand-loss/30 hover:border-brand-loss/50 text-brand-loss text-[8px] sm:text-[10px] font-extrabold uppercase tracking-widest flex items-center justify-center text-center transition-all duration-150 cursor-pointer active:scale-95 select-none disabled:opacity-50"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        )}

        {/* TAB 3: OPEN ORDERS */}
        {activeBottomTab === "OPEN_ORDERS" && (
          filteredOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-gray-500 text-center">
              <Layers className="w-6 h-6 text-brand-text/5 mb-1" />
              <p className="text-[10px]">No open limit orders pending.</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="block md:hidden flex flex-col gap-3 w-full max-h-[360px] overflow-y-auto pr-1">
                {filteredOrders.map((ord) => {
                  const isBuy = ord.side === "BUY";
                  const filledDisplay =
                    typeof ord.filled === 'number' &&
                    Number.isFinite(ord.filled)
                      ? `${ord.filled.toFixed(1)}%`
                      : '--';

                  const remainingDisplay =
                    typeof ord.remainingSize === 'number' &&
                    Number.isFinite(ord.remainingSize)
                      ? `${ord.remainingSize.toFixed(4)} ${ord.symbol}`
                      : '--';

                  return (
                    <div key={ord.id} className="bg-brand-card border border-brand-border/60 hover:border-violet-500/30 rounded-xl p-3 flex flex-col gap-2.5 transition-all duration-150 shadow-md">
                      <div className="flex items-center justify-between border-b border-brand-border/30 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[12px] text-brand-text">{ord.symbol}{ord.isSpot ? "-SPOT" : "-PERP"}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[8px] font-black tracking-wider ${
                            isBuy ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                          }`}>
                            {ord.side}
                          </span>
                          <span className="text-[9px] text-gray-500 font-bold bg-white/[0.03] px-1.5 py-0.2 rounded border border-white/[0.04]">
                            {ord.type}
                          </span>
                        </div>
                        <button
                          onClick={() => onCancelOrder(ord.id)}
                          className="p-1 rounded text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Cancel Order"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] text-gray-400 font-mono">
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Price</span>
                          <span className="font-semibold text-white">${ord.price.toLocaleString(undefined, { minimumFractionDigits: 1 })}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Size</span>
                          <span className="font-semibold text-white">{ord.size} {ord.symbol}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Filled / Remaining</span>
                          <span className="font-semibold text-gray-300">
                            {filledDisplay} / {remainingDisplay}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Time / Status</span>
                          <span className="font-semibold text-gray-400 flex items-center gap-1.5">
                            <span>{ord.timestamp}</span>
                            <span className="text-[8px] text-cyan-400 bg-cyan-400/10 px-1 rounded font-bold uppercase">{ord.status}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block max-h-[360px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-brand-border/60 scrollbar-track-transparent">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-2">
                      <th className="py-2.5">Symbol</th>
                      <th className="py-2.5">Side</th>
                      <th className="py-2.5">Order Type</th>
                      <th className="py-2.5">Price</th>
                      <th className="py-2.5">Size</th>
                      <th className="py-2.5">Filled %</th>
                      <th className="py-2.5">Remaining</th>
                      <th className="py-2.5">Status</th>
                      <th className="py-2.5">Time</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/3 text-gray-300">
                    {filteredOrders.map((ord) => {
                      const isBuy = ord.side === "BUY";
                      const filledDisplay =
                        typeof ord.filled === 'number' &&
                        Number.isFinite(ord.filled)
                          ? `${ord.filled.toFixed(1)}%`
                          : '--';

                      const remainingDisplay =
                        typeof ord.remainingSize === 'number' &&
                        Number.isFinite(ord.remainingSize)
                          ? `${ord.remainingSize.toFixed(4)} ${ord.symbol}`
                          : '--';

                      return (
                        <tr key={ord.id} className="hover:bg-brand-overlay-subtle transition-colors">
                          <td className="py-2.5 font-bold text-white">{ord.symbol}{ord.isSpot ? "-SPOT" : "-PERP"}</td>
                          <td className="py-2.5">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isBuy ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"}`}>
                              {ord.side}
                            </span>
                          </td>
                          <td className="py-2.5">
                            <span className="text-[10px] text-gray-400">{ord.type}</span>
                          </td>
                          <td className="py-2.5 font-semibold">${ord.price.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                          <td className="py-2.5">{ord.size} {ord.symbol}</td>
                          <td className="py-2.5 text-gray-400">{filledDisplay}</td>
                          <td className="py-2.5 text-gray-400">{remainingDisplay}</td>
                          <td className="py-2.5">
                            <span className="text-[9px] font-bold text-cyan-400 bg-cyan-400/10 px-1.5 py-0.2 rounded border border-cyan-400/20">
                              {ord.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-gray-500">{ord.timestamp}</td>
                          <td className="py-2.5 text-right">
                            <button
                              onClick={() => onCancelOrder(ord.id)}
                              className="p-1 rounded text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Cancel Order"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}

        {/* TAB 4: ORDER_HISTORY */}
        {activeBottomTab === "ORDER_HISTORY" && !isFieldHidden("orderHistory") && (
          orderHistoryData.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-gray-500 text-center">
              <Layers className="w-6 h-6 text-brand-text/5 mb-2" />
              <p className="text-xs font-mono font-medium text-gray-400">No order history</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="block md:hidden flex flex-col gap-3 w-full max-h-[360px] overflow-y-auto pr-1">
                {orderHistoryData.map((ord) => {
                  const isBuy = ord.side === "BUY";
                  const isFilled = ord.status === "FILLED";
                  return (
                    <div key={ord.id} className="bg-[#11121a]/95 border border-brand-border/60 hover:border-violet-500/30 rounded-xl p-3 flex flex-col gap-2.5 transition-all duration-150 shadow-md">
                      <div className="flex items-center justify-between border-b border-white/[0.03] pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[12px] text-white">{ord.symbol}-PERP</span>
                          <span className={`px-1.5 py-0.2 rounded text-[8px] font-black tracking-wider ${
                            isBuy ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                          }`}>
                            {ord.side}
                          </span>
                          <span className="text-[9px] text-gray-500 font-bold bg-white/[0.03] px-1.5 py-0.2 rounded border border-white/[0.04]">
                            {ord.type}
                          </span>
                        </div>
                        <span className={`px-1.5 py-0.2 rounded text-[8px] font-bold ${
                          isFilled ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-gray-500/10 text-gray-400 border border-white/10"
                        }`}>
                          {ord.status}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[10px] text-gray-400 font-mono">
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Price</span>
                          <span className="font-semibold text-white">${ord.price.toLocaleString(undefined, { minimumFractionDigits: 1 })}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Filled / Size</span>
                          <span className="font-semibold text-white">{ord.filled} / {ord.size} {ord.symbol}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Time</span>
                          <span className="font-semibold text-gray-400">{ord.time}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block max-h-[360px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-brand-border/60 scrollbar-track-transparent">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-2">
                      <th className="py-2.5">Symbol</th>
                      <th className="py-2.5">Side</th>
                      <th className="py-2.5">Order Type</th>
                      <th className="py-2.5">Price</th>
                      <th className="py-2.5">Filled / Size</th>
                      <th className="py-2.5">Status</th>
                      <th className="py-2.5 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/3 text-gray-300">
                    {orderHistoryData.map((ord) => {
                      const isBuy = ord.side === "BUY";
                      const isFilled = ord.status === "FILLED";
                      return (
                        <tr key={ord.id} className="hover:bg-brand-overlay-subtle transition-colors">
                          <td className="py-2.5 font-bold text-white">{ord.symbol}-PERP</td>
                          <td className="py-2.5">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isBuy ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"}`}>
                              {ord.side}
                            </span>
                          </td>
                          <td className="py-2.5 text-gray-400">{ord.type}</td>
                          <td className="py-2.5 font-semibold">${ord.price.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                          <td className="py-2.5">{ord.filled} / {ord.size} {ord.symbol}</td>
                          <td className="py-2.5">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${
                              isFilled ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-gray-500/10 text-gray-400 border border-white/10"
                            }`}>
                              {ord.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-right text-gray-500">{ord.time}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}

        {/* TAB 5: TRADE_HISTORY */}
        {activeBottomTab === "TRADE_HISTORY" && !isFieldHidden("tradeHistory") && (
          (!walletConnected || tradeHistory.length === 0) ? (
            <div className="flex flex-col items-center justify-center py-8 text-gray-500 text-center">
              <Layers className="w-6 h-6 text-brand-text/5 mb-2" />
              <p className="text-xs font-mono font-medium text-gray-400">No historical trades found for this address.</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="block md:hidden flex flex-col gap-3 w-full max-h-[360px] overflow-y-auto pr-1">
                {tradeHistory.slice(0, 15).map((hist) => {
                  const isBuy = hist.side === "BUY";
                  const feeVal = typeof hist.fee === 'number' && Number.isFinite(hist.fee) ? hist.fee : 0;
                  
                  const hasPnl = hist.pnl !== undefined;
                  const displayPnl = hasPnl && Number.isFinite(hist.pnl) ? hist.pnl! : 0;
                  const displayRoi =
                    typeof hist.pnlPercent === "number" &&
                    Number.isFinite(hist.pnlPercent)
                      ? hist.pnlPercent
                      : 0;

                  return (
                    <div key={hist.id} className="bg-[#11121a]/95 border border-brand-border/60 hover:border-violet-500/30 rounded-xl p-3 flex flex-col gap-2.5 transition-all duration-150 shadow-md">
                      <div className="flex items-center justify-between border-b border-white/[0.03] pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[12px] text-white">
                            {hist.isSpot === true ? `${hist.symbol}-SPOT` : `${hist.symbol}-PERP`}
                          </span>
                          <span className={`px-1.5 py-0.2 rounded text-[8px] font-black tracking-wider ${
                            isBuy ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                          }`}>
                            {hist.side}
                          </span>
                          <span className="text-[8px] text-gray-500 font-bold font-mono">
                            ID: {hist.id.slice(0, 6)}
                          </span>
                        </div>
                        
                        {/* Show Realized PNL & ROI */}
                        {(displayPnl !== 0) && (
                          <div className="text-right font-mono">
                            <span className={`text-[11px] font-bold block ${displayPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                              {displayPnl >= 0 ? "+" : ""}${displayPnl.toFixed(2)}
                            </span>
                            <span className={`text-[8px] font-bold block ${displayRoi >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                              ROI: {displayRoi >= 0 ? "+" : ""}{displayRoi.toFixed(1)}%
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] text-gray-400 font-mono">
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Price</span>
                          <span className="font-semibold text-white">${hist.price.toLocaleString(undefined, { minimumFractionDigits: 1 })}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Size / Value</span>
                          <span className="font-semibold text-white">
                            {hist.size} {hist.symbol} <span className="text-gray-500 text-[9px]">(${(hist.value).toFixed(1)})</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Fees Paid</span>
                          <span className="font-semibold text-rose-400/80">${feeVal.toFixed(4)} USDC</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Executed At</span>
                          <span className="font-semibold text-gray-400">{hist.timestamp}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block max-h-[360px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-brand-border/60 scrollbar-track-transparent">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-2">
                      <th className="py-2.5">ID</th>
                      <th className="py-2.5">Symbol</th>
                      <th className="py-2.5">Direction</th>
                      <th className="py-2.5">Size</th>
                      <th className="py-2.5">Price</th>
                      <th className="py-2.5">Value</th>
                      <th className="py-2.5">Realized PnL</th>
                      <th className="py-2.5">ROI</th>
                      <th className="py-2.5">Fees</th>
                      <th className="py-2.5 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/3 text-gray-300">
                    {tradeHistory.slice(0, 15).map((hist) => {
                      const isBuy = hist.side === "BUY";
                      const feeVal = typeof hist.fee === 'number' && Number.isFinite(hist.fee) ? hist.fee : 0;
                      const hasPnl = hist.pnl !== undefined;
                      const displayPnl = hasPnl && Number.isFinite(hist.pnl) ? hist.pnl! : 0;
                      const displayRoi =
                        typeof hist.pnlPercent === "number" &&
                        Number.isFinite(hist.pnlPercent)
                          ? hist.pnlPercent
                          : 0;

                      return (
                        <tr key={hist.id} className="hover:bg-brand-overlay-subtle transition-colors">
                          <td className="py-2.5 text-[10px] text-gray-500">#{hist.id.slice(0, 6)}</td>
                          <td className="py-2.5 font-bold text-white">
                            {hist.isSpot === true ? `${hist.symbol}-SPOT` : `${hist.symbol}-PERP`}
                          </td>
                          <td className="py-2.5">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isBuy ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"}`}>
                              {hist.side}
                            </span>
                          </td>
                          <td className="py-2.5">{hist.size} {hist.symbol}</td>
                          <td className="py-2.5 font-semibold">${hist.price.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                          <td className="py-2.5 text-gray-400">${hist.value.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                          <td className={`py-2.5 font-bold ${displayPnl > 0 ? "text-emerald-400" : displayPnl < 0 ? "text-rose-400" : "text-gray-400"}`}>
                            {displayPnl !== 0 ? `${displayPnl >= 0 ? "+" : ""}$${displayPnl.toFixed(2)}` : "—"}
                          </td>
                          <td className={`py-2.5 font-bold ${displayRoi > 0 ? "text-emerald-500" : displayRoi < 0 ? "text-rose-500" : "text-gray-400"}`}>
                            {displayRoi !== 0 ? `${displayRoi >= 0 ? "+" : ""}${displayRoi.toFixed(1)}%` : "—"}
                          </td>
                          <td className="py-2.5 text-rose-400/80">${feeVal.toFixed(4)}</td>
                          <td className="py-2.5 text-right text-gray-500">{hist.timestamp}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}

        {/* TAB 6: FUNDING_HISTORY */}
        {activeBottomTab === "FUNDING_HISTORY" && !isFieldHidden("fundingHistory") && (
          fundingHistoryData.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-gray-500 text-center">
              <Layers className="w-6 h-6 text-brand-text/5 mb-2" />
              <p className="text-xs font-mono font-medium text-gray-400">No funding records</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="block md:hidden flex flex-col gap-3 w-full max-h-[360px] overflow-y-auto pr-1">
                {fundingHistoryData.map((f) => {
                  const isPositive = f.payment >= 0;
                  return (
                    <div key={f.id} className="bg-[#11121a]/95 border border-brand-border/60 hover:border-violet-500/30 rounded-xl p-3 flex flex-col gap-2 transition-all duration-150 shadow-md">
                      <div className="flex items-center justify-between border-b border-white/[0.03] pb-2">
                        <span className="font-bold text-[12px] text-white">{f.symbol}-PERP</span>
                        <span className="text-[10px] text-gray-500 font-medium">{f.time}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[10px] text-gray-400 font-mono">
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Funding Rate</span>
                          <span className="font-semibold text-gray-400">
                            --
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Funding Payment</span>
                          <span className={`font-bold ${isPositive ? "text-emerald-400" : "text-rose-400"}`}>
                            {isPositive ? "+" : "-"}${Math.abs(f.payment).toFixed(4)} USDC
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block max-h-[360px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-brand-border/60 scrollbar-track-transparent">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-2">
                      <th className="py-2.5">Symbol</th>
                      <th className="py-2.5">Hourly Rate</th>
                      <th className="py-2.5">Annualized Rate</th>
                      <th className="py-2.5">Estimated Payment</th>
                      <th className="py-2.5">Running Total</th>
                      <th className="py-2.5 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/3 text-gray-300">
                    {fundingHistoryData.map((f) => {
                      const isPositive = f.payment >= 0;
                      return (
                        <tr key={f.id} className="hover:bg-brand-overlay-subtle transition-colors">
                          <td className="py-2.5 font-bold text-white">{f.symbol}-PERP</td>
                          <td className="py-2.5 font-semibold text-gray-400">
                            --
                          </td>
                          <td className="py-2.5 text-xs text-gray-400">
                            --
                          </td>
                          <td className={`py-2.5 font-bold ${isPositive ? "text-emerald-400" : "text-rose-400"}`}>
                            {isPositive ? "+" : "-"}${Math.abs(f.payment).toFixed(4)} USDC
                          </td>
                          <td className="py-2.5 text-xs font-semibold text-gray-400">
                            --
                          </td>
                          <td className="py-2.5 text-right text-gray-500">{f.time}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}

        {/* TAB 7: TWAP_HISTORY */}
        {activeBottomTab === "TWAP_HISTORY" && !isFieldHidden("twapHistory") && (
          twapHistoryData.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-gray-500 text-center">
              <Layers className="w-6 h-6 text-brand-text/5 mb-2" />
              <p className="text-xs font-mono font-medium text-gray-400">No TWAP orders</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="block md:hidden flex flex-col gap-3 w-full max-h-[360px] overflow-y-auto pr-1">
                {twapHistoryData.map((o) => {
                  const isBuy = o.side === "BUY";
                  const isFinished = o.status === "FINISHED";
                  return (
                    <div key={o.id} className="bg-[#11121a]/95 border border-brand-border/60 hover:border-violet-500/30 rounded-xl p-3 flex flex-col gap-2.5 transition-all duration-150 shadow-md">
                      <div className="flex items-center justify-between border-b border-white/[0.03] pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[12px] text-white">{o.symbol}-PERP</span>
                          <span className={`px-1.5 py-0.2 rounded text-[8px] font-black tracking-wider ${
                            isBuy ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                          }`}>
                            {o.side}
                          </span>
                        </div>
                        <span className={`px-1.5 py-0.2 rounded text-[8px] font-bold ${
                          isFinished ? "bg-white/5 text-gray-400 border border-white/10" : "bg-emerald-400/10 text-emerald-400 border border-emerald-400/20"
                        }`}>
                          {o.status}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[10px] text-gray-400 font-mono">
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Progress</span>
                          <span className="font-bold text-white flex items-center gap-1.5">
                            {o.progress}
                            <span className="text-gray-500 text-[8.5px]">({o.duration})</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Filled Amount</span>
                          <span className="font-semibold text-white">
                            {o.filledAmt !== null ? o.filledAmt.toFixed(4) : "--"} / {o.size.toFixed(4)} {o.symbol}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Avg Price</span>
                          <span className="font-semibold text-white">${o.avgPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block text-[8px] font-bold uppercase tracking-wider">Time</span>
                          <span className="font-semibold text-gray-400">{o.time}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block max-h-[360px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-brand-border/60 scrollbar-track-transparent">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-2">
                      <th className="py-2.5">Symbol</th>
                      <th className="py-2.5">Side</th>
                      <th className="py-2.5">Progress</th>
                      <th className="py-2.5">Duration</th>
                      <th className="py-2.5">Remaining Time</th>
                      <th className="py-2.5">Filled Amount</th>
                      <th className="py-2.5">Avg Price</th>
                      <th className="py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/3 text-gray-300">
                    {twapHistoryData.map((o) => {
                      const isBuy = o.side === "BUY";
                      const isFinished = o.status === "FINISHED";
                      return (
                        <tr key={o.id} className="hover:bg-brand-overlay-subtle transition-colors">
                          <td className="py-2.5 font-bold text-white">{o.symbol}-PERP</td>
                          <td className="py-2.5">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isBuy ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"}`}>
                              {o.side}
                            </span>
                          </td>
                          <td className="py-2.5">
                            <div className="flex items-center gap-2">
                              <span>{o.progress}</span>
                              <div className="w-12 h-1 bg-[#212433] rounded-full overflow-hidden">
                                <div className="h-full bg-violet-500" style={{ width: `${o.progressPct}%` }} />
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5">{o.duration}</td>
                          <td className="py-2.5 text-gray-400">{o.remainingTime}</td>
                          <td className="py-2.5 font-semibold">{o.filledAmt !== null ? o.filledAmt.toFixed(4) : "--"} / {o.size.toFixed(4)} {o.symbol}</td>
                          <td className="py-2.5 font-semibold">${o.avgPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                          <td className="py-2.5 text-right">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${
                              isFinished ? "bg-white/5 text-gray-500 border border-white/10" : "bg-emerald-400/10 text-emerald-400 border border-emerald-400/20"
                            }`}>
                              {o.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}
          </>
        )}
      </div>

      {/* TAKE PROFIT / STOP LOSS MODAL */}
      {selectedTpSlPosition && (
        <TpSlModal
          position={selectedTpSlPosition}
          onClose={() => setSelectedTpSlPosition(null)}
          onSave={handleSaveTpSl}
        />
      )}

      {/* ADJUST LEVERAGE MODAL */}
      {selectedLeveragePosition && (
        <LeverageModal
          position={selectedLeveragePosition}
          onClose={() => setSelectedLeveragePosition(null)}
          onSave={handleSaveLeverage}
        />
      )}

      {/* CLOSE POSITION MODAL */}
      {selectedClosePosition && (
        <ClosePositionModal
          position={positions.find(p => p.id === selectedClosePosition.id) || selectedClosePosition}
          onClose={() => setSelectedClosePosition(null)}
          onConfirmSuccess={() => {
            if (onClosePosition) {
              return onClosePosition(selectedClosePosition);
            }
          }}
        />
      )}

      {/* CLOSE ALL CONFIRMATION MODAL */}
      {showCloseAllModal && (
        <CloseAllConfirmationModal
          onClose={() => setShowCloseAllModal(false)}
          onConfirm={handleConfirmCloseAll}
        />
      )}

      {/* SHARE POSITION CARD MODAL */}
      {selectedSharePosition && (
        <ShareCardPopup
          isOpen={!!selectedSharePosition}
          onClose={() => setSelectedSharePosition(null)}
          positionData={selectedSharePosition}
          walletAddress={""}
        />
      )}

      {/* CUSTOM REMOVE TP / SL CONFIRMATION MODAL */}
      {positionForTpSlRemoval && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-[5px] px-4 font-sans animate-in fade-in duration-150">
          <div className="bg-brand-card border border-brand-border/80 rounded-2xl w-full max-w-[325px] p-4 shadow-2xl relative animate-in zoom-in-95 duration-150 text-brand-text select-none overflow-hidden">
            {/* Close Icon */}
            <button 
              onClick={() => setPositionForTpSlRemoval(null)}
              type="button"
              className="absolute top-4 right-4 text-brand-muted hover:text-brand-text transition-colors cursor-pointer z-10"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-2 mb-3 pr-6">
              <div className="w-[18px] h-[18px] rounded bg-brand-loss/10 border border-brand-loss/40 flex items-center justify-center shrink-0">
                <div className="w-1.5 h-1.5 rounded-full bg-brand-loss" />
              </div>
              <h3 className="text-xs font-black tracking-wider uppercase text-brand-text">
                Remove TP / SL
              </h3>
            </div>

            {/* Description */}
            <p className="text-[10px] text-brand-muted leading-relaxed mb-4 font-mono">
              Select which active targets to remove. Your {positionForTpSlRemoval.symbol} position stays open.
            </p>

            {/* Dynamic Options List */}
            <div className="space-y-2.5 font-mono">
              {/* Take Profit Option (Only if active) */}
              {positionForTpSlRemoval.tpPrice && (
                <label 
                  className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-[11px] font-bold select-none cursor-pointer ${
                    removeTpChecked 
                      ? "bg-brand-loss/5 border-brand-loss/50 text-brand-loss" 
                      : "bg-brand-overlay-subtle border-brand-border/60 hover:bg-brand-overlay-normal text-brand-text"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={removeTpChecked}
                    onChange={(e) => setRemoveTpChecked(e.target.checked)}
                    className="rounded border-brand-border text-brand-loss focus:ring-0 focus:ring-offset-0 accent-brand-loss w-4 h-4 cursor-pointer"
                  />
                  <div className="flex-1 flex justify-between items-center">
                    <span>Remove Take Profit</span>
                    <span className="text-brand-profit font-black">
                      ${positionForTpSlRemoval.tpPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}
                    </span>
                  </div>
                </label>
              )}

              {/* Stop Loss Option (Only if active) */}
              {positionForTpSlRemoval.slPrice && (
                <label 
                  className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-[11px] font-bold select-none cursor-pointer ${
                    removeSlChecked 
                      ? "bg-brand-loss/5 border-brand-loss/50 text-brand-loss" 
                      : "bg-brand-overlay-subtle border-brand-border/60 hover:bg-brand-overlay-normal text-brand-text"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={removeSlChecked}
                    onChange={(e) => setRemoveSlChecked(e.target.checked)}
                    className="rounded border-brand-border text-brand-loss focus:ring-0 focus:ring-offset-0 accent-brand-loss w-4 h-4 cursor-pointer"
                  />
                  <div className="flex-1 flex justify-between items-center">
                    <span>Remove Stop Loss</span>
                    <span className="text-brand-loss font-black">
                      ${positionForTpSlRemoval.slPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}
                    </span>
                  </div>
                </label>
              )}
            </div>

            {/* Single Action Button (Confirm) */}
            <button
              onClick={handleConfirmRemoveTpSl}
              disabled={!removeTpChecked && !removeSlChecked}
              type="button"
              className="w-full mt-4 py-2.5 rounded-xl bg-brand-loss text-white hover:bg-brand-loss/95 font-black text-xs uppercase tracking-wider transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed select-none shadow-lg shadow-brand-loss/10"
              style={{
                color: "#FFFFFF"
              }}
            >
              Confirm
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
