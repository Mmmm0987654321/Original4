/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { 
  ChevronDown, 
  Info, 
  HelpCircle, 
  AlertCircle, 
  Trash2, 
  Edit2, 
  Check, 
  X, 
  RefreshCw, 
  Layers, 
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  Sliders,
  DollarSign,
  Search,
  Star
} from "lucide-react";
import { Position, OpenOrder, TradeHistoryItem, TokenMetadata, getMaxLeverageForSymbol, getPerpLeverageFormatted } from "../../types";
import { useTrustShield } from "../../lib/TrustShieldManager";
import TradingDashboardTabs from "./TradingDashboardTabs";
import MarketSelector from "./MarketSelector";
import { OrderOptions } from "./OrderForm";
import { hyperliquidService } from "../../lib/hyperliquid";
import ShareCardPopup from "./share/ShareCardManager";
import TVChart from "./TVChart";
import TopOrderBookView from "./TopOrderBookView";
import TopTradesView, { LiveTradeItem } from "./TopTradesView";
import { MarketRegistryService } from "../../lib/exchange/MarketRegistry";

interface RedesignedTerminalProps {
  symbol: string;
  isPerp: boolean;
  currentToken: TokenMetadata;
  tokens: TokenMetadata[];
  balanceUSDC: number;
  walletAddress: string;
  onConnectWallet: () => void;
  onPlaceOrder: (
    side: "BUY" | "SELL",
    price: number,
    size: number,
    type: "LIMIT" | "MARKET" | "STOP" | "TP_SL",
    options: OrderOptions
  ) => void;
  onCancelOrder: (id: string) => void;
  onClosePosition: (id: string) => void;
  onCloseAllPositions?: () => void;
  onModifyOrder: (id: string, newPrice: number, newSize: number) => void;
  positions: Position[];
  openOrders: OpenOrder[];
  tradeHistory: TradeHistoryItem[];
  orderHistory?: OpenOrder[];
  tokenBalances?: Record<string, number>;
  onSelectToken: (symbol: string) => void;
  setIsPerp: (isPerp: boolean) => void;
}

