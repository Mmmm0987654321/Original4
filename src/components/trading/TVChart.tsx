/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  useQuery,
} from "@tanstack/react-query";
import {
  fetchCandles,
} from "../../lib/api";
import {
  useLiveCandle,
} from "../../providers/WebSocketProvider";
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
  ChevronDown,
  Settings,
  X,
} from "lucide-react";
import KLineChartPane from "./KLineChartPane";
import {
  ChartTimezone,
} from "./ChartTimezone";
import type {
  ChartPriceLine,
} from "../../lib/chartLines";
import {
  ALL_CANDLE_INTERVALS,
  getSavedChartInterval,
  saveChartInterval,
  getSavedChartMode,
  saveChartMode,
  getSavedChartTimezone,
  saveChartTimezone,
  getShowHighLow,
  saveShowHighLow,
  getShowOhlcv,
  saveShowOhlcv,
  getShowPositionLines,
  saveShowPositionLines,
  intervalLabel,
  type CandleInterval,
  type ChartMode,
} from "../../lib/chartPrefs";
import {
  resolveChartTimezone,
} from "../../lib/chartTimezone";
import {
  INDICATOR_PREFS_EVENT,
  loadIndicatorPrefs,
  maxEnabledAveragePeriod,
} from "../../lib/indicatorPrefs";

interface TVChartProps {
  symbol: string;
  marketCoin: string;
  isSpot?: boolean;
  currentPrice: number | null;
  high24h?: number | null;
  low24h?: number | null;
  volume24h?: number | null;
  fundingRate?: number | null;
  openInterest?: number | null;
  change24h?: number | null;
  priceLines?: ChartPriceLine[];
}

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const INITIAL_CHART_BARS = 600;
const HISTORY_PAGE_BARS = 500;
const HYPERLIQUID_MAX_RECENT_CANDLES = 5000;

