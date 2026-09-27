import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  dispose,
  init,
  type Chart,
  type KLineData,
  type Period,
} from 'klinecharts';

import {
  applyChartDisplay,
  applyIndicatorPrefs,
  ensureKlineAverages,
} from '../../lib/klineIndicators';

import {
  loadIndicatorPrefs,
  saveIndicatorPrefs,
  type WebIndicatorPrefs,
} from '../../lib/indicatorPrefs';

import {
  type CandleInterval,
  type ChartMode,
} from '../../lib/chartPrefs';

import {
  SlidersHorizontal,
  TrendingUp,
  Minus,
  Percent,
  Trash2,
  ChevronRight,
} from 'lucide-react';

import {
  IndicatorSheet,
} from './IndicatorSheet';

import type {
  ChartPriceLine,
} from '../../lib/chartLines';

import {
  syncKlinePriceLines,
} from '../../lib/klineLines';

export type KLineCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

type DrawTool =
  | 'segment'
  | 'horizontalStraightLine'
  | 'fibonacciLine';

const DRAW_TOOLS: {
  id: DrawTool;
  title: string;
}[] = [
  {
    id: 'segment',
    title: 'Trend line',
  },
  {
    id: 'horizontalStraightLine',
    title: 'Horizontal line',
  },
  {
    id: 'fibonacciLine',
    title: 'Fib retracement',
  },
];

const UP =
  '#77c7af';

const DOWN =
  '#ff9c9c';

const NEON =
  '#4ef2bb';

const CROSSHAIR =
  '#ffffff66';

const GRID =
  '#ffffff14';

const AXIS =
  '#ffffff99';

const FONT =
  'Inter, ui-sans-serif, system-ui, sans-serif';

const DEFAULT_BAR_SPACE =
  8;

const RIGHT_OFFSET_PX =
  96;

function candleTimestampMs(
  time: number,
): number {
  if (
    !Number.isFinite(time)
  ) {
    return 0;
  }

  /*
   * Current Anonymous Liquid TVChart stores
   * candle time in seconds.
   *
   * Hyperliquid/source KLine candles use
   * millisecond timestamps.
   *
   * Preserve either form safely.
   */
  return time < 1e12
    ? Math.floor(
        time * 1000,
      )
    : Math.floor(time);
}

function toBar(
  candle: KLineCandle,
): KLineData {
  return {
    timestamp:
      candleTimestampMs(
        candle.time,
      ),

    open:
      candle.open,

    high:
      candle.high,

    low:
      candle.low,

    close:
      candle.close,

    volume:
      candle.volume,
  };
}

function toPeriod(
  interval: CandleInterval,
): Period {
  switch (interval) {
    case '1m':
      return {
        span: 1,
        type: 'minute',
      };

    case '3m':
      return {
        span: 3,
        type: 'minute',
      };

    case '5m':
      return {
        span: 5,
        type: 'minute',
      };

    case '15m':
      return {
        span: 15,
        type: 'minute',
      };

    case '30m':
      return {
        span: 30,
        type: 'minute',
      };

    case '1h':
      return {
        span: 1,
        type: 'hour',
      };

    case '2h':
      return {
        span: 2,
        type: 'hour',
      };

    case '4h':
      return {
        span: 4,
        type: 'hour',
      };

    case '8h':
      return {
        span: 8,
        type: 'hour',
      };

    case '12h':
      return {
        span: 12,
        type: 'hour',
      };

    case '1d':
      return {
        span: 1,
        type: 'day',
      };

    case '3d':
      return {
        span: 3,
        type: 'day',
      };

    case '1w':
      return {
        span: 1,
        type: 'week',
      };

    case '1M':
      return {
        span: 1,
        type: 'month',
      };
  }
}

function applyYAxisEdge(
  chart: Chart,
  compact: boolean,
) {
  chart.setStyles({
    yAxis: {
      axisLine: {
        show:
          !compact,

        color:
          compact
            ? 'transparent'
            : '#ffffff1f',

        size:
          compact
            ? 0
            : 1,
      },
    },
  });
}