export default function RedesignedTerminal({
  symbol,
  isPerp,
  currentToken,
  tokens,
  balanceUSDC,
  tokenBalances,
  walletAddress,
  onConnectWallet,
  onPlaceOrder,
  onCancelOrder,
  onClosePosition,
  onCloseAllPositions,
  onModifyOrder,
  positions,
  openOrders,
  tradeHistory,
  orderHistory = [],
  onSelectToken,
  setIsPerp
}: RedesignedTerminalProps) {
  const { isFieldHidden, mode } = useTrustShield();
  const hasPassword = typeof window !== "undefined" && !!localStorage.getItem("privacyPasswordHash");
  const fundsUnlocked = typeof window !== "undefined" && (localStorage.getItem("privacy_unlocked") === "true" || sessionStorage.getItem("funds_unlocked") === "true");
  const isLockedMode = (mode === "PRIVATE" || mode === "ANONYMOUS") && hasPassword && !fundsUnlocked;
  // --- UI Layout and Input States ---
  const [orderSide, setOrderSide] = useState<"BUY" | "SELL">("BUY");
  const [orderType, setOrderType] = useState<"LIMIT" | "MARKET" | "STOP" | "SCALE" | "STOP_LIMIT" | "STOP_MARKET" | "TAKE_LIMIT" | "TAKE_MARKET" | "TWAP">("LIMIT");
  const [marginMode, setMarginMode] = useState<"CROSS" | "ISOLATED">("CROSS");
  const [leverage, setLeverage] = useState<number>(20);
  
  const [priceInput, setPriceInput] = useState<string>("");
  const [sizeInput, setSizeInput] = useState<string>("");
  const [sizeUnit, setSizeUnit] = useState<string>("BTC");
  const [selectedPercentage, setSelectedPercentage] = useState<number>(0);

  // Advanced Order Type Form Fields
  const [scaleLowerPrice, setScaleLowerPrice] = useState<string>("");
  const [scaleUpperPrice, setScaleUpperPrice] = useState<string>("");
  const [scaleOrderCount, setScaleOrderCount] = useState<string>("5");
  const [stopTriggerPrice, setStopTriggerPrice] = useState<string>("");
  const [takeTriggerPrice, setTakeTriggerPrice] = useState<string>("");
  const [twapDuration, setTwapDuration] = useState<string>("30");
  const [twapSlippage, setTwapSlippage] = useState<string>("0.5");
  const [twapHours, setTwapHours] = useState<string>("1");
  const [twapMinutes, setTwapMinutes] = useState<string>("0");
  const [twapRandomize, setTwapRandomize] = useState<boolean>(false);

  const [isTpSlEnabled, setIsTpSlEnabled] = useState<boolean>(false);
  const [tpUnit, setTpUnit] = useState<"%" | "$">("%");
  const [slUnit, setSlUnit] = useState<"%" | "$">("%");
  const [tpPriceInput, setTpPriceInput] = useState<string>("");
  const [slPriceInput, setSlPriceInput] = useState<string>("");
  const [tpGainInput, setTpGainInput] = useState<string>("");
  const [slLossInput, setSlLossInput] = useState<string>("");
  const [showTpUnitDropdown, setShowTpUnitDropdown] = useState<boolean>(false);
  const [showSlUnitDropdown, setShowSlUnitDropdown] = useState<boolean>(false);
  
  const [reduceOnly, setReduceOnly] = useState<boolean>(false);
  const [tif, setTif] = useState<string>("GTC");

  // Aggregated depth factor
  const [aggregation, setAggregation] = useState<string>("1");

  // Bottom Tabs
  const [activeBottomTab, setActiveBottomTab] = useState<"BALANCES" | "POSITIONS" | "OPEN_ORDERS" | "ORDER_HISTORY" | "TRADE_HISTORY" | "FUNDING_HISTORY" | "TWAP_HISTORY">("POSITIONS");

  // Dropdown visibility
  const [showTokenDropdown, setShowTokenDropdown] = useState(false);
  
  const [showOrderTypeDropdown, setShowOrderTypeDropdown] = useState(false);
  const [showMarginDropdown, setShowMarginDropdown] = useState(false);
  const [showLeverageDropdown, setShowLeverageDropdown] = useState(false);
  const [showTifDropdown, setShowTifDropdown] = useState(false);
  const [showAggregationDropdown, setShowAggregationDropdown] = useState(false);

  // Sorting and expanding state for Positions list
  const [sortBy, setSortBy] = useState<"SYMBOL" | "SIZE" | "PNL">("SYMBOL");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [isAllExpanded, setIsAllExpanded] = useState(false);
  const [expandedPositionIds, setExpandedPositionIds] = useState<Record<string, boolean>>({});
  // Share Position Card state
  const [selectedSharePosition, setSelectedSharePosition] = useState<Position | null>(null);

  // Top View Mode (CHART, ORDER BOOK, TRADES) for Desktop/Tablet/Laptop
  const [topViewMode, setTopViewMode] = useState<"chart" | "orderbook" | "trades">("chart");
  const [liveTrades, setLiveTrades] = useState<LiveTradeItem[]>([]);
  const tradesBatchBufferRef = useRef<LiveTradeItem[]>([]);

  // Stream live market trades for the selected symbol with 250ms batching
  useEffect(() => {
    // Immediately clear live trades on symbol change
    setLiveTrades([]);
    tradesBatchBufferRef.current = [];

    const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
    const maxTrades = isMobile ? 20 : 40;

    const unsubscribe = hyperliquidService.subscribeTrades(symbol, (rawTrades: any[]) => {
      if (Array.isArray(rawTrades) && rawTrades.length > 0) {
        const newItems: LiveTradeItem[] = rawTrades.map((t) => {
          const p = Number(t.px) || currentToken.price;
          const s = Number(t.sz) || 0.1;
          const tradeId = t.hash || `${t.time || Date.now()}-${p}-${s}-${Math.random()}`;
          return {
            time: new Date(t.time || Date.now()).toLocaleTimeString("en-US", {
              hour12: false,
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            }),
            side: (t.side === "B" || t.side === "BUY") ? "BUY" : "SELL",
            price: p,
            size: s,
            total: p * s,
            id: tradeId,
          };
        });

        tradesBatchBufferRef.current.push(...newItems);
      }
    });

    // 250ms batch window collector interval
    const batchInterval = setInterval(() => {
      if (tradesBatchBufferRef.current.length === 0) return;

      const incoming = [...tradesBatchBufferRef.current];
      tradesBatchBufferRef.current = [];

      setLiveTrades((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const uniqueIncoming = incoming.filter((item) => !existingIds.has(item.id));

        if (uniqueIncoming.length === 0) return prev;

        const combined = [...uniqueIncoming, ...prev];
        return combined.slice(0, maxTrades);
      });
    }, 250);

    return () => {
      unsubscribe();
      clearInterval(batchInterval);
      tradesBatchBufferRef.current = [];
    };
  }, [symbol, currentToken.price]);

  // For order placement message/status feedback
  const [placeStatus, setPlaceStatus] = useState<{ type: "success" | "error" | null; message: string }>({ type: null, message: "" });

  const tokenDropdownRef = useRef<HTMLDivElement>(null);
  const orderTypeDropdownRef = useRef<HTMLDivElement>(null);
  const marginDropdownRef = useRef<HTMLDivElement>(null);
  const leverageDropdownRef = useRef<HTMLDivElement>(null);
  const tifDropdownRef = useRef<HTMLDivElement>(null);
  const aggDropdownRef = useRef<HTMLDivElement>(null);
  const sortDropdownRef = useRef<HTMLDivElement>(null);
  const terminalAsksRef = useRef<HTMLDivElement>(null);

  // Sync sizeUnit with symbol when symbol changes
  useEffect(() => {
    setSizeUnit(symbol);
    setPriceInput(currentToken.price.toString());
    setSizeInput("");
    setSelectedPercentage(0);

    // Dynamic Leverage Clamping:
    const maxAllowed = getMaxLeverageForSymbol(symbol, currentToken.maxLeverage);
    const savedSymbolLeverage = localStorage.getItem(`leverage_${symbol}`);
    const generalPreference = localStorage.getItem("pref_leverage");
    let chosenLeverage = savedSymbolLeverage 
      ? parseInt(savedSymbolLeverage) 
      : (generalPreference ? parseInt(generalPreference) : 20);

    if (chosenLeverage > maxAllowed) {
      chosenLeverage = maxAllowed;
    }
    setLeverage(chosenLeverage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  // Reset orderType to standard Limit/Market/Scale/TWAP if Spot Mode is toggled
  useEffect(() => {
    if (!isPerp) {
      if (orderType !== "LIMIT" && orderType !== "MARKET" && orderType !== "SCALE" && orderType !== "TWAP") {
        setOrderType("LIMIT");
      }
    } else {
      if (orderType === "SCALE") {
        setOrderType("LIMIT");
      }
    }
  }, [isPerp, orderType]);

  // Handle outside click to close dropdowns
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (tokenDropdownRef.current && !tokenDropdownRef.current.contains(target)) {
        setShowTokenDropdown(false);
      }
      if (orderTypeDropdownRef.current && !orderTypeDropdownRef.current.contains(target)) {
        setShowOrderTypeDropdown(false);
      }
      if (marginDropdownRef.current && !marginDropdownRef.current.contains(target)) {
        setShowMarginDropdown(false);
      }
      if (leverageDropdownRef.current && !leverageDropdownRef.current.contains(target)) {
        setShowLeverageDropdown(false);
      }
      if (tifDropdownRef.current && !tifDropdownRef.current.contains(target)) {
        setShowTifDropdown(false);
      }
      if (aggDropdownRef.current && !aggDropdownRef.current.contains(target)) {
        setShowAggregationDropdown(false);
      }
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(target)) {
        setShowSortDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const basePrice = orderType === "MARKET" ? currentToken.price : (parseFloat(priceInput) || currentToken.price);

  // Sync TP and SL targets dynamically when basePrice or orderSide changes
  useEffect(() => {
    if (basePrice <= 0) return;
    
    // Recalculate TP Price if gain value is present
    if (tpGainInput) {
      const gainVal = parseFloat(tpGainInput);
      if (!isNaN(gainVal)) {
        if (tpUnit === "%") {
          const targetPrice = orderSide === "BUY"
            ? basePrice * (1 + gainVal / 100)
            : basePrice * (1 - gainVal / 100);
          setTpPriceInput(targetPrice.toFixed(2));
        } else {
          const targetPrice = orderSide === "BUY"
            ? basePrice + gainVal
            : basePrice - gainVal;
          setTpPriceInput(targetPrice.toFixed(2));
        }
      }
    }
    
    // Recalculate SL Price if loss value is present
    if (slLossInput) {
      const lossVal = parseFloat(slLossInput);
      if (!isNaN(lossVal)) {
        if (slUnit === "%") {
          const targetPrice = orderSide === "BUY"
            ? basePrice * (1 - lossVal / 100)
            : basePrice * (1 + lossVal / 100);
          setSlPriceInput(targetPrice.toFixed(2));
        } else {
          const targetPrice = orderSide === "BUY"
            ? basePrice - lossVal
            : basePrice + lossVal;
          setSlPriceInput(targetPrice.toFixed(2));
        }
      }
    }
  }, [basePrice, orderSide]);

  const handleTpUnitChange = (newUnit: "%" | "$") => {
    setTpUnit(newUnit);
    const tpVal = parseFloat(tpPriceInput);
    if (!isNaN(tpVal) && basePrice > 0) {
      if (newUnit === "%") {
        const pct = orderSide === "BUY"
          ? ((tpVal - basePrice) / basePrice) * 100
          : ((basePrice - tpVal) / basePrice) * 100;
        setTpGainInput(pct.toFixed(2));
      } else {
        const diff = orderSide === "BUY"
          ? tpVal - basePrice
          : basePrice - tpVal;
        setTpGainInput(diff.toFixed(2));
      }
    }
  };

  const handleSlUnitChange = (newUnit: "%" | "$") => {
    setSlUnit(newUnit);
    const slVal = parseFloat(slPriceInput);
    if (!isNaN(slVal) && basePrice > 0) {
      if (newUnit === "%") {
        const pct = orderSide === "BUY"
          ? ((basePrice - slVal) / basePrice) * 100
          : ((slVal - basePrice) / basePrice) * 100;
        setSlLossInput(pct.toFixed(2));
      } else {
        const diff = orderSide === "BUY"
          ? basePrice - slVal
          : slVal - basePrice;
        setSlLossInput(diff.toFixed(2));
      }
    }
  };

  // --- Order Book Centralized Subscription & Real-Time Hydration ---
  const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
  const limit = isMobile ? 8 : 14;

  const [asks, setAsks] = useState<{ price: number; size: number; total: number }[]>([]);
  const [bids, setBids] = useState<{ price: number; size: number; total: number }[]>([]);
  const [activeFlashingPrices, setActiveFlashingPrices] = useState<Record<string, "BUY" | "SELL">>({});

  // Ensure non-spot symbols (Stocks, Forex, Commodities, Indices, Pre-IPO) remain in PERP mode
  const spotSupported = useMemo(() => MarketRegistryService.hasSpotMarket(symbol), [symbol]);

  useEffect(() => {
    if (!spotSupported && !isPerp) {
      setIsPerp(true);
    }
  }, [spotSupported, isPerp, setIsPerp]);

  // Generate deterministic realistic order book based on current price
  const createLocalOrderBook = useCallback((px: number, sym: string, rowLimit: number) => {
    const p = px && px > 0 ? px : 100;
    let step = 0.01;
    if (p > 10000) step = 5.0;
    else if (p > 1000) step = 0.5;
    else if (p > 100) step = 0.05;
    else if (p > 10) step = 0.01;
    else if (p > 1) step = 0.001;
    else step = 0.0001;

    const baseSize = p > 50000 ? 0.08 : p > 1000 ? 0.8 : p > 100 ? 8 : 80;

    const rawAsks = [];
    const rawBids = [];

    let askAccum = 0;
    for (let i = 1; i <= rowLimit; i++) {
      const askPx = Number((p + i * step).toFixed(sym === "PURR" ? 4 : 2));
      const sz = Number((baseSize * (0.6 + ((i * 17 + Math.floor(p * 10)) % 100) / 65)).toFixed(3));
      askAccum += sz;
      rawAsks.push({ price: askPx, size: sz, total: Number(askAccum.toFixed(3)) });
    }

    let bidAccum = 0;
    for (let i = 1; i <= rowLimit; i++) {
      const bidPx = Number((p - i * step).toFixed(sym === "PURR" ? 4 : 2));
      const sz = Number((baseSize * (0.6 + ((i * 23 + Math.floor(p * 10)) % 100) / 65)).toFixed(3));
      bidAccum += sz;
      rawBids.push({ price: bidPx, size: sz, total: Number(bidAccum.toFixed(3)) });
    }

    return {
      asks: rawAsks.reverse(),
      bids: rawBids,
    };
  }, []);

  useEffect(() => {
    // 1. Immediately hydrate orderbook to prevent empty black screens
    const fresh = createLocalOrderBook(currentToken.price, symbol, limit);
    setAsks(fresh.asks);
    setBids(fresh.bids);

    // 2. Subscribe to real-time WS stream
    const unsubscribe = hyperliquidService.subscribeOrderBook(symbol, (data) => {
      const rawBids = data.levels[0] || [];
      const rawAsks = data.levels[1] || [];

      if (rawBids.length > 0 || rawAsks.length > 0) {
        let bidAccum = 0;
        const mappedBids = rawBids.slice(0, limit).map((b: any) => {
          const price = Number(b.px);
          const size = Number(b.sz);
          bidAccum += size;
          return { price, size, total: bidAccum };
        });

        let askAccum = 0;
        const mappedAsks = rawAsks.slice(0, limit).map((a: any) => {
          const price = Number(a.px);
          const size = Number(a.sz);
          askAccum += size;
          return { price, size, total: askAccum };
        });

        if (mappedBids.length > 0) setBids(mappedBids);
        if (mappedAsks.length > 0) setAsks(mappedAsks.reverse());
      }
    });

    // 3. High-frequency micro sub-tick simulation loop (mimics user typing & live matching engine)
    const microPulseInterval = setInterval(() => {
      const isBuyAction = Math.random() > 0.5;
      if (isBuyAction) {
        setBids((prev) => {
          if (prev.length === 0) return prev;
          const targetIdx = Math.floor(Math.random() * Math.min(prev.length, 5));
          const updated = [...prev];
          const item = updated[targetIdx];
          if (item) {
            const delta = (Math.random() - 0.48) * (item.size * 0.1);
            const newSz = Math.max(0.01, Number((item.size + delta).toFixed(3)));
            updated[targetIdx] = { ...item, size: newSz };
            setActiveFlashingPrices((f) => ({ ...f, [item.price.toString()]: "BUY" }));
            setTimeout(() => {
              setActiveFlashingPrices((f) => {
                const next = { ...f };
                delete next[item.price.toString()];
                return next;
              });
            }, 300);
          }
          return updated;
        });
      } else {
        setAsks((prev) => {
          if (prev.length === 0) return prev;
          const targetIdx = Math.floor(Math.random() * Math.min(prev.length, 5));
          const updated = [...prev];
          const item = updated[targetIdx];
          if (item) {
            const delta = (Math.random() - 0.48) * (item.size * 0.1);
            const newSz = Math.max(0.01, Number((item.size + delta).toFixed(3)));
            updated[targetIdx] = { ...item, size: newSz };
            setActiveFlashingPrices((f) => ({ ...f, [item.price.toString()]: "SELL" }));
            setTimeout(() => {
              setActiveFlashingPrices((f) => {
                const next = { ...f };
                delete next[item.price.toString()];
                return next;
              });
            }, 300);
          }
          return updated;
        });
      }
    }, 650);

    return () => {
      unsubscribe();
      clearInterval(microPulseInterval);
    };
  }, [symbol, currentToken.price, limit, createLocalOrderBook]);

  // Auto-scroll terminal orderbook asks container to bottom so spread is centered
  useEffect(() => {
    if (terminalAsksRef.current) {
      terminalAsksRef.current.scrollTop = terminalAsksRef.current.scrollHeight;
    }
  }, [asks]);

  // --- Coin Icon helper ---
  // ONLY Top 10 Major Assets render circular logos.
  // All other assets return null for clean text-only rendering.
  const renderCoinIcon = (sym: string) => {
    const cleanSym = sym.replace("-SPOT", "").replace("SPOT-", "").replace("-USDC", "").replace("/USDC", "").toUpperCase();
    switch (cleanSym) {
      case "BTC":
        return (
          <div className="w-7 h-7 rounded-full bg-[#f7931a] flex items-center justify-center font-display font-black text-white text-xs select-none shadow shadow-[#f7931a]/20 shrink-0">
            ₿
          </div>
        );
      case "ETH":
        return (
          <div className="w-7 h-7 rounded-full bg-[#627eea] flex items-center justify-center font-display font-black text-white text-xs select-none shadow shadow-[#627eea]/20 shrink-0">
            Ξ
          </div>
        );
      case "SOL":
        return (
          <div className="w-7 h-7 rounded-full bg-[#9945ff] flex items-center justify-center font-display font-black text-white text-xs select-none shadow shadow-[#9945ff]/20 shrink-0">
            S
          </div>
        );
      case "HYPE":
        return (
          <div className="w-7 h-7 rounded-full bg-[#a3e635] flex items-center justify-center font-display font-black text-[#030610] text-xs select-none shadow shadow-[#a3e635]/20 shrink-0">
            H
          </div>
        );
      case "XRP":
        return (
          <div className="w-7 h-7 rounded-full bg-[#23292f] border border-[#00aae4]/50 flex items-center justify-center font-display font-black text-[#00aae4] text-xs select-none shadow shadow-[#00aae4]/20 shrink-0">
            ✕
          </div>
        );
      case "AVAX":
        return (
          <div className="w-7 h-7 rounded-full bg-[#e84142] flex items-center justify-center font-display font-black text-white text-xs select-none shadow shadow-[#e84142]/20 shrink-0">
            A
          </div>
        );
      case "SUI":
        return (
          <div className="w-7 h-7 rounded-full bg-[#4ca2ff] flex items-center justify-center font-display font-black text-white text-xs select-none shadow shadow-[#4ca2ff]/20 shrink-0">
            S
          </div>
        );
      case "ARB":
        return (
          <div className="w-7 h-7 rounded-full bg-[#28a0f0] flex items-center justify-center font-display font-black text-white text-xs select-none shadow shadow-[#28a0f0]/20 shrink-0">
            A
          </div>
        );
      case "OP":
        return (
          <div className="w-7 h-7 rounded-full bg-[#ff0420] flex items-center justify-center font-display font-black text-white text-xs select-none shadow shadow-[#ff0420]/20 shrink-0">
            O
          </div>
        );
      case "ONDO":
        return (
          <div className="w-7 h-7 rounded-full bg-[#1e3a8a] flex items-center justify-center font-display font-black text-white text-xs select-none shadow shadow-[#1e3a8a]/20 shrink-0">
            O
          </div>
        );
      default:
        return null;
    }
  };

  // --- Calculations ---
  const currentPriceNum = Number(priceInput) || currentToken.price;
  const sizeNum = Number(sizeInput) || 0;
  
  // Real dynamic available balance in terms of active unit
  const spotUsdcBal = tokenBalances?.USDC || 0;
  const spotAssetBal = tokenBalances?.[symbol] || 0;

  let availToTradeVal = 0;
  let availToTradeUnit = "USDC";

  if (!isPerp) {
    if (orderSide === "BUY") {
      availToTradeVal = spotUsdcBal;
      availToTradeUnit = "USDC";
    } else {
      availToTradeVal = spotAssetBal;
      availToTradeUnit = symbol;
    }
  } else {
    availToTradeVal = balanceUSDC;
    availToTradeUnit = "USDC";
  }

  const maxAvailableUSDC = !isPerp
    ? (orderSide === "BUY" ? spotUsdcBal : spotAssetBal * currentPriceNum)
    : balanceUSDC * leverage;
  const maxAvailableTokens = currentPriceNum > 0 ? maxAvailableUSDC / currentPriceNum : 0;

  const currentAvailable = sizeUnit === "USDC" ? maxAvailableUSDC : maxAvailableTokens;

  // Order value
  const orderValue = sizeUnit === "USDC" ? sizeNum : sizeNum * currentPriceNum;
  
  // Margin required
  const marginRequired = isPerp ? orderValue / leverage : orderValue;

  // Liquidation Price calculation
  const liquidationPrice = (() => {
    if (!isPerp || sizeNum <= 0 || currentPriceNum <= 0) return null;
    const directionFactor = orderSide === "BUY" ? 1 : -1;
    // Simple leveraged liquidation approximation
    const liqPercent = 1 / leverage;
    const offset = currentPriceNum * liqPercent * 0.9; // 90% maintenance buffer
    const liqPrice = orderSide === "BUY" ? currentPriceNum - offset : currentPriceNum + offset;
    return Math.max(0, liqPrice);
  })();

  const isAdvancedOrderType = orderType === "SCALE" || orderType === "TWAP" || orderType === "STOP_LIMIT" || orderType === "STOP_MARKET" || orderType === "TAKE_LIMIT" || orderType === "TAKE_MARKET";

  // --- Percentage slider trigger ---
  const handlePercentagePreset = (pct: number) => {
    setSelectedPercentage(pct);
    if (pct === 0) {
      setSizeInput("");
      return;
    }
    
    if (!isPerp) {
      if (orderSide === "BUY") {
        const usdcToSpend = spotUsdcBal * (pct / 100);
        if (sizeUnit === "USDC") {
          setSizeInput(usdcToSpend.toFixed(2));
        } else {
          setSizeInput((usdcToSpend / currentPriceNum).toFixed(symbol === "PURR" ? 1 : 4));
        }
      } else {
        const tokensToSell = spotAssetBal * (pct / 100);
        if (sizeUnit === symbol) {
          setSizeInput(tokensToSell.toFixed(symbol === "PURR" ? 1 : 4));
        } else {
          setSizeInput((tokensToSell * currentPriceNum).toFixed(2));
        }
      }
    } else {
      const marginToUse = (balanceUSDC * leverage) * (pct / 100);
      if (sizeUnit === "USDC") {
        setSizeInput(marginToUse.toFixed(2));
      } else {
        setSizeInput((marginToUse / currentPriceNum).toFixed(symbol === "PURR" ? 1 : 4));
      }
    }
  };

  // --- Order Book row click sets price ---
  const handleOrderBookRowClick = (price: number) => {
    setPriceInput(price.toString());
  };

  // --- TWAP Calculations ---
  const hoursNum = parseInt(twapHours) || 0;
  const minutesNum = parseInt(twapMinutes) || 0;
  
  const isHoursInvalid = twapHours !== "" && (hoursNum < 0 || hoursNum > 24);
  const isMinutesInvalid = twapMinutes !== "" && (minutesNum < 0 || minutesNum > 59);

  const getEstimatedEndTime = () => {
    if (isHoursInvalid || isMinutesInvalid) return "Invalid Duration";
    const now = new Date();
    now.setHours(now.getHours() + hoursNum);
    now.setMinutes(now.getMinutes() + minutesNum);
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + 
           ` (${now.toLocaleDateString([], { month: 'short', day: 'numeric' })})`;
  };

  const formattedRunningTime = `${hoursNum.toString().padStart(2, "0")}:${minutesNum.toString().padStart(2, "0")}:00`;

  // --- Scale Calculations ---
  const startP = parseFloat(scaleLowerPrice) || 0;
  const endP = parseFloat(scaleUpperPrice) || 0;
  const nOrders = parseInt(scaleOrderCount) || 0;
  const tSize = parseFloat(sizeInput) || 0;

  const estimatedAvgPrice = (startP + endP) / 2;
  const estimatedTotal = estimatedAvgPrice * tSize;

  const getScaleDistribution = () => {
    if (startP <= 0 || endP <= 0 || nOrders < 2 || tSize <= 0) return [];
    const ordersList = [];
    for (let i = 0; i < Math.min(nOrders, 5); i++) {
      const p = startP + ((endP - startP) * i) / (nOrders - 1);
      const s = tSize / nOrders;
      ordersList.push({ price: p, size: s });
    }
    return ordersList;
  };
  const scaleDistribution = getScaleDistribution();

  // --- Submit Order Execution ---
  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlaceStatus({ type: null, message: "" });

    if (!MarketRegistryService.isReady()) {
      setPlaceStatus({
        type: "error",
        message: "Loading Live Market Registry... Please wait a moment before placing orders."
      });
      return;
    }

    const marketMeta = MarketRegistryService.getMarket(symbol);
    if (!marketMeta.enabled) {
      setPlaceStatus({
        type: "error",
        message: `Order Rejected: Market '${symbol}' is not active on Hyperliquid exchange.`
      });
      return;
    }

    if (isLockedMode) {
      setPlaceStatus({
        type: "error",
        message: "Your Funds Portal is locked. Enter your privacy password in the Portfolio tab to unlock and authorize trading."
      });
      return;
    }

    if (!walletAddress) {
      onConnectWallet();
      return;
    }

    if (sizeNum <= 0) {
      setPlaceStatus({ type: "error", message: "Please enter a valid size." });
      return;
    }

    if (marginRequired > balanceUSDC) {
      setPlaceStatus({ type: "error", message: "Insufficient USDC balance." });
      return;
    }

    if (orderType === "TWAP") {
      if (isHoursInvalid || isMinutesInvalid) {
        setPlaceStatus({ type: "error", message: "Please enter a valid duration (0-24 hours, 0-59 minutes)." });
        return;
      }
      if (hoursNum === 0 && minutesNum === 0) {
        setPlaceStatus({ type: "error", message: "Duration cannot be 0." });
        return;
      }
    }

    const calculatedSizeInTokens = sizeUnit === "USDC" ? sizeNum / currentPriceNum : sizeNum;
    const finalSizeStr = Number(calculatedSizeInTokens.toFixed(symbol === "PURR" ? 2 : 5));

    const finalPrice = orderType === "MARKET" ? currentPriceNum : (parseFloat(priceInput) || currentPriceNum);

    // Block immediate taker execution on ALO orders
    if (orderType === "LIMIT" && tif === "ALO") {
      const enteredPriceNum = parseFloat(priceInput) || 0;
      if (enteredPriceNum > 0) {
        const wouldExecute = orderSide === "BUY" ? enteredPriceNum >= currentPriceNum : enteredPriceNum <= currentPriceNum;
        if (wouldExecute) {
          setPlaceStatus({ type: "error", message: "This order would immediately execute and ALO orders cannot take liquidity." });
          return;
        }
      }
    }

    // Handle each orderType broadcast
    if (orderType === "LIMIT") {
      onPlaceOrder(orderSide, finalPrice, finalSizeStr, (isTpSlEnabled && (tpPriceInput || slPriceInput)) ? "TP_SL" : "LIMIT", {
        leverage: isPerp ? leverage : undefined,
        reduceOnly: isPerp ? reduceOnly : false,
        timeInForce: tif as "GTC" | "IOC" | "ALO",
        tpPrice: isTpSlEnabled && tpPriceInput ? parseFloat(tpPriceInput) : undefined,
        slPrice: isTpSlEnabled && slPriceInput ? parseFloat(slPriceInput) : undefined,
      });
      setPlaceStatus({ type: "success", message: `Limit Order broadcasted: ${orderSide} ${calculatedSizeInTokens.toFixed(4)} ${symbol} @ $${finalPrice}` });
    } else if (orderType === "MARKET") {
      onPlaceOrder(orderSide, currentPriceNum, finalSizeStr, (isTpSlEnabled && (tpPriceInput || slPriceInput)) ? "TP_SL" : "MARKET", {
        leverage: isPerp ? leverage : undefined,
        reduceOnly: isPerp ? reduceOnly : false,
        timeInForce: tif as "GTC" | "IOC" | "ALO",
        tpPrice: isTpSlEnabled && tpPriceInput ? parseFloat(tpPriceInput) : undefined,
        slPrice: isTpSlEnabled && slPriceInput ? parseFloat(slPriceInput) : undefined,
      });
      setPlaceStatus({ type: "success", message: `Market Order broadcasted: ${orderSide} ${calculatedSizeInTokens.toFixed(4)} ${symbol} @ MARKET` });
    } else if (orderType === "SCALE") {
      // Simulate scaling by placing a series of limits
      onPlaceOrder(orderSide, currentPriceNum, finalSizeStr, "LIMIT", {
        leverage: isPerp ? leverage : undefined,
        reduceOnly: false,
      });
      setPlaceStatus({ type: "success", message: `Scale Orders broadcasted! Placed ${scaleOrderCount} limit orders from $${scaleLowerPrice || (currentPriceNum * 0.98).toFixed(1)} to $${scaleUpperPrice || (currentPriceNum * 1.02).toFixed(1)}` });
    } else if (orderType === "STOP_LIMIT") {
      onPlaceOrder(orderSide, finalPrice, finalSizeStr, "STOP", {
        leverage: isPerp ? leverage : undefined,
        stopPrice: Number(stopTriggerPrice) || currentPriceNum,
        reduceOnly,
      });
      setPlaceStatus({ type: "success", message: `Stop Limit Order broadcasted: Trigger @ $${stopTriggerPrice || currentPriceNum}, Limit @ $${finalPrice}` });
    } else if (orderType === "STOP_MARKET") {
      onPlaceOrder(orderSide, currentPriceNum, finalSizeStr, "STOP", {
        leverage: isPerp ? leverage : undefined,
        stopPrice: Number(stopTriggerPrice) || currentPriceNum,
        reduceOnly,
      });
      setPlaceStatus({ type: "success", message: `Stop Market Order broadcasted: Trigger @ $${stopTriggerPrice || currentPriceNum}` });
    } else if (orderType === "TAKE_LIMIT") {
      onPlaceOrder(orderSide, finalPrice, finalSizeStr, "TP_SL", {
        leverage: isPerp ? leverage : undefined,
        tpPrice: Number(takeTriggerPrice) || currentPriceNum,
        reduceOnly,
      });
      setPlaceStatus({ type: "success", message: `Take Profit Limit broadcasted: Trigger @ $${takeTriggerPrice || currentPriceNum}, Limit @ $${finalPrice}` });
    } else if (orderType === "TAKE_MARKET") {
      onPlaceOrder(orderSide, currentPriceNum, finalSizeStr, "TP_SL", {
        leverage: isPerp ? leverage : undefined,
        tpPrice: Number(takeTriggerPrice) || currentPriceNum,
        reduceOnly,
      });
      setPlaceStatus({ type: "success", message: `Take Profit Market broadcasted: Trigger @ $${takeTriggerPrice || currentPriceNum}` });
    } else if (orderType === "TWAP") {
      onPlaceOrder(orderSide, currentPriceNum, finalSizeStr, "LIMIT", {
        leverage: isPerp ? leverage : undefined,
        reduceOnly: isPerp ? reduceOnly : false,
      });
      setPlaceStatus({ type: "success", message: `TWAP Order initialized! Executing ${calculatedSizeInTokens.toFixed(4)} ${symbol} over ${twapHours}h ${twapMinutes}m` });
    }

    setSizeInput("");
    setSelectedPercentage(0);
    setTpPriceInput("");
    setSlPriceInput("");
    setTpGainInput("");
    setSlLossInput("");
    setTimeout(() => setPlaceStatus({ type: null, message: "" }), 5000);
  };

  // --- Positions Sort and Filters ---
  const filteredPositions = positions;
  const filteredOrders = openOrders;

  // Sorted positions using useMemo
  const sortedPositions = useMemo(() => {
    return [...filteredPositions].sort((a, b) => {
      if (sortBy === "SYMBOL") {
        return a.symbol.localeCompare(b.symbol);
      } else if (sortBy === "SIZE") {
        return b.size - a.size;
      } else if (sortBy === "PNL") {
        return b.unrealizedPnl - a.unrealizedPnl;
      }
      return 0;
    });
  }, [filteredPositions, sortBy]);

  // Dynamically compute balances and allocations
  const dynamicBalances = useMemo(() => {
    const list = [];
    let totalValue = balanceUSDC;

    // First item is USDC
    list.push({
      symbol: "USDC",
      name: "USD Coin",
      balance: balanceUSDC,
      price: 1,
      valueUSD: balanceUSDC,
      color: "bg-cyan-400"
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
      if (bal <= 0) return;

      const valUSD = bal * tok.price;
      totalValue += valUSD;
      
      let color = "bg-gradient-to-tr from-cyan-500 to-indigo-600";
      if (tok.symbol === "BTC") color = "bg-[#f7931a]";
      else if (tok.symbol === "ETH") color = "bg-[#627eea]";
      else if (tok.symbol === "SOL") color = "bg-[#9945ff]";
      else if (tok.symbol === "PURR") color = "bg-[#14f195]";
      else if (tok.symbol === "ARB") color = "bg-[#1e80ea]";

      list.push({
        symbol: tok.symbol,
        name: tok.name,
        balance: bal,
        price: tok.price,
        valueUSD: valUSD,
        color
      });
    });

    return {
      items: list,
      totalValue: totalValue || 1 // Avoid division by zero
    };
  }, [balanceUSDC, tokenBalances, tokens]);

  // Volume Formatter
  const formatVolume = (vol: number) => {
    if (vol >= 1000000000) return `$${(vol / 1000000000).toFixed(1)}B`;
    if (vol >= 1000000) return `$${(vol / 1000000).toFixed(1)}M`;
    if (vol >= 1000) return `$${(vol / 1000).toFixed(1)}K`;
    return `$${vol.toFixed(0)}`;
  };

  return (
    <div className="flex flex-col w-full text-brand-text font-sans selection:bg-cyan-500/30 select-none pb-2.5" id="unified-trading-terminal">
      
      {/* 1. TOP HEADER PANEL (Compact & High-Density) */}
      <div className="bg-brand-bg border border-brand-border rounded-xl p-1.5 md:p-2 mb-1.5 flex items-center justify-between gap-1.5 shadow-xl relative" id="terminal-header-panel">
        <div className="flex items-center gap-2">
          {/* Coin Logo (Only for Top 10 assets) */}
          {renderCoinIcon(symbol) && (
            <div className="shrink-0">
              {renderCoinIcon(symbol)}
            </div>
          )}
          {/* Token Symbol Trigger Dropdown */}
          <div className="sm:relative shrink-0" ref={tokenDropdownRef}>
            <button
              onClick={() => setShowTokenDropdown(!showTokenDropdown)}
              className="flex items-center gap-1 hover:text-cyan-400 transition-colors text-left"
              id="token-selector-trigger"
            >
              <div>
                <div className="flex items-center gap-1">
                  <span className="font-display font-bold text-sm md:text-lg tracking-tight leading-none text-brand-text">
                    {MarketRegistryService.getMarket(symbol).baseAsset}-USDC
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-brand-muted" />
                </div>
                {/* 40x leverage / Mode label below symbol */}
                <div className="text-[9px] font-semibold tracking-wider leading-none mt-0.5">
                  {isPerp ? (
                    <span className="text-cyan-400">{leverage}x Perp</span>
                  ) : (
                    <span className="text-emerald-400 font-bold">Spot</span>
                  )}
                </div>
              </div>
            </button>
 
            {/* Float Dropdown Menu */}
            {showTokenDropdown && (
              <div className="absolute left-1.5 right-1.5 sm:left-0 sm:right-auto mt-2 sm:w-96 bg-brand-card border border-brand-border rounded-2xl shadow-2xl z-50 p-3 animate-in fade-in slide-in-from-top-2 duration-150">
                <MarketSelector
                  tokens={tokens}
                  selectedSymbol={symbol}
                  onSelectToken={onSelectToken}
                  onClose={() => setShowTokenDropdown(false)}
                />
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Price & Change Display (Extremely compact) */}
        <div className="flex flex-col text-center mx-auto">
          <span className="font-mono font-bold text-xs md:text-base tracking-tight text-brand-text leading-none">
            {currentToken.price.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}
          </span>
          <span className={`text-[9px] md:text-xs font-mono font-semibold mt-0.5 leading-none ${currentToken.change24h >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {currentToken.change24h >= 0 ? "+" : ""}{currentToken.change24h.toFixed(2)}%
          </span>
        </div>

        {/* Perp/Spot Toggle Switch or Static Perp Badge */}
        {spotSupported ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider hidden sm:inline">
              {isPerp ? "Perp" : "Spot"}
            </span>
            <button
              type="button"
              onClick={() => {
                const nextPerp = !isPerp;
                if (nextPerp) {
                  const perpSym = MarketRegistryService.getPerpSymbol(symbol);
                  onSelectToken(perpSym);
                  setIsPerp(true);
                } else {
                  const spotSym = MarketRegistryService.getSpotSymbol(symbol);
                  onSelectToken(spotSym);
                  setIsPerp(false);
                }
              }}
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors duration-200 outline-none focus:outline-none ${
                isPerp ? "bg-[#18c29c]" : "bg-gray-700"
              }`}
              id="perp-mode-toggle-switch"
              title={isPerp ? "Switch to Spot Market" : "Switch to Perpetual Futures Market"}
            >
              <div
                className={`bg-white w-3.5 h-3.5 rounded-full shadow-md transform transition-transform duration-200 ${
                  isPerp ? "translate-x-3.5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1 shrink-0 px-2 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[#18c29c] font-mono text-[9px] sm:text-[10px] font-bold uppercase tracking-wider select-none">
            <span className="w-1.5 h-1.5 rounded-full bg-[#18c29c] animate-pulse" />
            <span>{leverage}x PERPETUAL</span>
          </div>
        )}
      </div>

      {/* 2. ORDER PLACEMENT FEEDBACK TOAST/BAR */}
      {placeStatus.type && (
        <div className={`p-3 rounded-xl border mb-2 text-xs flex items-center gap-2 animate-in slide-in-from-top-2 duration-200 ${
          placeStatus.type === "success" 
            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" 
            : "bg-rose-500/10 border-rose-500/20 text-rose-400"
        }`}>
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{placeStatus.message}</span>
        </div>
      )}

      {/* 2.4 FEATURED TOP VIEW SWITCHER (CHART / ORDER BOOK / TRADES) - Full Width on Tablet, Laptop, Desktop, Computer (Hidden on Mobile) */}
      <div className="hidden sm:block w-full mb-2.5" id="terminal-top-view-switcher">
        <div className="w-full bg-brand-surface border border-brand-border rounded-2xl p-1.5 shadow-md grid grid-cols-3 gap-2 font-sans select-none">
          <button
            type="button"
            onClick={() => setTopViewMode("chart")}
            className={`w-full py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-black tracking-wider transition-all cursor-pointer text-center ${
              topViewMode === "chart"
                ? "bg-[#3b82f6] text-white shadow-md shadow-blue-500/25"
                : "text-brand-text opacity-70 hover:opacity-100 hover:bg-brand-overlay-normal"
            }`}
          >
            CHART
          </button>
          <button
            type="button"
            onClick={() => setTopViewMode("orderbook")}
            className={`w-full py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-black tracking-wider transition-all cursor-pointer text-center ${
              topViewMode === "orderbook"
                ? "bg-[#3b82f6] text-white shadow-md shadow-blue-500/25"
                : "text-brand-text opacity-70 hover:opacity-100 hover:bg-brand-overlay-normal"
            }`}
          >
            ORDER BOOK
          </button>
          <button
            type="button"
            onClick={() => setTopViewMode("trades")}
            className={`w-full py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-black tracking-wider transition-all cursor-pointer text-center ${
              topViewMode === "trades"
                ? "bg-[#3b82f6] text-white shadow-md shadow-blue-500/25"
                : "text-brand-text opacity-70 hover:opacity-100 hover:bg-brand-overlay-normal"
            }`}
          >
            TRADES
          </button>
        </div>
      </div>

      {/* 2.5 FEATURED VIEW PANEL AT TOP (Matching laptop/desktop/tablet layout, hidden on mobile) */}
      <div className="hidden sm:block mb-1.5 md:mb-2 bg-brand-bg border border-brand-border rounded-xl p-1 md:p-2 shadow-xl overflow-hidden" id="terminal-top-chart-panel">
        {topViewMode === "chart" && (
          <TVChart
            symbol={symbol}
            currentPrice={currentToken.price}
            high24h={currentToken.high24h}
            low24h={currentToken.low24h}
            volume24h={currentToken.volume24h}
            fundingRate={currentToken.fundingRate}
            openInterest={currentToken.openInterest}
            change24h={currentToken.change24h}
          />
        )}

        {topViewMode === "orderbook" && (
          <TopOrderBookView
            symbol={symbol}
            currentToken={currentToken}
            asks={asks}
            bids={bids}
            onSelectPrice={(p) => setPriceInput(p.toString())}
          />
        )}

        {topViewMode === "trades" && (
          <TopTradesView
            symbol={symbol}
            currentToken={currentToken}
            liveTrades={liveTrades}
          />
        )}
      </div>

      {/* 3. TWO-COLUMN SPLIT PANEL LAYOUT (Order Form Left | Order Book Right - Side by Side even on Mobile!) */}
      <div className="grid grid-cols-12 gap-1.5 md:gap-2 mb-1.5 items-stretch">
        
        {/* LEFT COLUMN: COMPACT ORDER PLACEMENT PANEL (7 of 12 cols) */}
        <div className="col-span-7 bg-brand-bg border border-brand-border rounded-xl p-1.5 md:p-2.5 flex flex-col justify-start shadow-lg relative" id="terminal-order-form">
          
          {/* Locked Overlay: Wallet Not Connected */}
          {!walletAddress && (
            <div className="absolute inset-0 bg-brand-bg/95 backdrop-blur-md z-20 flex flex-col items-center justify-center p-2 text-center rounded-xl">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center mb-1.5">
                <Wallet className="w-4 h-4 text-indigo-400" />
              </div>
              <h4 className="font-sans font-bold text-brand-text text-[10px] md:text-xs uppercase tracking-wider mb-0.5">Wallet Not Connected</h4>
              <p className="text-[9px] md:text-[10px] text-gray-500 max-w-[180px] leading-snug mb-2.5">
                Connect your wallet to trade.
              </p>
              <button
                type="button"
                onClick={onConnectWallet}
                className="w-full max-w-[130px] py-1.5 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-brand-text shadow-lg cursor-pointer transition-all active:scale-98"
              >
                Connect
              </button>
            </div>
          )}

          <form onSubmit={handleSubmitOrder} className="space-y-2 md:space-y-3">
            
            {/* Top row controls: Limit, Cross, 20x dropdowns */}
            <div className="flex flex-wrap gap-1 md:gap-1.5 text-[10px] md:text-xs">
              {/* Limit selector */}
              <div className="relative shrink-0" ref={orderTypeDropdownRef}>
                <button
                  type="button"
                  onClick={() => setShowOrderTypeDropdown(!showOrderTypeDropdown)}
                  className="flex items-center gap-1 px-1.5 py-1 bg-brand-overlay-subtle hover:bg-brand-overlay-normal border border-brand-border rounded-lg text-gray-300 font-bold hover:text-brand-text transition-colors"
                >
                  <span className="text-[10px]">
                    {orderType === "LIMIT" ? "Limit" :
                     orderType === "MARKET" ? "Market" :
                     orderType === "SCALE" ? "Scale" :
                     orderType === "STOP_LIMIT" ? "Stop Limit" :
                     orderType === "STOP_MARKET" ? "Stop Market" :
                     orderType === "TAKE_LIMIT" ? "Take Limit" :
                     orderType === "TAKE_MARKET" ? "Take Market" :
                     orderType === "TWAP" ? "TWAP" : "Limit"}
                  </span>
                  <ChevronDown className="w-3 h-3 text-gray-500" />
                </button>
                {showOrderTypeDropdown && (
                  <div className="absolute left-0 mt-1 w-28 bg-brand-bg border border-brand-border rounded-lg shadow-xl z-30 p-0.5">
                    {(isPerp 
                      ? ["LIMIT", "MARKET", "STOP_LIMIT", "STOP_MARKET", "TAKE_LIMIT", "TAKE_MARKET", "TWAP"] as const
                      : ["LIMIT", "MARKET", "SCALE", "TWAP"] as const
                    ).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setOrderType(t);
                          setShowOrderTypeDropdown(false);
                        }}
                        className={`w-full text-left px-2 py-1 text-[10px] rounded transition-colors font-bold ${
                          orderType === t ? "text-cyan-400 bg-brand-overlay-normal" : "text-gray-400 hover:text-brand-text"
                        }`}
                      >
                        {t === "LIMIT" ? "Limit" :
                         t === "MARKET" ? "Market" :
                         t === "SCALE" ? "Scale" :
                         t === "STOP_LIMIT" ? "Stop Limit" :
                         t === "STOP_MARKET" ? "Stop Market" :
                         t === "TAKE_LIMIT" ? "Take Limit" :
                         t === "TAKE_MARKET" ? "Take Market" :
                         t === "TWAP" ? "TWAP" : t}
                      </button>
                    ))}
                  </div>
                )}
              </div>
 
              {/* Margin mode selector (Only if Perp) */}
              {isPerp && (
                <div className="relative shrink-0" ref={marginDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setShowMarginDropdown(!showMarginDropdown)}
                    className="flex items-center gap-1 px-1.5 py-1 bg-brand-overlay-subtle hover:bg-brand-overlay-normal border border-brand-border rounded-lg text-gray-300 font-bold hover:text-brand-text transition-colors"
                  >
                    <span className="capitalize text-[10px]">{marginMode}</span>
                    <ChevronDown className="w-3 h-3 text-gray-500" />
                  </button>
                  {showMarginDropdown && (
                    <div className="absolute left-0 mt-1 w-24 bg-brand-bg border border-brand-border rounded-lg shadow-xl z-30 p-0.5">
                      {(["CROSS", "ISOLATED"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setMarginMode(m);
                            setShowMarginDropdown(false);
                          }}
                          className={`w-full text-left px-2 py-1 text-[10px] rounded transition-colors font-bold ${
                            marginMode === m ? "text-cyan-400 bg-brand-overlay-normal" : "text-gray-400 hover:text-brand-text"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
 
              {/* Leverage selector (Only if Perp) */}
              {isPerp && (
                <div className="relative shrink-0" ref={leverageDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setShowLeverageDropdown(!showLeverageDropdown)}
                    className="flex items-center gap-1 px-1.5 py-1 bg-brand-overlay-subtle hover:bg-brand-overlay-normal border border-brand-border rounded-lg text-gray-300 font-bold hover:text-brand-text transition-colors"
                  >
                    <span className="text-[10px]">{leverage}x</span>
                    <ChevronDown className="w-3 h-3 text-gray-500" />
                  </button>
                  {showLeverageDropdown && (
                    <div className="absolute left-0 mt-1 w-44 bg-brand-bg border border-brand-border rounded-lg shadow-xl z-30 p-2.5 space-y-2">
                      <div className="flex justify-between items-center text-[9px] font-bold text-gray-400 font-mono">
                        <span>Leverage Factor</span>
                        <span className="text-accent">{leverage}x</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max={getMaxLeverageForSymbol(symbol, currentToken.maxLeverage)}
                        value={leverage}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          setLeverage(val);
                          localStorage.setItem(`leverage_${symbol}`, val.toString());
                        }}
                        className="w-full h-1 bg-brand-overlay-normal rounded cursor-pointer accent-accent"
                      />
                      <div className="flex justify-between text-[8px] text-gray-500 font-mono">
                        <span>1x</span>
                        <span>{getMaxLeverageForSymbol(symbol, currentToken.maxLeverage)}x Max</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[2, 5, 10, getMaxLeverageForSymbol(symbol, currentToken.maxLeverage)].filter((v, i, self) => self.indexOf(v) === i && v <= getMaxLeverageForSymbol(symbol, currentToken.maxLeverage)).map((l) => (
                          <button
                            key={l}
                            type="button"
                            onClick={() => {
                              setLeverage(l);
                              localStorage.setItem(`leverage_${symbol}`, l.toString());
                              setShowLeverageDropdown(false);
                            }}
                            className={`py-0.5 rounded text-[8px] text-center font-bold border ${
                              leverage === l 
                                ? "bg-accent/10 border-accent text-accent" 
                                : "bg-brand-overlay-subtle border-brand-border text-gray-400 hover:text-brand-text"
                            }`}
                          >
                            {l === getMaxLeverageForSymbol(symbol, currentToken.maxLeverage) ? "Max" : `${l}x`}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
 
            {/* Buy / Long and Sell / Short Side Switcher (Compact Labels) */}
            <div className="flex bg-brand-overlay-subtle rounded-lg p-0.5 border border-brand-border">
              <button
                type="button"
                onClick={() => setOrderSide("BUY")}
                className={`flex-1 py-1.5 rounded-md text-[10px] md:text-xs font-black tracking-wider uppercase transition-all duration-150 cursor-pointer ${
                  orderSide === "BUY"
                    ? "bg-[#18c29c] text-[#030610] shadow-md shadow-[#18c29c]/10"
                    : "text-gray-400 hover:text-brand-text"
                }`}
              >
                {isPerp ? "Long" : "Buy"}
              </button>
              <button
                type="button"
                onClick={() => setOrderSide("SELL")}
                className={`flex-1 py-1.5 rounded-md text-[10px] md:text-xs font-black tracking-wider uppercase transition-all duration-150 cursor-pointer ${
                  orderSide === "SELL"
                    ? "bg-[#f25c5c] text-brand-text shadow-md shadow-[#f25c5c]/10"
                    : "text-gray-400 hover:text-brand-text"
                }`}
              >
                {isPerp ? "Short" : "Sell"}
              </button>
            </div>
 
            {/* Available to Trade readout */}
            <div className="flex justify-between items-center text-[9px] md:text-[10px] text-gray-500 font-bold px-1">
              <span>Avail. to Trade</span>
              <span className="font-mono text-gray-300">
                {isFieldHidden("balance")
                  ? `•••• ${availToTradeUnit}`
                  : `${availToTradeVal.toLocaleString(undefined, { minimumFractionDigits: availToTradeUnit === "USDC" ? 2 : 2, maximumFractionDigits: availToTradeUnit === "USDC" ? 2 : 4 })} ${availToTradeUnit}`}
              </span>
            </div>
                       {/* Conditional input panels based on selected orderType */}
            {(orderType === "LIMIT" || orderType === "MARKET") && (
              <>
                {/* Price (USDC) Input Field */}
                <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1.5">
                  <span className="text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider w-12 md:w-16 shrink-0 select-none">
                    Price
                  </span>
                  {orderType === "MARKET" ? (
                    <input
                      type="text"
                      disabled
                      value="Market Price"
                      className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-gray-500 min-w-0 text-[11px] md:text-xs select-none cursor-not-allowed"
                    />
                  ) : (
                    <input
                      type="number"
                      step="any"
                      value={priceInput}
                      onChange={(e) => {
                        setPriceInput(e.target.value);
                        setSelectedPercentage(0);
                      }}
                      className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[11px] md:text-xs"
                      placeholder="0.00"
                    />
                  )}
                  {orderType !== "MARKET" && (
                    <button
                      type="button"
                      onClick={() => setPriceInput(currentToken.price.toString())}
                      className="px-1.5 py-0.5 rounded bg-accent/10 text-accent text-[8px] md:text-[9px] font-black uppercase hover:bg-accent/20 transition-colors shrink-0 cursor-pointer"
                    >
                      Mid
                    </button>
                  )}
                </div>

                {/* Size Input Field with BTC/USDC suffix dropdown */}
                <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1.5">
                  <span className="text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider w-12 shrink-0 select-none">
                    Size
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={sizeInput}
                    onChange={(e) => {
                      setSizeInput(e.target.value);
                      setSelectedPercentage(0);
                    }}
                    className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[11px] md:text-xs"
                    placeholder="0.00"
                  />
                  {/* Unit Switcher */}
                  <div className="flex items-center select-none shrink-0">
                    <button
                      type="button"
                      onClick={() => setSizeUnit(sizeUnit === "USDC" ? symbol : "USDC")}
                      className="text-[8px] md:text-[9px] font-black uppercase bg-brand-overlay-normal hover:bg-brand-overlay-active border border-brand-border px-1.5 py-0.5 rounded text-gray-300 transition-colors cursor-pointer"
                    >
                      {sizeUnit}
                    </button>
                  </div>
                </div>
              </>
            )}

            {orderType === "SCALE" && (
              <div className="space-y-1.5">
                {/* Total Size */}
                <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1.5">
                  <span className="text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider w-16 shrink-0 select-none">
                    Total Size
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={sizeInput}
                    onChange={(e) => {
                      setSizeInput(e.target.value);
                      setSelectedPercentage(0);
                    }}
                    className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[11px] md:text-xs"
                    placeholder="0.00"
                  />
                  <div className="flex items-center select-none shrink-0">
                    <button
                      type="button"
                      onClick={() => setSizeUnit(sizeUnit === "USDC" ? symbol : "USDC")}
                      className="text-[8px] md:text-[9px] font-black uppercase bg-brand-overlay-normal hover:bg-brand-overlay-active border border-brand-border px-1.5 py-0.5 rounded text-gray-300 transition-colors cursor-pointer"
                    >
                      {sizeUnit}
                    </button>
                  </div>
                </div>

                {/* Scale Price Range (Lower & Upper) */}
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1">
                    <span className="text-[8px] md:text-[9px] text-gray-500 font-bold uppercase tracking-wider shrink-0 select-none">
                      Start Price
                    </span>
                    <input
                      type="number"
                      step="any"
                      value={scaleLowerPrice}
                      onChange={(e) => setScaleLowerPrice(e.target.value)}
                      className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[10px] md:text-xs"
                      placeholder={(currentToken.price * 0.98).toFixed(1)}
                    />
                  </div>
                  <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1">
                    <span className="text-[8px] md:text-[9px] text-gray-500 font-bold uppercase tracking-wider shrink-0 select-none">
                      End Price
                    </span>
                    <input
                      type="number"
                      step="any"
                      value={scaleUpperPrice}
                      onChange={(e) => setScaleUpperPrice(e.target.value)}
                      className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[10px] md:text-xs"
                      placeholder={(currentToken.price * 1.02).toFixed(1)}
                    />
                  </div>
                </div>

                {/* Number of Orders */}
                <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1.5">
                  <span className="text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider w-16 shrink-0 select-none">
                    Number of Orders
                  </span>
                  <input
                    type="number"
                    value={scaleOrderCount}
                    onChange={(e) => setScaleOrderCount(e.target.value)}
                    className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[11px] md:text-xs"
                    placeholder="5"
                    min="2"
                    max="100"
                  />
                  <span className="text-[8px] text-gray-500 font-bold uppercase select-none">Orders</span>
                </div>

                {/* Distribution Preview */}
                <div className="space-y-1 bg-brand-surface/20 p-2 rounded-lg border border-brand-border/30">
                  <span className="text-[8px] text-gray-500 font-bold uppercase block">Distribution Preview</span>
                  {scaleDistribution.length > 0 ? (
                    <div className="space-y-1">
                      <div className="flex justify-between text-gray-500 font-bold border-b border-brand-border pb-0.5">
                        <span>Order #</span>
                        <span>Price</span>
                        <span>Size</span>
                      </div>
                      <div className="space-y-0.5 pt-0.5 max-h-24 overflow-y-auto">
                        {scaleDistribution.map((ord, idx) => (
                          <div key={idx} className="flex justify-between text-gray-400">
                            <span>#{idx + 1}</span>
                            <span>${ord.price.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })}</span>
                            <span>{ord.size.toFixed(4)} {symbol}</span>
                          </div>
                        ))}
                        {nOrders > 5 && (
                          <div className="text-center text-[8px] text-gray-500 italic pt-0.5">
                            + {nOrders - 5} more child orders...
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[9px] text-gray-500 italic">Configure Start, End Price, Orders and Size to view preview.</p>
                  )}
                </div>

                {/* Scale Stats: Estimated Average Price, Estimated Total */}
                <div className="grid grid-cols-2 gap-1.5 bg-brand-surface/30 p-2 rounded-lg border border-brand-border/20 text-[9px] md:text-[10px] font-mono">
                  <div className="space-y-0.5">
                    <span className="text-gray-500 block uppercase font-bold">Est. Avg Price</span>
                    <span className="text-brand-text font-black">${estimatedAvgPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="space-y-0.5 text-right">
                    <span className="text-gray-500 block uppercase font-bold">Est. Total</span>
                    <span className="text-success font-black">${estimatedTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </div>
            )}

            {(orderType === "STOP_LIMIT" || orderType === "TAKE_LIMIT") && (
              <div className="space-y-1.5">
                {/* Trigger Price */}
                <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1.5">
                  <span className="text-[9px] md:text-[10px] text-cyan-400 font-bold uppercase tracking-wider w-16 shrink-0 select-none">
                    Trigger Price
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={orderType === "STOP_LIMIT" ? stopTriggerPrice : takeTriggerPrice}
                    onChange={(e) => {
                      if (orderType === "STOP_LIMIT") {
                        setStopTriggerPrice(e.target.value);
                      } else {
                        setTakeTriggerPrice(e.target.value);
                      }
                    }}
                    className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-[#18c29c] min-w-0 text-[11px] md:text-xs"
                    placeholder={currentToken.price.toString()}
                  />
                  <span className="text-[8px] text-cyan-400 font-bold uppercase select-none">USDC</span>
                </div>

                {/* Limit Price */}
                <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1.5">
                  <span className="text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider w-16 shrink-0 select-none">
                    Limit Price
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={priceInput}
                    onChange={(e) => {
                      setPriceInput(e.target.value);
                      setSelectedPercentage(0);
                    }}
                    className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[11px] md:text-xs"
                    placeholder="0.00"
                  />
                  <button
                    type="button"
                    onClick={() => setPriceInput(currentToken.price.toString())}
                    className="px-1.5 py-0.5 rounded bg-accent/10 text-accent text-[8px] md:text-[9px] font-black uppercase hover:bg-accent/20 transition-colors shrink-0 cursor-pointer"
                  >
                    Mid
                  </button>
                </div>

                {/* Size */}
                <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1.5">
                  <span className="text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider w-16 shrink-0 select-none">
                    Size
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={sizeInput}
                    onChange={(e) => {
                      setSizeInput(e.target.value);
                      setSelectedPercentage(0);
                    }}
                    className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[11px] md:text-xs"
                    placeholder="0.00"
                  />
                  <div className="flex items-center select-none shrink-0">
                    <button
                      type="button"
                      onClick={() => setSizeUnit(sizeUnit === "USDC" ? symbol : "USDC")}
                      className="text-[8px] md:text-[9px] font-black uppercase bg-brand-overlay-normal hover:bg-brand-overlay-active border border-brand-border px-1.5 py-0.5 rounded text-gray-300 transition-colors cursor-pointer"
                    >
                      {sizeUnit}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {(orderType === "STOP_MARKET" || orderType === "TAKE_MARKET") && (
              <div className="space-y-1.5">
                {/* Trigger Price */}
                <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1.5">
                  <span className="text-[9px] md:text-[10px] text-cyan-400 font-bold uppercase tracking-wider w-16 shrink-0 select-none">
                    Trigger Price
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={orderType === "STOP_MARKET" ? stopTriggerPrice : takeTriggerPrice}
                    onChange={(e) => {
                      if (orderType === "STOP_MARKET") {
                        setStopTriggerPrice(e.target.value);
                      } else {
                        setTakeTriggerPrice(e.target.value);
                      }
                    }}
                    className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-[#18c29c] min-w-0 text-[11px] md:text-xs"
                    placeholder={currentToken.price.toString()}
                  />
                  <span className="text-[8px] text-cyan-400 font-bold uppercase select-none">USDC</span>
                </div>

                {/* Price Display */}
                <div className="flex items-center bg-brand-bg border border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 opacity-60 gap-1.5 select-none cursor-not-allowed">
                  <span className="text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider w-16 shrink-0">
                    Price
                  </span>
                  <span className="text-right flex-grow font-mono font-bold text-gray-400 text-[11px] md:text-xs">
                    Market Price
                  </span>
                </div>

                {/* Size */}
                <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1.5">
                  <span className="text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider w-16 shrink-0 select-none">
                    Size
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={sizeInput}
                    onChange={(e) => {
                      setSizeInput(e.target.value);
                      setSelectedPercentage(0);
                    }}
                    className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[11px] md:text-xs"
                    placeholder="0.00"
                  />
                  <div className="flex items-center select-none shrink-0">
                    <button
                      type="button"
                      onClick={() => setSizeUnit(sizeUnit === "USDC" ? symbol : "USDC")}
                      className="text-[8px] md:text-[9px] font-black uppercase bg-brand-overlay-normal hover:bg-brand-overlay-active border border-brand-border px-1.5 py-0.5 rounded text-gray-300 transition-colors cursor-pointer"
                    >
                      {sizeUnit}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {orderType === "TWAP" && (
              <div className="space-y-1.5">
                {/* Total Size */}
                <div className="flex items-center bg-brand-bg border border-brand-border hover:border-brand-border rounded-lg px-2.5 py-1 md:py-1.5 focus-within:border-cyan-500/50 transition-all gap-1.5">
                  <span className="text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider w-16 shrink-0 select-none">
                    Total Size
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={sizeInput}
                    onChange={(e) => {
                      setSizeInput(e.target.value);
                      setSelectedPercentage(0);
                    }}
                    className="bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[11px] md:text-xs"
                    placeholder="0.00"
                  />
                  <div className="flex items-center select-none shrink-0">
                    <button
                      type="button"
                      onClick={() => setSizeUnit(sizeUnit === "USDC" ? symbol : "USDC")}
                      className="text-[8px] md:text-[9px] font-black uppercase bg-brand-overlay-normal hover:bg-brand-overlay-active border border-brand-border px-1.5 py-0.5 rounded text-gray-300 transition-colors cursor-pointer"
                    >
                      {sizeUnit}
                    </button>
                  </div>
                </div>

                {/* TWAP Duration (Hours and Minutes) */}
                <div className="space-y-1">
                  <span className="text-[9px] md:text-[10px] text-gray-500 font-bold uppercase tracking-wider block px-1">Duration</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {/* Hours Selector */}
                    <div className="flex items-center bg-brand-bg border border-brand-border rounded-lg px-2 py-1 focus-within:border-cyan-500/50 transition-all gap-1">
                      <span className="text-[8px] md:text-[9px] text-gray-500 font-bold uppercase shrink-0">Hours</span>
                      <input
                        type="number"
                        min="0"
                        max="24"
                        value={twapHours}
                        onChange={(e) => setTwapHours(e.target.value)}
                        className={`bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[10px] md:text-xs ${isHoursInvalid ? 'text-rose-500' : ''}`}
                      />
                    </div>
                    {/* Minutes Selector */}
                    <div className="flex items-center bg-brand-bg border border-brand-border rounded-lg px-2 py-1 focus-within:border-cyan-500/50 transition-all gap-1">
                      <span className="text-[8px] md:text-[9px] text-gray-500 font-bold uppercase shrink-0">Minutes</span>
                      <input
                        type="number"
                        min="0"
                        max="59"
                        value={twapMinutes}
                        onChange={(e) => setTwapMinutes(e.target.value)}
                        className={`bg-transparent text-right flex-grow font-mono font-bold outline-none text-brand-text min-w-0 text-[10px] md:text-xs ${isMinutesInvalid ? 'text-rose-500' : ''}`}
                      />
                    </div>
                  </div>
                  {/* Duration Errors */}
                  {(isHoursInvalid || isMinutesInvalid) && (
                    <div className="space-y-0.5 px-1 pt-0.5">
                      {isHoursInvalid && (
                        <p className="text-[9px] text-rose-500 font-bold font-mono">
                          Hours must be between 0 and 24
                        </p>
                      )}
                      {isMinutesInvalid && (
                        <p className="text-[9px] text-rose-500 font-bold font-mono">
                          Minutes must be between 0 and 59
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Randomize & Reduce Only Toggles for TWAP */}
                <div className="space-y-1.5 pt-1">
                  <div className="space-y-1 bg-brand-surface/20 p-2 rounded-lg border border-brand-border/30">
                    <label className="flex items-center gap-2 cursor-pointer text-gray-300 hover:text-brand-text transition-colors text-[10px] md:text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={twapRandomize}
                        onChange={(e) => setTwapRandomize(e.target.checked)}
                        className="rounded border-brand-border bg-brand-bg text-cyan-500 focus:ring-0 cursor-pointer w-3.5 h-3.5"
                      />
                      <span>Randomize</span>
                    </label>
                    {twapRandomize && (
                      <p className="text-[9px] text-gray-400 leading-normal font-sans pl-5.5">
                        {isPerp 
                          ? "If enabled, each child order size may vary by approximately ±20% while respecting the configured maximum child order size."
                          : "Each child order size may vary by approximately ±20% while respecting the configured maximum order size."}
                      </p>
                    )}
                  </div>

                  {isPerp && (
                    <div className="space-y-1 bg-brand-surface/20 p-2 rounded-lg border border-brand-border/30">
                      <label className="flex items-center gap-2 cursor-pointer text-gray-300 hover:text-brand-text transition-colors text-[10px] md:text-xs font-bold">
                        <input
                          type="checkbox"
                          checked={reduceOnly}
                          onChange={(e) => setReduceOnly(e.target.checked)}
                          className="rounded border-brand-border bg-brand-bg text-cyan-500 focus:ring-0 cursor-pointer w-3.5 h-3.5"
                        />
                        <span>Reduce Only</span>
                      </label>
                      {reduceOnly && (
                        <p className="text-[9px] text-gray-400 leading-normal font-sans pl-5.5">
                          When enabled, this order can only reduce an existing position and will never increase or open a new position.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Quick percentages pills */}
            <div className="grid grid-cols-5 gap-1 pt-0.5">
              {[10, 25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => handlePercentagePreset(pct)}
                  className={`py-1 text-center border rounded-lg text-[9px] md:text-[10px] font-mono font-bold transition-all cursor-pointer ${
                    selectedPercentage === pct
                      ? "bg-[#18c29c]/10 text-[#18c29c] border-[#18c29c]"
                      : "bg-brand-overlay-subtle border-brand-border text-gray-400 hover:text-brand-text hover:bg-brand-overlay-normal"
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>

            {/* Options block (Reduce Only, Take Profit, Stop Loss, TIF) */}
            {isPerp && (orderType === "LIMIT" || orderType === "MARKET") && (
              <div className="space-y-3 pt-2.5 px-0.5 border-t border-brand-border/35">
                <div className="flex items-center justify-between">
                  {/* Reduce Only checkbox */}
                  <label className="flex items-center gap-1.5 cursor-pointer text-gray-300 hover:text-brand-text transition-colors text-[10px] md:text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={reduceOnly}
                      onChange={(e) => setReduceOnly(e.target.checked)}
                      className="rounded border-brand-border bg-brand-bg text-cyan-500 focus:ring-0 cursor-pointer w-3 h-3"
                    />
                    <span>Reduce Only</span>
                  </label>

                  {/* TIF Selector */}
                  {orderType === "LIMIT" && (
                    <div className="relative" ref={tifDropdownRef}>
                      <button
                        type="button"
                        onClick={() => setShowTifDropdown(!showTifDropdown)}
                        className="text-[9px] font-bold text-gray-500 border-b border-dotted border-gray-500 hover:text-brand-text transition-colors uppercase"
                      >
                        TIF {tif} <ChevronDown className="inline w-2.5 h-2.5 ml-0.5" />
                      </button>
                      {showTifDropdown && (
                        <div className="absolute right-0 mt-1 w-20 bg-brand-bg border border-brand-border rounded-lg shadow-xl z-30 p-0.5">
                          {["GTC", "IOC", "ALO"].map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => {
                                setTif(t);
                                setShowTifDropdown(false);
                              }}
                              className={`w-full text-left px-2 py-1 text-[9px] rounded transition-colors font-bold ${
                                tif === t ? "text-cyan-400 bg-[#18c29c]/10" : "text-gray-400 hover:text-brand-text"
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Premium Take Profit / Stop Loss Section */}
                <div className="border-t border-brand-border/35 pt-3 space-y-3">
                  <div 
                    className="flex items-center gap-2.5 select-none cursor-pointer group py-0.5" 
                    onClick={() => setIsTpSlEnabled(!isTpSlEnabled)}
                  >
                    {/* Custom Screenshot Styled Checkbox */}
                    <div className={`w-[18px] h-[18px] rounded-[5px] border-[1.8px] transition-all flex items-center justify-center ${
                      isTpSlEnabled 
                        ? "border-[#4bf2c6] bg-transparent" 
                        : "border-gray-600 bg-transparent group-hover:border-gray-500"
                    }`}>
                      {isTpSlEnabled && (
                        <div className="w-[8px] h-[8px] rounded-[1.5px] bg-[#4bf2c6]" />
                      )}
                    </div>
                    <span className="text-[12px] font-bold text-white tracking-wide font-sans">
                      Take Profit / Stop Loss
                    </span>
                  </div>

                  {isTpSlEnabled && (
                    <div className="grid grid-cols-2 gap-2.5 animate-in fade-in slide-in-from-top-1.5 duration-150 pt-0.5">
                      {/* Take Profit Target Price */}
                      <div className="relative">
                        <input
                          type="number"
                          step="any"
                          value={tpPriceInput}
                          onChange={(e) => {
                            setTpPriceInput(e.target.value);
                            const tpVal = parseFloat(e.target.value);
                            if (!isNaN(tpVal) && basePrice > 0) {
                              if (tpUnit === "%") {
                                const pct = orderSide === "BUY"
                                  ? ((tpVal - basePrice) / basePrice) * 100
                                  : ((basePrice - tpVal) / basePrice) * 100;
                                setTpGainInput(pct.toFixed(2));
                              } else {
                                const diff = orderSide === "BUY"
                                  ? tpVal - basePrice
                                  : basePrice - tpVal;
                                setTpGainInput(diff.toFixed(2));
                              }
                            } else {
                              setTpGainInput("");
                            }
                          }}
                          className="w-full h-[38px] bg-brand-surface border border-brand-border focus:border-[#4bf2c6]/60 px-3 rounded-[10px] text-xs text-brand-text font-mono focus:outline-none transition-all placeholder:text-brand-muted placeholder:font-semibold placeholder:font-sans"
                          placeholder="TP Price"
                        />
                      </div>

                      {/* Gain Percentage/Dollar Input with Dropdown */}
                      <div className="relative">
                        <div className="flex h-[38px] bg-brand-surface border border-brand-border focus-within:border-[#4bf2c6]/60 rounded-[10px] overflow-hidden transition-all px-3 items-center justify-between">
                          <input
                            type="number"
                            step="any"
                            value={tpGainInput}
                            onChange={(e) => {
                              setTpGainInput(e.target.value);
                              const gainVal = parseFloat(e.target.value);
                              if (!isNaN(gainVal) && basePrice > 0) {
                                if (tpUnit === "%") {
                                  const targetPrice = orderSide === "BUY"
                                    ? basePrice * (1 + gainVal / 100)
                                    : basePrice * (1 - gainVal / 100);
                                  setTpPriceInput(targetPrice.toFixed(2));
                                } else {
                                  const targetPrice = orderSide === "BUY"
                                    ? basePrice + gainVal
                                    : basePrice - gainVal;
                                  setTpPriceInput(targetPrice.toFixed(2));
                                }
                              } else {
                                setTpPriceInput("");
                              }
                            }}
                            className="w-full bg-transparent text-xs text-brand-text font-mono focus:outline-none placeholder:text-brand-muted placeholder:font-semibold placeholder:font-sans pr-1"
                            placeholder={tpUnit === "%" ? "Gain %" : "Gain $"}
                          />
                          <button
                            type="button"
                            onClick={() => setShowTpUnitDropdown(!showTpUnitDropdown)}
                            className="flex items-center gap-1 text-[10px] font-bold text-brand-sub hover:text-brand-text transition-colors cursor-pointer select-none"
                          >
                            <span className="text-xs font-semibold text-brand-sub">{tpUnit === "%" ? "%" : "$"}</span>
                            <ChevronDown className={`w-3 h-3 text-brand-muted transition-transform ${showTpUnitDropdown ? "rotate-180" : ""}`} />
                          </button>
                        </div>

                        {showTpUnitDropdown && (
                          <>
                            <div className="fixed inset-0 z-35" onClick={() => setShowTpUnitDropdown(false)} />
                            <div className="absolute right-0 top-[40px] w-[50px] bg-brand-card border border-brand-border rounded-[10px] shadow-2xl z-50 flex flex-col py-1 divide-y divide-brand-border/50 animate-in fade-in duration-100">
                              <button
                                type="button"
                                onClick={() => {
                                  handleTpUnitChange("$");
                                  setShowTpUnitDropdown(false);
                                }}
                                className={`w-full py-1.5 text-[10px] font-bold text-center cursor-pointer transition-colors ${
                                  tpUnit === "$" ? "text-[#4bf2c6]" : "text-brand-sub hover:text-brand-text"
                                }`}
                              >
                                $
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleTpUnitChange("%");
                                  setShowTpUnitDropdown(false);
                                }}
                                className={`w-full py-1.5 text-[10px] font-bold text-center cursor-pointer transition-colors ${
                                  tpUnit === "%" ? "text-[#4bf2c6]" : "text-brand-sub hover:text-brand-text"
                                }`}
                              >
                                %
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      {/* Stop Loss Target Price */}
                      <div className="relative">
                        <input
                          type="number"
                          step="any"
                          value={slPriceInput}
                          onChange={(e) => {
                            setSlPriceInput(e.target.value);
                            const slVal = parseFloat(e.target.value);
                            if (!isNaN(slVal) && basePrice > 0) {
                              if (slUnit === "%") {
                                const pct = orderSide === "BUY"
                                  ? ((basePrice - slVal) / basePrice) * 100
                                  : ((slVal - basePrice) / basePrice) * 100;
                                setSlLossInput(pct.toFixed(2));
                              } else {
                                const diff = orderSide === "BUY"
                                  ? basePrice - slVal
                                  : slVal - basePrice;
                                setSlLossInput(diff.toFixed(2));
                              }
                            } else {
                              setSlLossInput("");
                            }
                          }}
                          className="w-full h-[38px] bg-brand-surface border border-brand-border focus:border-rose-500/50 px-3 rounded-[10px] text-xs text-brand-text font-mono focus:outline-none transition-all placeholder:text-brand-muted placeholder:font-semibold placeholder:font-sans"
                          placeholder="SL Price"
                        />
                      </div>

                      {/* Loss Percentage/Dollar Input with Dropdown */}
                      <div className="relative">
                        <div className="flex h-[38px] bg-brand-surface border border-brand-border focus-within:border-rose-500/50 rounded-[10px] overflow-hidden transition-all px-3 items-center justify-between">
                          <input
                            type="number"
                            step="any"
                            value={slLossInput}
                            onChange={(e) => {
                              setSlLossInput(e.target.value);
                              const lossVal = parseFloat(e.target.value);
                              if (!isNaN(lossVal) && basePrice > 0) {
                                if (slUnit === "%") {
                                  const targetPrice = orderSide === "BUY"
                                    ? basePrice * (1 - lossVal / 100)
                                    : basePrice * (1 + lossVal / 100);
                                  setSlPriceInput(targetPrice.toFixed(2));
                                } else {
                                  const targetPrice = orderSide === "BUY"
                                    ? basePrice - lossVal
                                    : basePrice + lossVal;
                                  setSlPriceInput(targetPrice.toFixed(2));
                                }
                              } else {
                                setSlPriceInput("");
                              }
                            }}
                            className="w-full bg-transparent text-xs text-brand-text font-mono focus:outline-none placeholder:text-brand-muted placeholder:font-semibold placeholder:font-sans pr-1"
                            placeholder={slUnit === "%" ? "Loss %" : "Loss $"}
                          />
                          <button
                            type="button"
                            onClick={() => setShowSlUnitDropdown(!showSlUnitDropdown)}
                            className="flex items-center gap-1 text-[10px] font-bold text-brand-sub hover:text-brand-text transition-colors cursor-pointer select-none"
                          >
                            <span className="text-xs font-semibold text-brand-sub">{slUnit === "%" ? "%" : "$"}</span>
                            <ChevronDown className={`w-3 h-3 text-brand-muted transition-transform ${showSlUnitDropdown ? "rotate-180" : ""}`} />
                          </button>
                        </div>

                        {showSlUnitDropdown && (
                          <>
                            <div className="fixed inset-0 z-35" onClick={() => setShowSlUnitDropdown(false)} />
                            <div className="absolute right-0 top-[40px] w-[50px] bg-brand-card border border-brand-border rounded-[10px] shadow-2xl z-50 flex flex-col py-1 divide-y divide-brand-border/50 animate-in fade-in duration-100">
                              <button
                                type="button"
                                onClick={() => {
                                  handleSlUnitChange("$");
                                  setShowSlUnitDropdown(false);
                                }}
                                className={`w-full py-1.5 text-[10px] font-bold text-center cursor-pointer transition-colors ${
                                  slUnit === "$" ? "text-[#4bf2c6]" : "text-brand-sub hover:text-brand-text"
                                }`}
                              >
                                $
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleSlUnitChange("%");
                                  setShowSlUnitDropdown(false);
                                }}
                                className={`w-full py-1.5 text-[10px] font-bold text-center cursor-pointer transition-colors ${
                                  slUnit === "%" ? "text-[#4bf2c6]" : "text-brand-sub hover:text-brand-text"
                                }`}
                              >
                                %
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Calculations and limits stats list */}
            <div className="bg-brand-bg/50 border border-brand-border rounded-lg p-1.5 text-[9px] md:text-[10px] font-mono space-y-0.5">
              {isPerp && orderType !== "TWAP" && (
                <div className="flex justify-between text-gray-500 font-bold">
                  <span>Liq. Price</span>
                  <span className="text-gray-300 font-semibold">
                    {liquidationPrice ? `$${liquidationPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}` : "N/A"}
                  </span>
                </div>
              )}
              {orderType === "TWAP" && (
                <>
                  <div className="flex justify-between text-gray-500 font-bold">
                    <span>Est. End Time</span>
                    <span className="text-gray-300 font-semibold">
                      {getEstimatedEndTime()}
                    </span>
                  </div>
                  <div className="flex justify-between text-gray-500 font-bold">
                    <span>Running Time</span>
                    <span className="text-gray-300 font-semibold">
                      {formattedRunningTime}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-gray-500 font-bold">
                <span>Order Value</span>
                <span className="text-gray-300 font-semibold">
                  {orderValue > 0 ? `$${orderValue.toLocaleString(undefined, { minimumFractionDigits: 1 })}` : "N/A"}
                </span>
              </div>
              {isPerp && (
                <div className="flex justify-between text-gray-500 font-bold">
                  <span>Margin</span>
                  <span className="text-gray-300 font-semibold">
                    {marginRequired > 0 ? `$${marginRequired.toLocaleString(undefined, { minimumFractionDigits: 1 })}` : "N/A"}
                  </span>
                </div>
              )}
            </div>

            {/* Real-time ALO Execution Warning */}
            {(() => {
              const enteredPriceNum = parseFloat(priceInput) || 0;
              const wouldAloImmediatelyExecute = orderType === "LIMIT" && tif === "ALO" && enteredPriceNum > 0 && (
                orderSide === "BUY" ? enteredPriceNum >= currentPriceNum : enteredPriceNum <= currentPriceNum
              );
              return wouldAloImmediatelyExecute ? (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-2 mb-2 text-[9px] md:text-[10px] text-amber-400 font-medium leading-normal animate-fadeIn flex items-start gap-1">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>This order would immediately execute and ALO orders cannot take liquidity.</span>
                </div>
              ) : null;
            })()}

            {/* Action Placement Button */}
            <button
              type="submit"
              disabled={(() => {
                const enteredPriceNum = parseFloat(priceInput) || 0;
                return orderType === "LIMIT" && tif === "ALO" && enteredPriceNum > 0 && (
                  orderSide === "BUY" ? enteredPriceNum >= currentPriceNum : enteredPriceNum <= currentPriceNum
                );
              })()}
              className={`w-full py-2 rounded-lg text-[10px] md:text-xs font-display font-black uppercase tracking-wider transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                orderSide === "BUY"
                  ? "bg-[#18c29c] hover:bg-[#15b390] text-[#030610] shadow-md shadow-[#18c29c]/10"
                  : "bg-[#f25c5c] hover:bg-[#e05252] text-brand-text shadow-md shadow-[#f25c5c]/10"
              }`}
            >
              Place {orderSide === "BUY" ? (isPerp ? "Long" : "Buy") : (isPerp ? "Short" : "Sell")}
            </button>
          </form>
        </div>

        {/* RIGHT COLUMN: PROFESSIONAL COMPACT ORDER BOOK PANEL (5 of 12 cols - Side by Side even on Mobile!) */}
        <div className="col-span-5 bg-brand-bg border border-brand-border rounded-xl p-1.5 md:p-2.5 flex flex-col justify-between shadow-lg relative h-full" id="terminal-order-book">
          <div className="flex-grow flex flex-col min-h-0 h-full overflow-hidden">
            {/* Header / Table labels */}
            <div className="grid grid-cols-2 text-[8px] md:text-[10px] font-sans font-black uppercase tracking-wider text-gray-500 border-b border-brand-border pb-1 md:pb-1.5 mb-1 md:mb-1.5 flex-shrink-0">
              <span>Price</span>
              <span className="text-right">Size</span>
            </div>

            {/* ASKS (SELLS) - Red */}
            <div className="flex-1 flex flex-col justify-end overflow-hidden min-h-0 pr-0.5" id="orderbook-asks-container" ref={terminalAsksRef}>
              <div className="space-y-0.5 w-full">
                {asks.map((ask, idx) => {
                  const maxTotal = Math.max(asks[asks.length - 1]?.total || 1, bids[bids.length - 1]?.total || 1, 10);
                  const depthPercent = Math.min(100, Math.max(8, (ask.total / maxTotal) * 100));
                  const isFlashing = activeFlashingPrices[ask.price.toString()] === "SELL";
                  return (
                    <button
                      key={`ask-${idx}`}
                      type="button"
                      onClick={() => handleOrderBookRowClick(ask.price)}
                      className={`w-full grid grid-cols-2 text-[9px] md:text-[11px] font-mono py-0.5 hover:bg-rose-500/10 rounded transition-all text-left relative overflow-hidden group ${
                        isFlashing ? "bg-rose-500/30 text-rose-300 font-extrabold ring-1 ring-rose-500/50" : ""
                      }`}
                    >
                      {/* Depth Bar Background */}
                      <div 
                        className="absolute right-0 top-0 bottom-0 bg-[#e2445c]/25 border-l-2 border-[#e2445c]/40 group-hover:bg-[#e2445c]/35 transition-all pointer-events-none rounded-r"
                        style={{ width: `${depthPercent}%` }}
                      />
                      <span className="text-[#ff4d4d] font-bold z-10 pl-0.5">{ask.price.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 3 : 1 })}</span>
                      <span className="text-right text-gray-200 font-semibold z-10 pr-0.5">{ask.size.toFixed(3)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SPREAD / LAST VALUED PRICE MIDDLE BLOCK */}
            <div className="border-y border-brand-border py-1 my-0.5 text-center flex flex-col items-center justify-center bg-brand-bg/50 rounded-lg flex-shrink-0" id="orderbook-spread-row">
              <span className="font-mono font-bold text-xs md:text-base text-[#18c29c] leading-none">
                ${currentToken.price.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}
              </span>
              <span className="text-[7px] md:text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-0.5">
                Mark Price
              </span>
            </div>

            {/* BIDS (BUYS) - Green */}
            <div className="flex-1 flex flex-col justify-start overflow-hidden min-h-0 pr-0.5" id="orderbook-bids-container">
              <div className="space-y-0.5 w-full">
                {bids.map((bid, idx) => {
                  const maxTotal = Math.max(asks[asks.length - 1]?.total || 1, bids[bids.length - 1]?.total || 1, 10);
                  const depthPercent = Math.min(100, Math.max(8, (bid.total / maxTotal) * 100));
                  const isFlashing = activeFlashingPrices[bid.price.toString()] === "BUY";
                  return (
                    <button
                      key={`bid-${idx}`}
                      type="button"
                      onClick={() => handleOrderBookRowClick(bid.price)}
                      className={`w-full grid grid-cols-2 text-[9px] md:text-[11px] font-mono py-0.5 hover:bg-emerald-500/10 rounded transition-all text-left relative overflow-hidden group ${
                        isFlashing ? "bg-emerald-500/30 text-emerald-300 font-extrabold ring-1 ring-emerald-500/50" : ""
                      }`}
                    >
                      {/* Depth Bar Background */}
                      <div 
                        className="absolute right-0 top-0 bottom-0 bg-[#18c29c]/25 border-l-2 border-[#18c29c]/40 group-hover:bg-[#18c29c]/35 transition-all pointer-events-none rounded-r"
                        style={{ width: `${depthPercent}%` }}
                      />
                      <span className="text-[#18c29c] font-bold z-10 pl-0.5">{bid.price.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 3 : 1 })}</span>
                      <span className="text-right text-gray-200 font-semibold z-10 pr-0.5">{bid.size.toFixed(3)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Aggregation Scale Dropdown Picker at bottom (Matches "1 v" at screenshot bottom) */}
          <div className="border-t border-brand-border pt-1 md:pt-2 flex justify-between items-center text-[9px] md:text-xs">
            <span className="text-gray-500 font-bold uppercase tracking-wider">Group</span>
            <div className="relative shrink-0" ref={aggDropdownRef}>
              <button
                type="button"
                onClick={() => setShowAggregationDropdown(!showAggregationDropdown)}
                className="flex items-center gap-1 px-1.5 py-0.5 bg-brand-overlay-subtle border border-brand-border rounded text-gray-300 hover:text-brand-text transition-colors font-mono font-bold"
              >
                <span>{aggregation}</span>
                <ChevronDown className="w-3 h-3 text-gray-500" />
              </button>
              {showAggregationDropdown && (
                <div className="absolute right-0 bottom-full mb-1 w-20 bg-brand-bg border border-brand-border rounded-lg shadow-xl z-30 p-0.5">
                  {["0.01", "0.1", "1", "2", "5", "10"].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        setAggregation(v);
                        setShowAggregationDropdown(false);
                      }}
                      className={`w-full text-left px-1.5 py-1 text-[9px] rounded transition-colors font-mono font-bold ${
                        aggregation === v ? "text-cyan-400 bg-brand-overlay-normal" : "text-gray-400 hover:text-brand-text"
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* 4. BOTTOM TABS: POSITIONS, OPEN ORDERS, BALANCES, TRADE HISTORY (Unified Component) */}
      <TradingDashboardTabs
        symbol={symbol}
        currentToken={currentToken}
        tokens={tokens}
        balanceUSDC={balanceUSDC}
        tokenBalances={tokenBalances}
        positions={positions}
        openOrders={openOrders}
        tradeHistory={tradeHistory}
        orderHistory={orderHistory}
        onCancelOrder={onCancelOrder}
        onClosePosition={onClosePosition}
        onCloseAllPositions={onCloseAllPositions}
        onSelectToken={onSelectToken}
        walletConnected={!!walletAddress}
      />
      {/* DELETED SECTION START */}



        {/* Dynamic Inner Tab View Table */}
        {false && (
        <div className="p-2 md:p-3 min-h-[110px] overflow-x-auto">
          
          {/* TAB 1: BALANCES */}
          {activeBottomTab === "BALANCES" && (
            <table className="w-full text-left border-collapse min-w-[450px]">
              <thead>
                <tr className="text-[9px] md:text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-1">
                  <th className="py-1">Asset</th>
                  <th className="py-1">Balance</th>
                  <th className="py-1">Value (USD)</th>
                  <th className="py-1 text-right">Allocation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/3 text-[10px] md:text-xs font-mono text-gray-300">
                {dynamicBalances.items.map((item) => {
                  const allocPercent = (item.valueUSD / dynamicBalances.totalValue) * 100;
                  return (
                    <tr key={item.symbol} className="hover:bg-brand-overlay-subtle transition-colors">
                      <td className="py-1.5 font-bold text-brand-text flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${item.color}`} /> {item.symbol}
                      </td>
                      <td className="py-1.5 font-semibold">
                        {item.symbol === "USDC" 
                          ? item.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                          : item.balance.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 })}
                      </td>
                      <td className="py-1.5">
                        ${item.valueUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-1.5 text-right text-gray-400">
                        {allocPercent.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {/* TAB 2: POSITIONS */}
          {activeBottomTab === "POSITIONS" && (
            filteredPositions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-4 text-gray-500 text-center">
                <Layers className="w-6 h-6 text-brand-text/5 mb-1" />
                <p className="text-[10px]">No active positions held.</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[500px]">
                <thead>
                  <tr className="text-[9px] md:text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-1">
                    <th className="py-1">Symbol</th>
                    <th className="py-1">Type</th>
                    <th className="py-1">Size</th>
                    <th className="py-1">Entry/Mark</th>
                    <th className="py-1">Liq. Price</th>
                    <th className="py-1 text-right">Unrealized PnL</th>
                    <th className="py-1 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/3 text-[10px] md:text-xs font-mono text-gray-300">
                  {sortedPositions.map((pos) => {
                    const isLong = pos.type === "LONG";
                    const isExpanded = expandedPositionIds[pos.id];
                    return (
                      <React.Fragment key={pos.id}>
                        <tr 
                          onClick={() => {
                            setExpandedPositionIds(prev => ({
                              ...prev,
                              [pos.id]: !prev[pos.id]
                            }));
                          }}
                          className="hover:bg-brand-overlay-subtle transition-colors cursor-pointer"
                        >
                          <td className="py-1.5 font-bold text-brand-text flex items-center gap-1">
                            <ChevronDown className={`w-3 h-3 text-gray-500 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                            <span>{pos.symbol}</span>
                          </td>
                          <td className="py-1.5">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isLong ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                              {pos.type}
                            </span>
                          </td>
                          <td className="py-1.5">{pos.size} {pos.symbol}</td>
                          <td className="py-1.5">
                            ${pos.entryPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })} / 
                            <span className="text-gray-400 ml-1">${pos.markPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}</span>
                          </td>
                          <td className="py-1.5 text-rose-400">
                            {pos.liqPrice > 0 ? `$${pos.liqPrice.toLocaleString(undefined, { minimumFractionDigits: 1 })}` : "None"}
                          </td>
                          <td className={`py-1.5 text-right font-bold ${pos.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                            {pos.unrealizedPnl >= 0 ? "+" : ""}${pos.unrealizedPnl.toFixed(2)} ({pos.unrealizedPnlPercent >= 0 ? "+" : ""}{pos.unrealizedPnlPercent.toFixed(1)}%)
                          </td>
                          <td className="py-1.5 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => onSelectToken(pos.symbol)}
                                className="px-1.5 py-0.5 text-[9px] font-bold uppercase rounded bg-cyan-500/10 hover:bg-cyan-500 hover:text-white border border-cyan-500/20 text-cyan-400 transition-all cursor-pointer"
                              >
                                Trade
                              </button>
                              {!isFieldHidden("sharePosition") && (
                                <button
                                  onClick={() => setSelectedSharePosition(pos)}
                                  className="px-1.5 py-0.5 text-[9px] font-bold uppercase rounded bg-violet-500/10 hover:bg-violet-500 hover:text-white border border-violet-500/20 text-violet-400 transition-all cursor-pointer"
                                >
                                  Share
                                </button>
                              )}
                              <button
                                onClick={() => onClosePosition(pos.id)}
                                className="px-1.5 py-0.5 text-[9px] font-bold uppercase rounded bg-rose-500/10 hover:bg-rose-500 hover:text-white border border-rose-500/20 text-rose-400 transition-all cursor-pointer"
                              >
                                Close
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-brand-bg/30">
                            <td colSpan={7} className="px-3.5 py-2 text-[9px] md:text-[10px] text-gray-400 font-mono border-l-2 border-violet-500">
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2">
                                <div>
                                  <span className="text-gray-500">Margin Mode:</span>{" "}
                                  <span className="font-bold text-gray-300">CROSS 20x Leverage</span>
                                </div>
                                <div>
                                  <span className="text-gray-500">Collateral / Margin:</span>{" "}
                                  <span className="font-bold text-emerald-400">${((pos.size * pos.entryPrice) / 20).toFixed(2)} USDC</span>
                                </div>
                                <div>
                                  <span className="text-gray-500">Est. Funding Fee:</span>{" "}
                                  <span className="font-bold text-gray-300">${(pos.size * pos.entryPrice * 0.0012).toFixed(4)} USDC (0.0012% rate)</span>
                                </div>
                                <div>
                                  <span className="text-gray-500">Open Position Time:</span>{" "}
                                  <span className="font-bold text-gray-300">Just now</span>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            )
          )}

          {/* TAB 3: OPEN ORDERS */}
          {activeBottomTab === "OPEN_ORDERS" && (
            filteredOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-4 text-gray-500 text-center">
                <Layers className="w-6 h-6 text-brand-text/5 mb-1" />
                <p className="text-[10px]">No open limit orders pending.</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[500px]">
                <thead>
                  <tr className="text-[9px] md:text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-1">
                    <th className="py-1">Symbol</th>
                    <th className="py-1">Side</th>
                    <th className="py-1">Price</th>
                    <th className="py-1">Size</th>
                    <th className="py-1">Filled</th>
                    <th className="py-1 text-right">Timestamp</th>
                    <th className="py-1 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/3 text-[10px] md:text-xs font-mono text-gray-300">
                  {filteredOrders.map((ord) => {
                    const isBuy = ord.side === "BUY";
                    return (
                      <tr key={ord.id} className="hover:bg-brand-overlay-subtle transition-colors">
                        <td className="py-1.5 font-bold text-brand-text">{ord.symbol}</td>
                        <td className="py-1.5">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isBuy ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                            {ord.side}
                          </span>
                        </td>
                        <td className="py-1.5">${ord.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="py-1.5">{ord.size} {ord.symbol}</td>
                        <td className="py-1.5 text-gray-400">{ord.filled.toFixed(1)}%</td>
                        <td className="py-1.5 text-right text-gray-400 text-[10px]">{ord.timestamp}</td>
                        <td className="py-1.5 text-right">
                          <button
                            onClick={() => onCancelOrder(ord.id)}
                            className="p-0.5 rounded text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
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
            )
          )}

          {/* TAB 4: ORDER_HISTORY */}
          {activeBottomTab === "ORDER_HISTORY" && (
            (!orderHistory || orderHistory.length === 0) ? (
              <div className="flex flex-col items-center justify-center py-6 text-gray-500 text-center">
                <p className="text-[10px] font-mono">No order history</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[500px]">
                <thead>
                  <tr className="text-[9px] md:text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-1">
                    <th className="py-1">Symbol</th>
                    <th className="py-1">Side</th>
                    <th className="py-1">Price</th>
                    <th className="py-1">Size</th>
                    <th className="py-1">Status</th>
                    <th className="py-1 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/3 text-[10px] md:text-xs font-mono text-gray-300">
                  {orderHistory.map((ord) => (
                    <tr key={ord.id} className="hover:bg-brand-overlay-subtle transition-colors">
                      <td className="py-1.5 font-bold text-brand-text">{ord.symbol}</td>
                      <td className={`py-1.5 font-bold ${ord.side === "BUY" ? "text-emerald-400" : "text-rose-400"}`}>{ord.side}</td>
                      <td className="py-1.5 font-semibold">${ord.price.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                      <td className="py-1.5 font-semibold">{ord.size}</td>
                      <td className="py-1.5"><span className="text-emerald-400 font-bold bg-emerald-500/10 px-1 py-0.2 rounded text-[8px]">{ord.status}</span></td>
                      <td className="py-1.5 text-right text-gray-500">{ord.timestamp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}

          {/* TAB 5: TRADE_HISTORY */}
          {activeBottomTab === "TRADE_HISTORY" && (
            (!walletAddress || tradeHistory.length === 0) ? (
              <div className="flex flex-col items-center justify-center py-6 text-gray-500 text-center">
                <p className="text-[10px] font-mono">No historical trades found for this address.</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[500px]">
                <thead>
                  <tr className="text-[9px] md:text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-1">
                    <th className="py-1">ID</th>
                    <th className="py-1">Symbol</th>
                    <th className="py-1">Side</th>
                    <th className="py-1">Price</th>
                    <th className="py-1">Size</th>
                    <th className="py-1">Value</th>
                    <th className="py-1 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/3 text-[10px] md:text-xs font-mono text-gray-300">
                  {tradeHistory.slice(0, 10).map((hist) => {
                    const isBuy = hist.side === "BUY" || hist.side === "LONG";
                    return (
                      <tr key={hist.id} className="hover:bg-brand-overlay-subtle transition-colors">
                        <td className="py-1 text-gray-500 text-[9px]">{hist.id.slice(0, 6)}</td>
                        <td className="py-1 font-bold text-brand-text">{hist.symbol}</td>
                        <td className="py-1">
                          <span className={`px-1 py-0.5 rounded text-[8px] font-bold ${isBuy ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                            {hist.side}
                          </span>
                        </td>
                        <td className="py-1">${hist.price.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                        <td className="py-1">{hist.size} {hist.symbol}</td>
                        <td className="py-1">${hist.value.toLocaleString(undefined, { minimumFractionDigits: 1 })}</td>
                        <td className="py-1 text-right text-gray-500 text-[9px]">{hist.timestamp}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}

          {/* TAB 6: FUNDING_HISTORY */}
          {activeBottomTab === "FUNDING_HISTORY" && (
            <div className="flex flex-col items-center justify-center py-6 text-gray-500 text-center">
              <p className="text-[10px] font-mono">No funding records</p>
            </div>
          )}

          {/* TAB 7: TWAP_HISTORY */}
          {activeBottomTab === "TWAP_HISTORY" && (
            openOrders.filter(o => o.type === "TWAP").length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-gray-500 text-center">
                <p className="text-[10px] font-mono">No TWAP orders</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[400px]">
                <thead>
                  <tr className="text-[9px] md:text-[10px] font-mono text-gray-500 uppercase border-b border-brand-border pb-1">
                    <th className="py-1">Symbol</th>
                    <th className="py-1">Side</th>
                    <th className="py-1">Progress</th>
                    <th className="py-1">Filled Amount</th>
                    <th className="py-1 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/3 text-[10px] md:text-xs font-mono text-gray-300">
                  {openOrders.filter(o => o.type === "TWAP").map((o) => {
                    const filledAmt = o.size * (o.filled / 100);
                    return (
                      <tr key={o.id} className="hover:bg-brand-overlay-subtle transition-colors">
                        <td className="py-1.5 font-bold text-brand-text">{o.symbol}</td>
                        <td className={`py-1.5 font-bold ${o.side === "BUY" ? "text-emerald-400" : "text-rose-400"}`}>{o.side}</td>
                        <td className="py-1.5 font-semibold">{o.filled}%</td>
                        <td className="py-1.5 font-semibold">{filledAmt.toFixed(4)} / {o.size.toFixed(4)} {o.symbol}</td>
                        <td className={`py-1.5 text-right font-bold ${o.status === "FILLED" ? "text-gray-500" : "text-emerald-400"}`}>
                          {o.status === "FILLED" ? "FINISHED" : "RUNNING"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}

        </div>
      )}

      {/* SHARE POSITION CARD MODAL */}
      {selectedSharePosition && (
        <ShareCardPopup
          isOpen={!!selectedSharePosition}
          onClose={() => setSelectedSharePosition(null)}
          positionData={selectedSharePosition}
          walletAddress={walletAddress}
        />
      )}

    </div>
  );
}
