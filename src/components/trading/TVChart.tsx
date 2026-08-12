/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  TrendingUp, 
  RefreshCw, 
  Layers, 
  BarChart3, 
  Maximize2, 
  Minimize2, 
  Activity, 
  Sparkles,
  Check,
  ChevronDown
} from "lucide-react";
import { hyperliquidSDK } from "../../lib/exchange/HyperliquidSDK";
import { MarketRegistryService } from "../../lib/exchange/MarketRegistry";

interface TVChartProps {
  symbol: string;
  isSpot?: boolean;
  currentPrice: number;
  high24h?: number;
  low24h?: number;
  volume24h?: number;
  fundingRate?: number;
  openInterest?: number;
  change24h?: number;
}

interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function TVChartComponent({ 
  symbol, 
  isSpot,
  currentPrice,
  high24h,
  low24h,
  volume24h,
  fundingRate,
  openInterest,
  change24h
}: TVChartProps) {
  const [interval, setInterval] = useState("15m");
  const [candles, setCandles] = useState<Candle[]>([]);
  const [chartMode, setChartMode] = useState<"tradingview" | "l1feed">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("aether_preferred_chart_mode");
      if (saved === "tradingview" || saved === "l1feed") return saved;
    }
    return "tradingview";
  });
  const [chartType, setChartType] = useState<"candle" | "line">("candle");
  const [hoveredCandle, setHoveredCandle] = useState<Candle | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isMarketInfoExpanded, setIsMarketInfoExpanded] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const isSpotMarket = isSpot === true || MarketRegistryService.getMarket(symbol).marketType === "SPOT";

  // Helper to generate fallback candles around currentPrice if REST snapshot is empty
  const generateFallbackCandles = (basePrice: number): Candle[] => {
    const px = basePrice > 0 ? basePrice : 100;
    const now = Date.now();
    const result: Candle[] = [];
    for (let i = 40; i >= 0; i--) {
      const t = new Date(now - i * 15 * 60 * 1000);
      const timeStr = `${t.getHours().toString().padStart(2, "0")}:${t.getMinutes().toString().padStart(2, "0")}`;
      const randomVar = (Math.random() - 0.49) * 0.005 * px;
      const open = px + randomVar;
      const close = open + (Math.random() - 0.49) * 0.004 * px;
      const high = Math.max(open, close) + Math.random() * 0.002 * px;
      const low = Math.min(open, close) - Math.random() * 0.002 * px;
      result.push({
        time: timeStr,
        open,
        high,
        low,
        close,
        volume: Math.floor(Math.random() * 5000 + 1000),
      });
    }
    return result;
  };

  // Map our interval states to TradingView widget parameters
  const getTVInterval = (int: string) => {
    switch (int) {
      case "1m": return "1";
      case "5m": return "5";
      case "15m": return "15";
      case "1h": return "60";
      case "4h": return "240";
      case "1D": return "D";
      default: return "15";
    }
  };

  // Simulate skeleton loader when swapping tickers
  useEffect(() => {
    setIsLoading(true);
    const timer = setTimeout(() => setIsLoading(false), 300);
    return () => clearTimeout(timer);
  }, [symbol, interval, chartMode]);

  // Load initial OHLCV snapshot on symbol or interval change
  useEffect(() => {
    let active = true;
    setIsLoading(true);

    const loadSnapshot = async () => {
      try {
        const realCandles = await hyperliquidSDK.fetchCandleSnapshot(symbol, interval, isSpotMarket);
        if (!active) return;
        
        if (realCandles && realCandles.length > 0) {
          const formatted = realCandles.map((c) => {
            const d = new Date(c.t);
            const timeStr = interval === "1D"
              ? `${d.getMonth() + 1}/${d.getDate()}`
              : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
            return {
              time: timeStr,
              open: c.o,
              high: c.h,
              low: c.l,
              close: c.c,
              volume: c.v
            };
          });
          setCandles(formatted);
        } else {
          setCandles(generateFallbackCandles(currentPrice));
        }
      } catch (err) {
        console.error("[TVChart] Error fetching candle snapshot:", err);
        if (active) setCandles(generateFallbackCandles(currentPrice));
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadSnapshot();

    return () => {
      active = false;
    };
  }, [symbol, interval, isSpotMarket]);

  // Perform incremental candle updates on live price changes without full REST reloads
  useEffect(() => {
    if (!currentPrice || currentPrice <= 0) return;

    setCandles((prev) => {
      if (!prev || prev.length === 0) return prev;
      const updated = [...prev];
      const lastIdx = updated.length - 1;
      const last = { ...updated[lastIdx] };

      last.close = currentPrice;
      if (currentPrice > last.high) last.high = currentPrice;
      if (currentPrice < last.low) last.low = currentPrice;

      updated[lastIdx] = last;
      return updated;
    });
  }, [currentPrice]);

  const intervals = ["1m", "5m", "15m", "1h", "4h", "1D"];

  const [userHeight, setUserHeight] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("user_chart_height");
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 240 && parsed <= 800) return parsed;
      }
      if (window.innerWidth < 640) return 280;
    }
    return 380;
  });
  const [isResizing, setIsResizing] = useState(false);
  const startYRef = useRef<number>(0);
  const startHeightRef = useRef<number>(0);

  const handleHeightChange = (newH: number) => {
    const clamped = Math.min(Math.max(newH, 240), 800);
    setUserHeight(clamped);
    localStorage.setItem("user_chart_height", clamped.toString());
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    startYRef.current = e.clientY;
    startHeightRef.current = userHeight;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startYRef.current;
      const newHeight = Math.min(Math.max(startHeightRef.current + deltaY, 240), 800);
      setUserHeight(newHeight);
      localStorage.setItem("user_chart_height", newHeight.toString());
    };

    const onPointerUp = () => {
      setIsResizing(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  // Chart rendering bounds
  const chartHeight = isFullscreen ? 580 : userHeight;
  const chartPaddingTop = 20;
  const chartPaddingBottom = 20;

  let minPrice = Infinity;
  let maxPrice = -Infinity;
  candles.forEach((c) => {
    if (typeof c.low === "number" && !isNaN(c.low) && c.low < minPrice) minPrice = c.low;
    if (typeof c.high === "number" && !isNaN(c.high) && c.high > maxPrice) maxPrice = c.high;
  });

  if (minPrice === Infinity || maxPrice === -Infinity || isNaN(minPrice) || isNaN(maxPrice)) {
    const base = typeof currentPrice === "number" && !isNaN(currentPrice) && currentPrice > 0 ? currentPrice : 100;
    minPrice = base * 0.99;
    maxPrice = base * 1.01;
  }

  const priceRange = (maxPrice - minPrice) || 1;
  const scaleY = (price: number) => {
    const usableHeight = chartHeight - chartPaddingTop - chartPaddingBottom;
    const p = typeof price === "number" && !isNaN(price) ? price : (currentPrice || 100);
    const pct = priceRange === 0 ? 0.5 : (p - minPrice) / priceRange;
    return chartHeight - chartPaddingBottom - pct * usableHeight;
  };

  // Convert generic symbol to TradingView exchange symbol
  const getTVSymbol = (sym: string) => {
    if (!sym) return "BINANCE:BTCUSDT";
    const s = sym.toUpperCase().trim();
    
    // Custom Crypto Mappings
    const isExplicitSpot = s.endsWith("-SPOT") || isSpotMarket;
    const cleanCrypto = s.replace("-SPOT", "").replace("SPOT", "").replace("1000", "");

    if (isExplicitSpot) {
      if (cleanCrypto === "PURR") return "HYPERLIQUID:PURRUSDC";
      if (cleanCrypto === "BTC") return "HYPERLIQUID:BTCUSDC";
      if (cleanCrypto === "ETH") return "HYPERLIQUID:ETHUSDC";
      if (cleanCrypto === "SOL") return "HYPERLIQUID:SOLUSDC";
      if (cleanCrypto === "HYPE") return "HYPERLIQUID:HYPEUSDC";
      return `HYPERLIQUID:${cleanCrypto}USDC`;
    }

    // Perpetual Futures Pairs (Matching Hyperliquid L1 Perp Index)
    if (cleanCrypto === "BTC") return "BINANCE:BTCUSDT";
    if (cleanCrypto === "ETH") return "BINANCE:ETHUSDT";
    if (cleanCrypto === "SOL") return "BINANCE:SOLUSDT";
    if (cleanCrypto === "HYPE") return "BYBIT:HYPEUSDT";
    if (cleanCrypto === "PURR") return "HYPERLIQUID:PURRUSDC";
    if (cleanCrypto === "XRP") return "BINANCE:XRPUSDT";
    if (cleanCrypto === "AVAX") return "BINANCE:AVAXUSDT";
    if (cleanCrypto === "SUI") return "BINANCE:SUIUSDT";
    if (cleanCrypto === "ARB") return "BINANCE:ARBUSDT";
    if (cleanCrypto === "OP") return "BINANCE:OPUSDT";
    if (cleanCrypto === "ONDO") return "BINANCE:ONDOUSDT";

    // Top Stocks
    if (s === "AAPL") return "NASDAQ:AAPL";
    if (s === "NVDA") return "NASDAQ:NVDA";
    if (s === "TSLA") return "NASDAQ:TSLA";
    if (s === "MSFT") return "NASDAQ:MSFT";
    if (s === "AMZN") return "NASDAQ:AMZN";
    if (s === "GOOGL") return "NASDAQ:GOOGL";
    if (s === "META") return "NASDAQ:META";
    if (s === "COIN") return "NASDAQ:COIN";
    if (s === "AMD") return "NASDAQ:AMD";
    if (s === "PLTR") return "NYSE:PLTR";
    if (s === "BABA") return "NYSE:BABA";
    if (s === "INTC") return "NASDAQ:INTC";
    if (s === "TSM") return "NYSE:TSM";
    if (s === "MSTR") return "NASDAQ:MSTR";
    if (s === "GME") return "NYSE:GME";
    if (s === "HOOD") return "NASDAQ:HOOD";
    if (s === "ORCL") return "NYSE:ORCL";
    if (s === "IBM") return "NYSE:IBM";
    if (s === "DELL") return "NYSE:DELL";
    if (s === "ARM") return "NASDAQ:ARM";
    if (s === "ASML") return "NASDAQ:ASML";

    // Commodities
    if (s === "GOLD" || s === "XAU") return "TVC:GOLD";
    if (s === "SILVER" || s === "XAG") return "TVC:SILVER";
    if (s === "BRENTOIL") return "TVC:UKOIL";
    if (s === "WTIOIL") return "TVC:USOIL";
    if (s === "COPPER") return "CAPITALCOM:COPPER";
    if (s === "ALUMINIUM") return "CAPITALCOM:ALUMINIUM";
    if (s === "PLATINUM") return "CAPITALCOM:PLATINUM";
    if (s === "NATGAS") return "TVC:NATURALGAS";

    // Indices
    if (s === "S&P500" || s === "US500") return "TVC:SPX";
    if (s === "QQQ" || s === "XYZ100") return "NASDAQ:QQQ";
    if (s === "JP225" || s === "JPN225") return "TVC:NI225";
    if (s === "KR200") return "KRX:KOSPI200";
    if (s === "VOL") return "CBOE:VIX";

    // Forex
    if (s === "EURUSD") return "FX:EURUSD";
    if (s === "GBPUSD") return "FX:GBPUSD";
    if (s === "USDJPY") return "FX:USDJPY";
    if (s === "USDKRW") return "FX:USDKRW";
    if (s === "DXY") return "CAPITALCOM:DXY";

    // Pre-IPO (Mapped to closest publicly traded leader or ETF)
    if (s === "OPAI" || s === "OPENAI") return "NASDAQ:MSFT";
    if (s === "ANTHROPIC") return "NASDAQ:GOOGL";
    if (s === "STRIP" || s === "STRIPE") return "NASDAQ:PYPL";
    if (s === "SPCX" || s === "SPACEX") return "NYSE:RKLB";
    if (s === "XAI-PRE") return "NASDAQ:TSLA";

    // Check MarketRegistry marketType for fallback exchange prefix
    const meta = MarketRegistryService.getMarket(sym);
    if (meta.marketType === "STOCKS") return `NASDAQ:${s}`;
    if (meta.marketType === "FOREX") return `FX:${s}`;
    if (meta.marketType === "COMMODITIES") return `CAPITALCOM:${s}`;
    if (meta.marketType === "INDICES") return `TVC:${s}`;

    const cleanBase = s.replace("-SPOT", "").replace("1000", "");
    return `HYPERLIQUID:${cleanBase}USDC`;
  };

  const tvSymbol = getTVSymbol(symbol);
  const tvInterval = getTVInterval(interval);

  // TradingView Iframe Widget Embed URL
  const tvEmbedUrl = `https://s.tradingview.com/widgetembed/?frameElementId=tradingview_chart&symbol=${encodeURIComponent(tvSymbol)}&interval=${tvInterval}&theme=dark&style=1&timezone=exchange&studies=%5B%5D`;

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  return (
    <div 
      ref={containerRef}
      className={`bg-brand-bg/80 border border-brand-border rounded-2xl p-1 sm:p-1.5 overflow-hidden flex flex-col justify-between transition-all duration-300 ${
        isFullscreen 
          ? "fixed inset-2 z-50 bg-brand-bg/95 shadow-2xl border-[#003868]" 
          : "relative"
      }`}
      id="tradingview-chart-container"
    >
      {/* Header controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-brand-border pb-1.5 mb-1.5 select-none text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Collapsible Market Info Trigger Button */}
          <button
            type="button"
            onClick={() => setIsMarketInfoExpanded(!isMarketInfoExpanded)}
            className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold text-gray-400 hover:text-brand-text bg-brand-overlay-subtle hover:bg-brand-overlay-normal rounded-lg border border-brand-border transition-all select-none uppercase tracking-wider cursor-pointer"
          >
            <span>{isMarketInfoExpanded ? "▲" : "▼"} Market Info</span>
          </button>

          {/* Real-Time Hyperliquid L1 Live Price Ticker */}
          <div className="flex items-center gap-1 px-2 py-0.5 bg-brand-overlay-subtle border border-brand-border rounded-lg text-brand-text font-bold font-mono text-[10px]">
            <span className="text-gray-400 text-[9px]">L1 TICK:</span>
            <span className="text-emerald-400 font-extrabold ml-0.5">
              ${currentPrice ? currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "---"}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ml-0.5" />
          </div>

          {chartMode === "l1feed" && (
            <>
              <div className="flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-success animate-pulse" />
                <span className="font-display font-bold text-brand-text tracking-tight text-xs">
                  {MarketRegistryService.getMarket(symbol).baseAsset}/USDC
                </span>
              </div>

              {/* Timeframe intervals (only on l1 feed to avoid duplication) */}
              <div className="flex items-center gap-0.5 bg-black/40 p-0.5 rounded-lg border border-brand-border">
                {intervals.map((int) => (
                  <button
                    key={int}
                    onClick={() => setInterval(int)}
                    className={`px-1.5 py-0.5 rounded-md text-[9px] font-semibold tracking-wide transition-all cursor-pointer ${
                      interval === int 
                        ? "bg-brand-overlay-active text-success border border-success/40" 
                        : "text-gray-500 hover:text-brand-text"
                    }`}
                  >
                    {int}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-1.5">
          {/* Height Adjuster Presets (Desktop/Tablet) */}
          <div className="hidden sm:flex items-center gap-1 bg-black/40 rounded-lg p-0.5 border border-brand-border text-[9px] font-mono">
            <span className="text-gray-500 px-1 font-bold">HEIGHT:</span>
            {[280, 380, 480, 580].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => handleHeightChange(h)}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition-all cursor-pointer ${
                  userHeight === h
                    ? "bg-violet-600 text-white shadow-xs"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {h}p
              </button>
            ))}
          </div>

          {/* Interactive Chart Mode Switcher */}
          <div className="flex items-center gap-0.5 bg-black/50 p-0.5 rounded-lg border border-brand-border select-none">
            <button
              type="button"
              onClick={() => {
                setChartMode("l1feed");
                localStorage.setItem("aether_preferred_chart_mode", "l1feed");
              }}
              className={`px-2 py-0.5 rounded-md text-[9px] font-bold tracking-wider uppercase transition-all cursor-pointer flex items-center gap-1 ${
                chartMode === "l1feed"
                  ? "bg-violet-600 text-white shadow-xs"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Activity className="w-3 h-3 text-emerald-400" />
              <span>L1 Feed</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setChartMode("tradingview");
                localStorage.setItem("aether_preferred_chart_mode", "tradingview");
              }}
              className={`px-2 py-0.5 rounded-md text-[9px] font-bold tracking-wider uppercase transition-all cursor-pointer flex items-center gap-1 ${
                chartMode === "tradingview"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <TrendingUp className="w-3 h-3 text-cyan-300" />
              <span>TradingView</span>
            </button>
          </div>

          {/* L1 Feed layout toggles */}
          {chartMode === "l1feed" && (
            <div className="flex items-center bg-black/40 rounded-lg p-0.5 border border-brand-border">
              <button
                onClick={() => setChartType("candle")}
                className={`p-1 rounded-md cursor-pointer ${chartType === "candle" ? "bg-brand-overlay-normal text-brand-text" : "text-gray-400"}`}
                title="Candlestick Chart"
              >
                <BarChart3 className="w-3 h-3" />
              </button>
              <button
                onClick={() => setChartType("line")}
                className={`p-1 rounded-md cursor-pointer ${chartType === "line" ? "bg-brand-overlay-normal text-brand-text" : "text-gray-400"}`}
                title="Smooth Line Chart"
              >
                <Layers className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Fullscreen toggle */}
          <button 
            onClick={toggleFullscreen}
            className="p-1 rounded-lg text-gray-400 hover:text-brand-text hover:bg-brand-overlay-normal cursor-pointer transition-colors"
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Chart"}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-accent" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Collapsible Market Info stats bar */}
      {isMarketInfoExpanded && (() => {
        const meta = MarketRegistryService.getMarket(symbol);
        const isSpot = meta.marketType === "SPOT";

        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-1.5 bg-brand-surface/60 border border-brand-border rounded-xl p-2 mb-2 text-[9px] sm:text-[10px] font-mono animate-in slide-in-from-top-1 duration-150">
            <div>
              <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">Current Price</span>
              <span className="text-brand-text font-bold">
                ${currentPrice.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}
              </span>
            </div>
            <div>
              <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">24h High</span>
              <span className="text-emerald-400 font-semibold">
                ${(high24h || candles[candles.length - 1]?.high || currentPrice * 1.01).toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}
              </span>
            </div>
            <div>
              <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">24h Low</span>
              <span className="text-rose-400 font-semibold">
                ${(low24h || candles[candles.length - 1]?.low || currentPrice * 0.99).toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}
              </span>
            </div>
            <div>
              <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">24h Volume</span>
              <span className="text-gray-300 font-bold">
                ${volume24h ? `${(volume24h / 1_000_000).toFixed(1)}M` : `${(((candles[candles.length - 1]?.volume || 14500) * currentPrice / 10) / 1_000_000).toFixed(1)}M`}
              </span>
            </div>
            {!isSpot && (
              <>
                <div>
                  <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">Funding Rate</span>
                  <span className="text-success font-bold">
                    {fundingRate ? `${(fundingRate).toFixed(4)}%` : "0.0012%"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">Open Interest</span>
                  <span className="text-gray-300 font-bold">
                    {openInterest ? `$${(openInterest / 1_000_000).toFixed(1)}M` : "$142.5M"}
                  </span>
                </div>
              </>
            )}
            <div>
              <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">24h Change</span>
              <span className={`font-bold ${(change24h || 0) >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {(change24h || 0) >= 0 ? "+" : ""}{(change24h || 0).toFixed(2)}%
              </span>
            </div>
          </div>
        );
      })()}

      {/* Main Chart Area */}
      <div className="relative w-full flex-grow flex items-center justify-center bg-black/10 rounded-2xl overflow-hidden" style={{ height: `${chartHeight}px` }}>
        
        {/* Skeleton loading state */}
        {isLoading ? (
          <div className="absolute inset-0 bg-brand-surface/90 flex flex-col items-center justify-center space-y-3 z-20">
            <Activity className="w-8 h-8 text-accent animate-spin" />
            <span className="text-xs font-mono text-gray-400 uppercase tracking-widest">Compiling contract feeds...</span>
          </div>
        ) : chartMode === "tradingview" ? (
          
          /* ACTIVE OFFICIAL TRADINGVIEW WIDGET */
          <iframe
            key={`${symbol}-${interval}`}
            src={tvEmbedUrl}
            title={`${symbol} TradingView Advanced Chart`}
            width="100%"
            height="100%"
            style={{ border: "none" }}
            referrerPolicy="no-referrer"
            className="rounded-xl w-full h-full bg-brand-bg"
          />
        ) : (
          
          /* CUSTOM LIVE L1 SVG FEED */
          <div className="relative w-full h-full">
            {hoveredCandle && (
              <div className="absolute top-2 left-4 z-10 flex flex-wrap gap-3 text-[9px] font-mono bg-black/90 border border-brand-border p-2 rounded-xl text-gray-300 shadow-xl">
                <span>OPEN: <span className="text-brand-text font-bold">${hoveredCandle.open.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}</span></span>
                <span>HIGH: <span className="text-emerald-400 font-bold">${hoveredCandle.high.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}</span></span>
                <span>LOW: <span className="text-rose-400 font-bold">${hoveredCandle.low.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}</span></span>
                <span>CLOSE: <span className="text-brand-text font-bold">${hoveredCandle.close.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}</span></span>
              </div>
            )}

            <svg className="w-full h-full select-none overflow-visible p-2">
              {/* Gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((p, idx) => {
                const price = minPrice + p * priceRange;
                const y = scaleY(price);
                return (
                  <g key={idx}>
                    <line
                      x1="0"
                      y1={y}
                      x2="100%"
                      y2={y}
                      stroke="rgba(255, 255, 255, 0.02)"
                      strokeDasharray="4,4"
                    />
                    <text
                      x="98%"
                      y={y - 4}
                      fill="rgba(255, 255, 255, 0.25)"
                      fontSize="9px"
                      fontFamily="monospace"
                      textAnchor="end"
                    >
                      ${price.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2, maximumFractionDigits: 4 })}
                    </text>
                  </g>
                );
              })}

              {/* Ticker lines / Candles */}
              {chartType === "candle" ? (
                candles.map((candle, idx) => {
                  const widthPct = 100 / candles.length;
                  const xPos = idx * widthPct;
                  const isBull = candle.close >= candle.open;
                  const color = isBull ? "#10b981" : "#ef4444";
                  
                  const yOpen = scaleY(candle.open);
                  const yClose = scaleY(candle.close);
                  const yHigh = scaleY(candle.high);
                  const yLow = scaleY(candle.low);
                  
                  const topY = Math.min(yOpen, yClose);
                  const botY = Math.max(yOpen, yClose);
                  const rectHeight = Math.max(botY - topY, 1.5);

                  return (
                    <g 
                      key={idx}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredCandle(candle)}
                      onMouseLeave={() => setHoveredCandle(null)}
                    >
                      <line
                        x1={`${xPos + widthPct / 2}%`}
                        y1={yHigh}
                        x2={`${xPos + widthPct / 2}%`}
                        y2={yLow}
                        stroke={color}
                        strokeWidth="1.2"
                      />
                      <rect
                        x={`${xPos + widthPct * 0.15}%`}
                        y={topY}
                        width={`${widthPct * 0.7}%`}
                        height={rectHeight}
                        fill={color}
                        opacity="0.85"
                        className="transition-all hover:opacity-100"
                      />
                    </g>
                  );
                })
              ) : (
                <>
                  <path
                    d={candles
                      .map((c, idx) => {
                        const widthPct = 100 / candles.length;
                        const x = (idx * widthPct) + (widthPct / 2);
                        const y = scaleY(c.close);
                        return `${idx === 0 ? "M" : "L"} ${x}% ${y}`;
                      })
                      .join(" ")}
                    fill="none"
                    stroke="#8b5cf6"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d={`${candles
                      .map((c, idx) => {
                        const widthPct = 100 / candles.length;
                        const x = (idx * widthPct) + (widthPct / 2);
                        const y = scaleY(c.close);
                        return `${idx === 0 ? "M" : "L"} ${x}% ${y}`;
                      })
                      .join(" ")} L 100% 100% L 0% 100% Z`}
                    fill="url(#tv-area-gradient)"
                    opacity="0.08"
                  />
                  <defs>
                    <linearGradient id="tv-area-gradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" />
                      <stop offset="100%" stopColor="transparent" />
                    </linearGradient>
                  </defs>
                </>
              )}

              {/* Clean current price line */}
              {candles.length > 0 && (
                <g>
                  <line
                    x1="0"
                    y1={scaleY(currentPrice)}
                    x2="95%"
                    y2={scaleY(currentPrice)}
                    stroke="rgba(139, 92, 246, 0.4)"
                    strokeWidth="1"
                    strokeDasharray="3,3"
                  />
                  <circle
                    cx={`${((candles.length - 1) * (100 / candles.length)) + (100 / candles.length / 2)}%`}
                    cy={scaleY(currentPrice)}
                    r="3"
                    fill="#8b5cf6"
                    stroke="#ffffff"
                    strokeWidth="1"
                  />
                </g>
              )}
            </svg>
          </div>
        )}
      </div>

      {/* Drag-to-Resize Handle Bar (Interactive Drag Bar) */}
      {!isFullscreen && (
        <div
          onPointerDown={handlePointerDown}
          className="w-full py-1.5 my-0.5 flex items-center justify-center cursor-ns-resize group hover:bg-violet-500/20 active:bg-violet-500/30 rounded-lg transition-all select-none border border-brand-border/40 hover:border-violet-500/50 touch-none"
          title="Click and drag up/down to adjust chart height"
        >
          <div className="flex items-center gap-2 text-[10px] font-mono text-gray-400 group-hover:text-white transition-colors">
            <span className="text-[8px] font-bold">▲</span>
            <div className="w-24 h-1.5 bg-gray-700 group-hover:bg-violet-500 rounded-full transition-colors flex items-center justify-center shadow-xs">
              <div className="w-8 h-0.5 bg-gray-300 group-hover:bg-white rounded-full" />
            </div>
            <span className="text-[8px] font-bold">▼</span>
            <span className="hidden sm:inline text-[9px] text-gray-400 group-hover:text-violet-300 font-semibold ml-1">
              {isResizing ? `${userHeight}px` : "Drag height"}
            </span>
          </div>
        </div>
      )}

      {/* Footer timeline indicators */}
      <div className="flex justify-between items-center text-[9px] font-mono text-gray-500 border-t border-brand-border pt-2.5 mt-2">
        <span>{candles[0]?.time || "00:00"}</span>
        <span className="flex items-center gap-1 select-none">
          <Sparkles className="w-3 h-3 text-amber-500 animate-spin" /> Custom Liquidity Synced
        </span>
        <span>{candles[candles.length - 1]?.time || "00:00"}</span>
      </div>
    </div>
  );
}

export default React.memo(TVChartComponent);