function applyDefaultViewport(
  chart: Chart,
) {
  chart.setBarSpace(
    DEFAULT_BAR_SPACE,
  );

  chart.setOffsetRightDistance(
    RIGHT_OFFSET_PX,
  );

  chart.scrollToRealTime(
    0,
  );
}

function resetAndScrollToLatest(
  chart: Chart,
) {
  chart.resetData();

  window.requestAnimationFrame(
    () => {
      applyDefaultViewport(
        chart
      );

      window.requestAnimationFrame(
        () =>
          applyDefaultViewport(
            chart
          )
      );
    }
  );
}

export default function KLineChartPane({
  candles,
  interval,
  symbol,
  timezone,
  chartMode,
  showHighLow,
  showOhlcv,
  lines,
  showLines,
  loadOlderCandles,
}: {
  candles:
    KLineCandle[];

  interval:
    CandleInterval;

  symbol:
    string;

  timezone:
    string;

  chartMode:
    ChartMode;

  showHighLow:
    boolean;

  showOhlcv:
    boolean;

  lines?: ChartPriceLine[];

  showLines?: boolean;

  loadOlderCandles?: (
    beforeTimestampMs: number
  ) => Promise<{
    candles: KLineCandle[];
    hasMore: boolean;
  }>;
}) {
  const hostRef =
    useRef<HTMLDivElement>(
      null,
    );

  const chartRef =
    useRef<Chart | null>(
      null,
    );

  const candlesRef =
    useRef(candles);

  const loadOlderRef =
    useRef(
      loadOlderCandles
    );

  loadOlderRef.current =
    loadOlderCandles;

  const pushRef =
    useRef<
      ((
        bar: KLineData,
      ) => void) |
      null
    >(null);

  const historyRef =
    useRef({
      first: 0,
      length: 0,
      ready: false,
    });

  const lastPushRef =
    useRef<
      KLineCandle |
      null
    >(null);

  const [
    indicatorOpen,
    setIndicatorOpen,
  ] =
    useState(false);

  const [
    drawTool,
    setDrawTool,
  ] = useState<DrawTool | null>(
    null,
  );

  const [
    drawingRailOpen,
    setDrawingRailOpen,
  ] = useState(false);

  const [
    prefs,
    setPrefs,
  ] =
    useState<WebIndicatorPrefs>(
      () =>
        loadIndicatorPrefs(),
    );

  const prefsRef =
    useRef(prefs);

  prefsRef.current =
    prefs;

  candlesRef.current =
    candles;

  /*
   * Create / destroy the KLine engine.
   */
  useEffect(() => {
    const host =
      hostRef.current;

    if (!host) {
      return;
    }

    ensureKlineAverages();

    const chart =
      init(
        host,
        {
          locale:
            'en-US',

          timezone,

          styles: {
            grid: {
              horizontal: {
                color:
                  GRID,

                dashedValue:
                  [
                    3,
                    3,
                  ],
              },

              vertical: {
                color:
                  GRID,

                dashedValue:
                  [
                    3,
                    3,
                  ],
              },
            },

            candle: {
              bar: {
                upColor:
                  UP,

                downColor:
                  DOWN,

                upBorderColor:
                  UP,

                downBorderColor:
                  DOWN,

                upWickColor:
                  UP,

                downWickColor:
                  DOWN,

                noChangeColor:
                  '#888888',
              },

              priceMark: {
                last: {
                  upColor:
                    UP,

                  downColor:
                    DOWN,

                  text: {
                    size:
                      11,

                    family:
                      FONT,

                    color:
                      '#0a0a0a',
                  },
                },

                high: {
                  color:
                    AXIS,

                  textFamily:
                    FONT,
                },

                low: {
                  color:
                    AXIS,

                  textFamily:
                    FONT,
                },
              },

              tooltip: {
                offsetLeft:
                  28,

                offsetTop:
                  6,

                legend: {
                  color:
                    AXIS,

                  family:
                    FONT,

                  size:
                    11,

                  marginTop:
                    2,

                  marginBottom:
                    2,

                  template: [
                    {
                      title:
                        'O: ',

                      value:
                        '{open}',
                    },

                    {
                      title:
                        'H: ',

                      value:
                        '{high}',
                    },

                    {
                      title:
                        'L: ',

                      value:
                        '{low}',
                    },

                    {
                      title:
                        'C: ',

                      value:
                        '{close}',
                    },

                    {
                      title:
                        'V: ',

                      value:
                        '{volume}',
                    },
                  ],
                },

                title: {
                  show:
                    false,

                  color:
                    AXIS,

                  family:
                    FONT,

                  size:
                    11,
                },
              },
            },

            indicator: {
              tooltip: {
                showRule:
                  'none',

                offsetLeft:
                  28,

                title: {
                  color:
                    AXIS,

                  family:
                    FONT,

                  size:
                    11,
                },

                legend: {
                  color:
                    AXIS,

                  family:
                    FONT,

                  size:
                    11,
                },
              },

              lines: [
                {
                  color:
                    NEON,
                },
                {
                  color:
                    '#27d821',
                },
                {
                  color:
                    '#5eead4',
                },
                {
                  color:
                    '#e0be70',
                },
                {
                  color:
                    '#c084fc',
                },
              ],
            },

            xAxis: {
              axisLine: {
                color:
                  '#ffffff1f',
              },

              tickLine: {
                color:
                  '#ffffff1f',
              },

              tickText: {
                color:
                  AXIS,

                family:
                  FONT,

                size:
                  11,
              },
            },

            yAxis: {
              size:
                64,

              axisLine: {
                show:
                  true,

                color:
                  '#ffffff1f',
              },

              tickLine: {
                color:
                  '#ffffff1f',
              },

              tickText: {
                color:
                  AXIS,

                family:
                  FONT,

                size:
                  11,
              },
            },

            separator: {
              color:
                '#ffffff1f',
            },

            crosshair: {
              horizontal: {
                line: {
                  color:
                    CROSSHAIR,
                },

                text: {
                  backgroundColor:
                    '#3a3b44',

                  color:
                    '#fff',

                  family:
                    FONT,

                  size:
                    11,
                },
              },

              vertical: {
                line: {
                  color:
                    CROSSHAIR,
                },

                text: {
                  backgroundColor:
                    '#3a3b44',

                  color:
                    '#fff',

                  family:
                    FONT,

                  size:
                    11,
                },
              },
            },

            overlay: {
              line: {
                color:
                  NEON,

                size:
                  1,
              },

              point: {
                color:
                  NEON,

                borderColor:
                  '#4ef2bb55',

                activeColor:
                  NEON,
              },

              text: {
                backgroundColor:
                  NEON,

                color:
                  '#0a0a0a',

                family:
                  FONT,
              },
            },
          },
        },
      );

    if (!chart) {
      return;
    }

    chartRef.current =
      chart;

    chart.setSymbol({
      ticker:
        symbol ||
        'PERP',

      pricePrecision:
        4,

      volumePrecision:
        2,
    });

    chart.setPeriod(
      toPeriod(
        interval,
      ),
    );

    chart.setDataLoader({
      getBars: async ({
        type,
        timestamp,
        callback,
      }) => {
        if (
          type ===
            'forward' &&
          timestamp != null &&
          loadOlderRef.current
        ) {
          try {
            const page =
              await loadOlderRef.current(
                timestamp
              );

            callback(
              page.candles.map(
                toBar
              ),
              {
                forward:
                  page.hasMore,

                backward:
                  false,
              }
            );
          } catch {
            callback(
              [],
              {
                forward:
                  false,

                backward:
                  false,
              }
            );
          }

          return;
        }

        if (
          type ===
          'backward'
        ) {
          callback(
            [],
            {
              forward:
                true,

              backward:
                false,
            }
          );

          return;
        }

        const bars =
          candlesRef.current;

        callback(
          bars.length < 2
            ? []
            : bars.map(
                toBar
              ),
          {
            forward:
              !!loadOlderRef.current,

            backward:
              false,
          }
        );
      },

      subscribeBar: ({
        callback,
      }) => {
        pushRef.current =
          callback;
      },

      unsubscribeBar:
        () => {
          pushRef.current =
            null;
        },
    });

    applyIndicatorPrefs(
      chart,
      prefsRef.current,
      false,
      showOhlcv,
    );

    applyChartDisplay(
      chart,
      {
        mode:
          chartMode,

        showHighLow,

        showOhlcv,

        legendCollapsed:
          false,
      },
    );

    applyYAxisEdge(
      chart,
      host.clientWidth <
        640,
    );

    window.requestAnimationFrame(
      () => {
        applyDefaultViewport(
          chart
        );

        window.requestAnimationFrame(
          () =>
            applyDefaultViewport(
              chart
            )
        );
      }
    );

    let lastWidth =
      host.clientWidth;

    let lastHeight =
      host.clientHeight;

    const resizeObserver =
      new ResizeObserver(
        () => {
          const width =
            host.clientWidth;

          const height =
            host.clientHeight;

          if (
            width ===
              lastWidth &&
            height ===
              lastHeight
          ) {
            return;
          }

          lastWidth =
            width;

          lastHeight =
            height;

          applyYAxisEdge(
            chart,
            width < 640,
          );

          chart.resize();
        },
      );

    resizeObserver.observe(
      host,
    );

    return () => {
      resizeObserver.disconnect();

      pushRef.current =
        null;

      dispose(
        chart,
      );

      chartRef.current =
        null;
    };
  }, []);

  /*
   * Timezone can change without
   * rebuilding the chart.
   */
  useEffect(() => {
    chartRef.current
      ?.setTimezone(
        timezone,
      );
  }, [
    timezone,
  ]);

  /*
   * Symbol / timeframe change:
   * reset authoritative history.
   */
  useEffect(() => {
    const chart =
      chartRef.current;

    if (!chart) {
      return;
    }

    chart.setSymbol({
      ticker:
        symbol ||
        'PERP',

      pricePrecision:
        4,

      volumePrecision:
        2,
    });

    chart.setPeriod(
      toPeriod(
        interval,
      ),
    );

    historyRef.current = {
      first: 0,
      length: 0,
      ready: false,
    };

    lastPushRef.current =
      null;

    if (
      candlesRef.current
        .length >= 2
    ) {
      resetAndScrollToLatest(
        chart
      );
    }
  }, [
    symbol,
    interval,
  ]);

  /*
   * Historical / live candle sync.
   *
   * Full history reset only when
   * history actually changes.
   *
   * Ordinary live updates push only
   * the last candle.
   */
  useEffect(() => {
    const chart =
      chartRef.current;

    if (
      !chart ||
      candles.length < 2
    ) {
      if (
        !candles.length
      ) {
        historyRef.current = {
          first: 0,
          length: 0,
          ready: false,
        };

        lastPushRef.current =
          null;
      }

      return;
    }

    const first =
      candleTimestampMs(
        candles[0].time,
      );

    const last =
      candles[
        candles.length - 1
      ];

    const history =
      historyRef.current;

    if (
      !history.ready ||
      first !==
        history.first ||
      candles.length <
        history.length
    ) {
      historyRef.current = {
        first,
        length:
          candles.length,
        ready:
          true,
      };

      lastPushRef.current =
        last;

      resetAndScrollToLatest(
        chart
      );

      return;
    }

    historyRef.current = {
      first,
      length:
        candles.length,
      ready:
        true,
    };

    const prev =
      lastPushRef.current;

    if (
      prev &&
      prev.time ===
        last.time &&
      prev.open ===
        last.open &&
      prev.high ===
        last.high &&
      prev.low ===
        last.low &&
      prev.close ===
        last.close &&
      prev.volume ===
        last.volume
    ) {
      return;
    }

    lastPushRef.current =
      last;

    pushRef.current?.(
      toBar(last),
    );
  }, [
    candles,
  ]);

  /*
   * Re-apply visual mode and
   * indicators when settings change.
   */
  useEffect(() => {
    const chart =
      chartRef.current;

    if (!chart) {
      return;
    }

    applyIndicatorPrefs(
      chart,
      prefs,
      false,
      showOhlcv,
    );

    applyChartDisplay(
      chart,
      {
        mode:
          chartMode,

        showHighLow,

        showOhlcv,

        legendCollapsed:
          false,
      },
    );
  }, [
    prefs,
    chartMode,
    showHighLow,
    showOhlcv,
  ]);

  useEffect(() => {
    const chart =
      chartRef.current;

    if (!chart) {
      return;
    }

    syncKlinePriceLines(
      chart,
      showLines === false
        ? []
        : (
            lines ??
            []
          ),
    );
  }, [
    lines,
    showLines,
    symbol,
    interval,
  ]);

  const startDraw = (
    next: DrawTool,
  ) => {
    const chart =
      chartRef.current;

    if (!chart) {
      return;
    }

    setDrawTool(next);

    chart.createOverlay(
      next,
    );
  };

  const clearDrawings =
    () => {
      const chart =
        chartRef.current;

      for (
        const drawing of
        DRAW_TOOLS
      ) {
        chart?.removeOverlay({
          name:
            drawing.id,
        });
      }

      setDrawTool(
        null,
      );
    };

  const patchPrefs = (
    next:
      WebIndicatorPrefs,
  ) => {
    setPrefs(next);

    saveIndicatorPrefs(
      next,
    );
  };

  return (
    <div className="relative h-full min-h-[240px] w-full overflow-hidden bg-brand-bg">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-20 flex items-center">
        <div className="pointer-events-auto flex items-center">
          {drawingRailOpen ? (
            <div className="ml-1 flex flex-col rounded-md border border-brand-border bg-brand-bg/90 py-1 shadow-lg backdrop-blur-sm">
              {DRAW_TOOLS.map(
                (drawing) => {
                  const active =
                    drawTool ===
                    drawing.id;

                  const Icon =
                    drawing.id ===
                    'segment'
                      ? TrendingUp
                      : drawing.id ===
                          'horizontalStraightLine'
                        ? Minus
                        : Percent;

                  return (
                    <button
                      key={
                        drawing.id
                      }
                      type="button"
                      title={
                        drawing.title
                      }
                      onClick={() =>
                        startDraw(
                          drawing.id,
                        )
                      }
                      className={`flex h-8 w-8 items-center justify-center transition-colors ${
                        active
                          ? 'text-accent'
                          : 'text-brand-sub hover:text-brand-text'
                      }`}
                    >
                      <Icon
                        size={17}
                      />
                    </button>
                  );
                },
              )}

              <div className="mx-1 my-0.5 h-px bg-brand-border" />

              <button
                type="button"
                title="Remove drawings"
                onClick={
                  clearDrawings
                }
                className="flex h-8 w-8 items-center justify-center text-brand-sub transition-colors hover:text-red-400"
              >
                <Trash2
                  size={16}
                />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            aria-label={
              drawingRailOpen
                ? 'Hide drawing tools'
                : 'Show drawing tools'
            }
            title="Drawing tools"
            onClick={() =>
              setDrawingRailOpen(
                (open) =>
                  !open,
              )
            }
            className="flex h-8 w-4 items-center justify-center rounded-r-md border border-l-0 border-brand-border bg-brand-bg/90 text-brand-sub backdrop-blur-sm transition-colors hover:text-brand-text"
          >
            <ChevronRight
              size={12}
              className={
                drawingRailOpen
                  ? 'rotate-180'
                  : ''
              }
            />
          </button>
        </div>
      </div>

      <button
        type="button"
        title="Indicators"
        onClick={() =>
          setIndicatorOpen(
            true,
          )
        }
        className="absolute right-2 top-2 z-20 inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-border bg-brand-bg/90 px-2.5 text-[11px] font-semibold text-brand-sub shadow-sm backdrop-blur hover:bg-brand-overlay-normal hover:text-brand-text"
      >
        <SlidersHorizontal
          size={14}
        />

        <span>
          Indicators
        </span>
      </button>

      <IndicatorSheet
        open={
          indicatorOpen
        }
        prefs={
          prefs
        }
        onChange={
          patchPrefs
        }
        onClose={() =>
          setIndicatorOpen(
            false,
          )
        }
      />

      <div
        ref={
          hostRef
        }
        className={`absolute inset-0 transition-opacity duration-300 ${
          candles.length <
          2
            ? 'opacity-25'
            : 'opacity-100'
        }`}
      />

      {candles.length <
      2 ? (
        <div
          className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center bg-brand-bg/30 text-[11px] font-semibold text-brand-sub"
          aria-busy
        >
          Loading chart...
        </div>
      ) : null}
    </div>
  );
}