function TVChartComponent({ 
  symbol, 
  marketCoin,
  isSpot,
  currentPrice,
  high24h,
  low24h,
  volume24h,
  fundingRate,
  openInterest,
  change24h,
  priceLines,
}: TVChartProps) {
  const [interval, setInterval] =
    useState<CandleInterval>(
      () =>
        getSavedChartInterval()
    );

  const [
    maxIndicatorPeriod,
    setMaxIndicatorPeriod,
  ] = useState(
    () =>
      maxEnabledAveragePeriod(
        loadIndicatorPrefs()
      )
  );

  useEffect(() => {
    const sync = () =>
      setMaxIndicatorPeriod(
        maxEnabledAveragePeriod(
          loadIndicatorPrefs()
        )
      );

    window.addEventListener(
      INDICATOR_PREFS_EVENT,
      sync
    );

    return () =>
      window.removeEventListener(
        INDICATOR_PREFS_EVENT,
        sync
      );
  }, []);

  const [candles, setCandles] = useState<Candle[]>([]);
  const [chartType, setChartType] =
    useState<ChartMode>(
      () =>
        getSavedChartMode()
    );
  const [
    timezone,
    setTimezone,
  ] = useState(
    () =>
      resolveChartTimezone(
        getSavedChartTimezone()
      )
  );

  const [
    showHighLow,
    setShowHighLow,
  ] = useState(
    () =>
      getShowHighLow()
  );

  const [
    showOhlcv,
    setShowOhlcv,
  ] = useState(
    () =>
      getShowOhlcv()
  );

  const [
    showPositionLines,
    setShowPositionLines,
  ] = useState(
    () =>
      getShowPositionLines()
  );

  const [
    timeframeMenuOpen,
    setTimeframeMenuOpen,
  ] = useState(false);

  const [
    chartDisplayMenu,
    setChartDisplayMenu,
  ] = useState<
    "timezone" |
    "settings" |
    null
  >(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMarketInfoExpanded, setIsMarketInfoExpanded] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const isSpotMarket = isSpot === true || symbol.endsWith("-SPOT") || symbol.includes("/");

  const hlInterval =
    interval;

  const intervalMsValue =
    useMemo(() => {
      const intervalsMs:
        Record<string, number> = {
          "1m": 60000,
          "3m": 180000,
          "5m": 300000,
          "15m": 900000,
          "30m": 1800000,
          "1h": 3600000,
          "2h": 7200000,
          "4h": 14400000,
          "8h": 28800000,
          "12h": 43200000,
          "1d": 86400000,
          "3d": 259200000,
          "1w": 604800000,
          "1M": 2592000000,
        };

      return (
        intervalsMs[
          hlInterval
        ] ??
        3600000
      );
    }, [
      hlInterval
    ]);

  const initialHistoryBars =
    useMemo(() => {
      const indicatorBars =
        Math.max(
          1,
          Number.isFinite(
            maxIndicatorPeriod
          )
            ? Math.round(
                maxIndicatorPeriod
              )
            : 1
        ) +
        60 +
        200;

      return Math.min(
        1000,
        Math.max(
          INITIAL_CHART_BARS,
          indicatorBars
        )
      );
    }, [
      maxIndicatorPeriod,
    ]);

  const historyLookbackMs =
    useMemo(
      () =>
        initialHistoryBars *
        intervalMsValue,
      [
        initialHistoryBars,
        intervalMsValue,
      ]
    );

  const liveCandle =
    useLiveCandle(
      marketCoin,
      hlInterval
    );

  const {
    data:
      candleData,
    isLoading:
      candlesLoading,
  } =
    useQuery({
      queryKey: [
        "candles",
        marketCoin,
        hlInterval,
        initialHistoryBars,
        historyLookbackMs,
      ],

      queryFn:
        () => {
          const endTime =
            Date.now();

          const startTime =
            endTime -
            historyLookbackMs;

          return fetchCandles(
            marketCoin,
            hlInterval,
            initialHistoryBars,
            startTime,
            endTime
          );
        },

      enabled:
        !!marketCoin,

      refetchInterval:
        false,

      refetchIntervalInBackground:
        false,

      gcTime:
        60_000,
    });

  const normalizeCandleTime =
    (
      raw: unknown
    ) => {
      const num =
        Number(raw);

      if (
        !Number.isFinite(
          num
        )
      ) {
        return null;
      }

      if (
        num > 1e12
      ) {
        return Math.floor(
          num / 1000
        );
      }

      if (
        num > 1e10
      ) {
        return Math.floor(
          num / 1000
        );
      }

      return Math.floor(
        num
      );
    };

  const mapApiCandles = (
    raw:
      any[]
  ): Candle[] => {
    const seen =
      new Set<number>();

    return raw
      .map((c) => {
        const time =
          normalizeCandleTime(
            c?.t
          );

        const open =
          parseFloat(
            String(c?.o ?? "")
          );

        const high =
          parseFloat(
            String(c?.h ?? "")
          );

        const low =
          parseFloat(
            String(c?.l ?? "")
          );

        const close =
          parseFloat(
            String(c?.c ?? "")
          );

        const volume =
          parseFloat(
            String(c?.v ?? "0")
          );

        if (
          !Number.isFinite(
            time ?? NaN
          ) ||
          !Number.isFinite(open) ||
          !Number.isFinite(high) ||
          !Number.isFinite(low) ||
          !Number.isFinite(close)
        ) {
          return null;
        }

        return {
          time:
            time as number,
          open,
          high,
          low,
          close,
          volume:
            Number.isFinite(
              volume
            )
              ? volume
              : 0,
        };
      })
      .filter(
        (
          candle
        ): candle is Candle =>
          candle !== null
      )
      .sort(
        (a, b) =>
          a.time -
          b.time
      )
      .filter(
        (candle) => {
          if (
            seen.has(
              candle.time
            )
          ) {
            return false;
          }

          seen.add(
            candle.time
          );

          return true;
        }
      );
  };

  const loadOlderCandles =
    useCallback(
      async (
        beforeTimestampMs:
          number
      ) => {
        if (
          !marketCoin ||
          !Number.isFinite(
            beforeTimestampMs
          )
        ) {
          return {
            candles: [],
            hasMore: false,
          };
        }

        const now =
          Date.now();

        const earliestAllowed =
          now -
          intervalMsValue *
            HYPERLIQUID_MAX_RECENT_CANDLES;

        const endTime =
          Math.floor(
            beforeTimestampMs
          ) -
          1;

        if (
          endTime <=
          earliestAllowed
        ) {
          return {
            candles: [],
            hasMore: false,
          };
        }

        const startTime =
          Math.max(
            earliestAllowed,
            endTime -
              intervalMsValue *
                HISTORY_PAGE_BARS
          );

        if (
          startTime >=
          endTime
        ) {
          return {
            candles: [],
            hasMore: false,
          };
        }

        const result =
          await fetchCandles(
            marketCoin,
            hlInterval,
            HISTORY_PAGE_BARS,
            startTime,
            endTime
          );

        const page =
          mapApiCandles(
            result?.candles ??
            []
          );

        const oldestMs =
          page.length
            ? page[0].time *
              1000
            : endTime;

        return {
          candles:
            page,

          hasMore:
            page.length >
              0 &&
            oldestMs >
              earliestAllowed +
                intervalMsValue,
        };
      },
      [
        marketCoin,
        hlInterval,
        intervalMsValue,
      ]
    );

  useEffect(() => {
    const raw =
      candleData?.candles ??
      [];

    setCandles(
      mapApiCandles(
        raw
      )
    );
  }, [
    candleData?.candles,
  ]);

  useEffect(() => {
    if (
      !liveCandle
    ) {
      return;
    }

    const time =
      normalizeCandleTime(
        liveCandle.time
      );

    const open =
      Number(
        liveCandle.open
      );

    const high =
      Number(
        liveCandle.high
      );

    const low =
      Number(
        liveCandle.low
      );

    const close =
      Number(
        liveCandle.close
      );

    const volume =
      Number(
        liveCandle.volume
      );

    if (
      !Number.isFinite(
        time ?? NaN
      ) ||
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close)
    ) {
      return;
    }

    const nextCandle:
      Candle = {
        time:
          time as number,
        open,
        high,
        low,
        close,
        volume:
          Number.isFinite(
            volume
          )
            ? volume
            : 0,
      };

    setCandles(
      (prev) => {
        if (
          prev.length === 0
        ) {
          return prev;
        }

        const last =
          prev[
            prev.length - 1
          ];

        if (
          nextCandle.time <
          last.time
        ) {
          return prev;
        }

        if (
          nextCandle.time ===
          last.time
        ) {
          const merged = {
            ...last,

            high:
              Math.max(
                last.high,
                nextCandle.high
              ),

            low:
              Math.min(
                last.low,
                nextCandle.low
              ),

            close:
              nextCandle.close,

            volume:
              Math.max(
                last.volume,
                nextCandle.volume
              ),
          };

          return [
            ...prev.slice(
              0,
              -1
            ),
            merged,
          ];
        }

        return [
          ...prev,
          nextCandle,
        ];
      }
    );
  }, [
    liveCandle
  ]);

  useEffect(() => {
    if (
      typeof currentPrice !==
        "number" ||
      !Number.isFinite(
        currentPrice
      ) ||
      currentPrice <= 0
    ) {
      return;
    }

    const intervalSec =
      Math.max(
        1,
        Math.floor(
          intervalMsValue /
          1000
        )
      );

    const nowSec =
      Math.floor(
        Date.now() /
        1000
      );

    const barTime =
      Math.floor(
        nowSec /
        intervalSec
      ) *
      intervalSec;

    const px =
      currentPrice;

    setCandles(
      (prev) => {
        if (
          prev.length === 0
        ) {
          return prev;
        }

        const last =
          prev[
            prev.length - 1
          ];

        if (
          last.time ===
          barTime
        ) {
          const merged:
            Candle = {
            ...last,

            open:
              Number.isFinite(
                last.open
              )
                ? last.open
                : px,

            high:
              Number.isFinite(
                last.high
              )
                ? Math.max(
                    last.high,
                    px
                  )
                : px,

            low:
              Number.isFinite(
                last.low
              )
                ? Math.min(
                    last.low,
                    px
                  )
                : px,

            close:
              px,

            volume:
              Number.isFinite(
                last.volume
              )
                ? last.volume
                : 0,
          };

          return [
            ...prev.slice(
              0,
              -1
            ),
            merged,
          ];
        }

        if (
          last.time <
          barTime
        ) {
          return [
            ...prev,

            {
              time:
                barTime,
              open:
                px,
              high:
                px,
              low:
                px,
              close:
                px,
              volume:
                0,
            },
          ];
        }

        return prev;
      }
    );
  }, [
    currentPrice,
    intervalMsValue
  ]);

  const quickIntervals:
    CandleInterval[] = [
      "1m",
      "5m",
      "15m",
      "1h",
      "4h",
      "1d",
    ];

  const intervals =
    quickIntervals.includes(
      interval
    )
      ? quickIntervals
      : [
          interval,
          ...quickIntervals,
        ];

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

  const hasCandles = Array.isArray(candles) && candles.length > 0;

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  const displayTicker = symbol.replace("-PERP", "").replace("-SPOT", "").replace("/USDC", "");

  return (
    <div 
      ref={containerRef}
      className={`bg-brand-bg/80 border border-brand-border rounded-2xl p-1 sm:p-1.5 overflow-visible flex flex-col justify-between transition-all duration-300 ${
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

          <div className="flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-success animate-pulse" />
            <span className="font-display font-bold text-brand-text tracking-tight text-xs">
              {displayTicker}/USDC
            </span>
          </div>

          {/* Timeframe intervals */}
          <div className="relative flex items-center gap-0.5 bg-black/40 p-0.5 rounded-lg border border-brand-border">
            <div className="flex max-w-[13rem] items-center gap-0.5 overflow-x-auto sm:max-w-none">
              {intervals.map(
                (int) => (
                  <button
                    key={int}
                    type="button"
                    onClick={() => {
                      setInterval(int);
                      saveChartInterval(int);
                    }}
                    className={`shrink-0 px-1.5 py-0.5 rounded-md text-[9px] font-semibold tracking-wide transition-all cursor-pointer ${
                      interval === int
                        ? "bg-brand-overlay-active text-success border border-success/40"
                        : "text-gray-500 hover:text-brand-text"
                    }`}
                  >
                    {int === "1d"
                      ? "1D"
                      : intervalLabel(int)}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              title="Choose chart timeframes"
              aria-expanded={timeframeMenuOpen}
              onClick={() => {
                setChartDisplayMenu(null);

                setTimeframeMenuOpen(
                  (open) => !open
                );
              }}
              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                timeframeMenuOpen
                  ? "bg-brand-overlay-active text-success"
                  : "text-gray-500 hover:text-brand-text"
              }`}
            >
              ▾
            </button>

            {timeframeMenuOpen ? (
              <>
                <button
                  type="button"
                  aria-label="Close timeframes"
                  onClick={() =>
                    setTimeframeMenuOpen(false)
                  }
                  className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-[1px] touch-none sm:hidden"
                />

                <div className="fixed inset-x-0 bottom-0 z-[80] w-full rounded-t-2xl border border-b-0 border-brand-border bg-brand-bg p-4 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-2xl sm:absolute sm:left-0 sm:top-full sm:bottom-auto sm:z-40 sm:mt-1 sm:w-64 sm:max-w-[calc(100vw-1rem)] sm:rounded-xl sm:border-b sm:p-2">
                  <div className="mb-3 flex items-center sm:hidden">
                    <span className="text-[14px] font-bold text-brand-text">
                      Timeframe
                    </span>

                    <button
                      type="button"
                      aria-label="Close timeframes"
                      onClick={() =>
                        setTimeframeMenuOpen(false)
                      }
                      className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg text-brand-sub hover:bg-brand-overlay-normal hover:text-brand-text"
                    >
                      <X size={17} />
                    </button>
                  </div>

                  <p className="mb-1.5 px-0.5 text-[9px] font-bold uppercase tracking-wider text-gray-500">
                    Timeframes
                  </p>

                  <div className="grid grid-cols-4 gap-1">
                    {ALL_CANDLE_INTERVALS.map(
                      (id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setInterval(id);
                            saveChartInterval(id);
                            setTimeframeMenuOpen(false);
                            setChartDisplayMenu(null);
                          }}
                          className={`rounded-md px-1.5 py-1 text-[10px] font-semibold ${
                            interval === id
                              ? "bg-brand-overlay-active text-success"
                              : "bg-brand-overlay-subtle text-gray-500 hover:text-brand-text"
                          }`}
                        >
                          {id === "1d"
                            ? "1D"
                            : intervalLabel(id)}
                        </button>
                      )
                    )}
                  </div>

                  <p className="mt-2 px-0.5 text-[9px] text-gray-600">
                    Choose one active chart timeframe.
                  </p>
                </div>
              </>
            ) : null}
          </div>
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

          {/* Chart layout toggles */}
          <div className="flex items-center bg-black/40 rounded-lg p-0.5 border border-brand-border">
            <button
              onClick={() => {
                setChartType("candle");
                saveChartMode("candle");
              }}
              className={`p-1 rounded-md cursor-pointer ${chartType === "candle" ? "bg-brand-overlay-normal text-brand-text" : "text-gray-400"}`}
              title="Candlestick Chart"
            >
              <BarChart3 className="w-3 h-3" />
            </button>
            <button
              onClick={() => {
                setChartType("line");
                saveChartMode("line");
              }}
              className={`p-1 rounded-md cursor-pointer ${chartType === "line" ? "bg-brand-overlay-normal text-brand-text" : "text-gray-400"}`}
              title="Smooth Line Chart"
            >
              <Layers className="w-3 h-3" />
            </button>
          </div>

          <ChartTimezone
            timezone={timezone}
            open={
              chartDisplayMenu ===
              "timezone"
            }
            onToggle={() => {
              setTimeframeMenuOpen(
                false
              );

              setChartDisplayMenu(
                (current) =>
                  current ===
                  "timezone"
                    ? null
                    : "timezone"
              );
            }}
            onPick={(id) => {
              saveChartTimezone(id);
              setTimezone(id);
              setChartDisplayMenu(null);
            }}
          />

          <div className="relative">
            <button
              type="button"
              title="Chart display settings"
              aria-expanded={
                chartDisplayMenu ===
                "settings"
              }
              onClick={() => {
                setTimeframeMenuOpen(
                  false
                );

                setChartDisplayMenu(
                  (current) =>
                    current ===
                    "settings"
                      ? null
                      : "settings"
                );
              }}
              className={`p-1 rounded-lg transition-colors ${
                chartDisplayMenu ===
                "settings"
                  ? "bg-brand-overlay-active text-success"
                  : "text-gray-400 hover:text-brand-text hover:bg-brand-overlay-normal"
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>

            {chartDisplayMenu ===
            "settings" ? (
              <>
                <button
                  type="button"
                  aria-label="Close chart settings"
                  onClick={() =>
                    setChartDisplayMenu(null)
                  }
                  className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-[1px] touch-none sm:hidden"
                />

                <div className="fixed inset-x-0 bottom-0 z-[80] w-full rounded-t-2xl border border-b-0 border-brand-border bg-brand-bg p-4 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:z-50 sm:mt-1 sm:w-56 sm:rounded-xl sm:border-b sm:p-2">
                  <div className="mb-2 flex items-center sm:hidden">
                    <span className="text-[14px] font-bold text-brand-text">
                      Chart display
                    </span>

                    <button
                      type="button"
                      aria-label="Close chart settings"
                      onClick={() =>
                        setChartDisplayMenu(null)
                      }
                      className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg text-brand-sub hover:bg-brand-overlay-normal hover:text-brand-text"
                    >
                      <X size={17} />
                    </button>
                  </div>

                  <p className="mb-1 px-1 text-[9px] font-bold uppercase tracking-wider text-gray-500">
                    Display
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        !showHighLow;

                      saveShowHighLow(
                        next
                      );

                      setShowHighLow(
                        next
                      );
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[11px] hover:bg-brand-overlay-normal"
                  >
                    <span className="text-gray-400">
                      High / low labels
                    </span>

                    <span
                      className={
                        showHighLow
                          ? "font-bold text-success"
                          : "font-semibold text-gray-600"
                      }
                    >
                      {showHighLow
                        ? "On"
                        : "Off"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        !showOhlcv;

                      saveShowOhlcv(
                        next
                      );

                      setShowOhlcv(
                        next
                      );
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[11px] hover:bg-brand-overlay-normal"
                  >
                    <span className="text-gray-400">
                      OHLCV values
                    </span>

                    <span
                      className={
                        showOhlcv
                          ? "font-bold text-success"
                          : "font-semibold text-gray-600"
                      }
                    >
                      {showOhlcv
                        ? "On"
                        : "Off"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        !showPositionLines;

                      saveShowPositionLines(
                        next
                      );

                      setShowPositionLines(
                        next
                      );
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[11px] hover:bg-brand-overlay-normal"
                  >
                    <span className="text-gray-400">
                      Positions & orders
                    </span>

                    <span
                      className={
                        showPositionLines
                          ? "font-bold text-success"
                          : "font-semibold text-gray-600"
                      }
                    >
                      {showPositionLines
                        ? "On"
                        : "Off"}
                    </span>
                  </button>
                </div>
              </>
            ) : null}
          </div>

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
        const isSpot = isSpotMarket;

        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-1.5 bg-brand-surface/60 border border-brand-border rounded-xl p-2 mb-2 text-[9px] sm:text-[10px] font-mono animate-in slide-in-from-top-1 duration-150">
            <div>
              <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">Current Price</span>
              <span className="text-brand-text font-bold">
                {typeof currentPrice === "number" && Number.isFinite(currentPrice)
                  ? `$${currentPrice.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}`
                  : "--"}
              </span>
            </div>
            <div>
              <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">24h High</span>
              <span className="text-emerald-400 font-semibold">
                {typeof high24h === "number" && Number.isFinite(high24h) && high24h > 0
                  ? `$${high24h.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}`
                  : "--"}
              </span>
            </div>
            <div>
              <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">24h Low</span>
              <span className="text-rose-400 font-semibold">
                {typeof low24h === "number" && Number.isFinite(low24h) && low24h > 0
                  ? `$${low24h.toLocaleString(undefined, { minimumFractionDigits: symbol === "PURR" ? 4 : 2 })}`
                  : "--"}
              </span>
            </div>
            <div>
              <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">24h Volume</span>
              <span className="text-gray-300 font-bold">
                {typeof volume24h === "number" && Number.isFinite(volume24h)
                  ? (volume24h >= 1_000_000 ? `$${(volume24h / 1_000_000).toFixed(1)}M` : `$${(volume24h / 1_000).toFixed(1)}K`)
                  : "--"}
              </span>
            </div>
            {!isSpot && (
              <>
                <div>
                  <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">Funding Rate</span>
                  <span className="text-success font-bold">
                    {typeof fundingRate === "number" && Number.isFinite(fundingRate)
                      ? `${(fundingRate).toFixed(4)}%`
                      : "--"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">Open Interest</span>
                  <span className="text-gray-300 font-bold">
                    {typeof openInterest === "number" && Number.isFinite(openInterest)
                      ? (openInterest >= 1_000_000 ? `$${(openInterest / 1_000_000).toFixed(1)}M` : `$${(openInterest / 1_000).toFixed(1)}K`)
                      : "--"}
                  </span>
                </div>
              </>
            )}
            <div>
              <span className="text-gray-500 block uppercase tracking-wider text-[8px] font-sans font-bold">24h Change</span>
              <span className={`font-bold ${
                typeof change24h === "number" && Number.isFinite(change24h)
                  ? (change24h >= 0 ? "text-emerald-400" : "text-rose-400")
                  : "text-gray-400"
              }`}>
                {typeof change24h === "number" && Number.isFinite(change24h)
                  ? `${change24h >= 0 ? "+" : ""}${change24h.toFixed(2)}%`
                  : "--"}
              </span>
            </div>
          </div>
        );
      })()}

      {/* Main Chart Area */}
      <div className="relative w-full flex-grow flex items-center justify-center bg-black/10 rounded-2xl overflow-hidden" style={{ height: `${chartHeight}px` }}>
        
        {/* Skeleton loading state */}
        {candlesLoading ? (
          <div className="absolute inset-0 bg-brand-surface/90 flex flex-col items-center justify-center space-y-3 z-20">
            <Activity className="w-8 h-8 text-accent animate-spin" />
            <span className="text-xs font-mono text-gray-400 uppercase tracking-widest">Compiling contract feeds...</span>
          </div>
        ) : !hasCandles ? (
          /* Neutral No-Candle Placeholder */
          <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 font-mono text-xs z-10">
            <Activity className="w-5 h-5 text-gray-600 mb-1 animate-pulse" />
            <span>No live candle history available for this market</span>
          </div>
        ) : (
          <div className="relative h-full w-full">
            <KLineChartPane
              candles={candles}
              interval={interval}
              symbol={displayTicker}
              timezone={timezone}
              chartMode={chartType}
              showHighLow={showHighLow}
              showOhlcv={showOhlcv}
              lines={
                isSpotMarket
                  ? []
                  : priceLines
              }
              showLines={
                !isSpotMarket &&
                showPositionLines
              }
              loadOlderCandles={
                loadOlderCandles
              }
            />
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
        <span>
          {candles.length > 0
            ? new Date(candles[0].time * 1000).toISOString().slice(11, 16)
            : "00:00"}
        </span>
        <span className="flex items-center gap-1 select-none">
          <Sparkles className="w-3 h-3 text-amber-500 animate-spin" /> Custom Liquidity Synced
        </span>
        <span>
          {candles.length > 0
            ? new Date(candles[candles.length - 1].time * 1000).toISOString().slice(11, 16)
            : "00:00"}
        </span>
      </div>
    </div>
  );
}

export default React.memo(TVChartComponent);
