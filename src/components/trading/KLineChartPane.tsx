import {
  useEffect,
  useRef,
  useState,
} from 'react';

import { createPortal } from 'react-dom';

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
  ensureAnonymousLiquidDrawingExtensions,
} from '../../lib/klineDrawingExtensions';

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
  loadDrawings,
  saveDrawings,
  type SavedDrawing,
  type SavedDrawingPoint,
} from '../../lib/drawingStorage';

import {
  MousePointer,
  TrendingUp,
  Minus,
  MoveRight,
  MoveUpRight,
  Split,
  Layers,
  Percent,
  Paintbrush,
  Type,
  Tag,
  Shapes,
  Square,
  Circle,
  Triangle,
  Activity,
  Undo2,
  Trash2,
  Eraser,
  Waves,
  Ruler,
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

import {
  type KlineTradeMarker,
  syncKlineTradeMarkers,
} from '../../lib/klineTradeMarkers';

export type KLineCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type DrawTool =
  | 'segment'
  | 'horizontalStraightLine'
  | 'horizontalRayLine'
  | 'horizontalSegment'
  | 'rayLine'
  | 'straightLine'
  | 'verticalStraightLine'
  | 'verticalRayLine'
  | 'verticalSegment'
  | 'priceLine'
  | 'parallelStraightLine'
  | 'priceChannelLine'
  | 'fibonacciLine'
  | 'brush'
  | 'simpleAnnotation'
  | 'simpleTag'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'parallelogram'
  | 'abcd'
  | 'xabcd'
  | 'threeWaves'
  | 'fiveWaves'
  | 'eightWaves'
  | 'fibonacciSegment'
  | 'fibonacciCircle'
  | 'fibonacciSpiral'
  | 'fibonacciSpeedResistanceFan'
  | 'fibonacciExtension'
  | 'gannBox'
  | 'measure';

export const ALL_DRAWING_TOOL_NAMES: DrawTool[] = [
  'segment',
  'horizontalStraightLine',
  'horizontalRayLine',
  'horizontalSegment',
  'rayLine',
  'straightLine',
  'verticalStraightLine',
  'verticalRayLine',
  'verticalSegment',
  'priceLine',
  'parallelStraightLine',
  'priceChannelLine',
  'fibonacciLine',
  'brush',
  'simpleAnnotation',
  'simpleTag',
  'arrow',
  'rect',
  'circle',
  'triangle',
  'parallelogram',
  'abcd',
  'xabcd',
  'threeWaves',
  'fiveWaves',
  'eightWaves',
  'fibonacciSegment',
  'fibonacciCircle',
  'fibonacciSpiral',
  'fibonacciSpeedResistanceFan',
  'fibonacciExtension',
  'gannBox',
  'measure',
];

interface ToolItem {
  id: DrawTool;
  name: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
}

interface DrawCategory {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  tools: ToolItem[];
}

const USER_DRAWING_GROUP = 'anonymous-liquid-user-drawings';

const DRAW_CATEGORIES: DrawCategory[] = [
  {
    id: 'trend',
    name: 'Trend',
    icon: TrendingUp,
    tools: [
      { id: 'segment', name: 'Trend Line', icon: TrendingUp },
      { id: 'rayLine', name: 'Ray Line', icon: MoveUpRight },
      { id: 'straightLine', name: 'Extended Line', icon: TrendingUp },
    ],
  },
  {
    id: 'horizontal',
    name: 'Horizontal',
    icon: Minus,
    tools: [
      { id: 'horizontalStraightLine', name: 'Horizontal Line', icon: Minus },
      { id: 'horizontalRayLine', name: 'Horizontal Ray', icon: MoveRight },
      { id: 'horizontalSegment', name: 'Horizontal Segment', icon: Minus },
      { id: 'priceLine', name: 'Price Line', icon: Minus },
    ],
  },
  {
    id: 'vertical',
    name: 'Vertical',
    icon: Split,
    tools: [
      { id: 'verticalStraightLine', name: 'Vertical Line', icon: Split },
      { id: 'verticalRayLine', name: 'Vertical Ray', icon: Split },
      { id: 'verticalSegment', name: 'Vertical Segment', icon: Split },
    ],
  },
  {
    id: 'channel',
    name: 'Channel',
    icon: Layers,
    tools: [
      { id: 'parallelStraightLine', name: 'Parallel Channel', icon: Layers },
      { id: 'priceChannelLine', name: 'Price Channel', icon: Layers },
    ],
  },
  {
    id: 'fib',
    name: 'Fib',
    icon: Percent,
    tools: [
      { id: 'fibonacciLine', name: 'Fib Retracement', icon: Percent },
      { id: 'fibonacciSegment', name: 'Fib Segment', icon: Minus },
      { id: 'fibonacciCircle', name: 'Fib Circle', icon: Circle },
      { id: 'fibonacciSpiral', name: 'Fib Spiral', icon: Activity },
      { id: 'fibonacciSpeedResistanceFan', name: 'Fib Speed Fan', icon: TrendingUp },
      { id: 'fibonacciExtension', name: 'Fib Extension', icon: MoveUpRight },
    ],
  },
  {
    id: 'shapes',
    name: 'Shapes',
    icon: Shapes,
    tools: [
      { id: 'arrow', name: 'Arrow', icon: MoveUpRight },
      { id: 'rect', name: 'Rectangle', icon: Square },
      { id: 'circle', name: 'Circle', icon: Circle },
      { id: 'triangle', name: 'Triangle', icon: Triangle },
      { id: 'parallelogram', name: 'Parallelogram', icon: Layers },
    ],
  },
  {
    id: 'patterns',
    name: 'Patterns',
    icon: Activity,
    tools: [
      { id: 'abcd', name: 'ABCD', icon: Activity },
      { id: 'xabcd', name: 'XABCD', icon: Activity },
    ],
  },
  {
    id: 'waves',
    name: 'Waves',
    icon: Waves,
    tools: [
      { id: 'threeWaves', name: '3 Wave', icon: Activity },
      { id: 'fiveWaves', name: '5 Wave', icon: Activity },
      { id: 'eightWaves', name: '8 Wave', icon: Activity },
    ],
  },
  {
    id: 'analysis',
    name: 'Analysis',
    icon: Ruler,
    tools: [
      { id: 'gannBox', name: 'Gann Box', icon: Square },
      { id: 'measure', name: 'Measure', icon: Ruler },
    ],
  },
  {
    id: 'draw',
    name: 'Draw',
    icon: Paintbrush,
    tools: [
      { id: 'brush', name: 'Brush', icon: Paintbrush },
    ],
  },
  {
    id: 'text',
    name: 'Text',
    icon: Type,
    tools: [
      { id: 'simpleAnnotation', name: 'Annotation', icon: Type },
      { id: 'simpleTag', name: 'Tag', icon: Tag },
    ],
  },
];

const UP = '#2DC08E';
const DOWN = '#F92855';

const CANDLE_UP = '#2DC08E';
const CANDLE_DOWN = '#F92855';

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

function getIsLightMode(): boolean {
  if (typeof document === 'undefined') return false;
  return (
    document.documentElement.classList.contains('light') ||
    document.body.classList.contains('light')
  );
}

function getChartThemeStyles(isLight: boolean) {
  const gridColor = isLight ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.08)';
  const axisTextColor = isLight ? '#475569' : AXIS;
  const axisLineColor = isLight ? 'rgba(0, 0, 0, 0.08)' : '#ffffff1f';
  const crosshairLine = isLight ? 'rgba(15, 23, 42, 0.4)' : CROSSHAIR;
  const crosshairBadgeBg = isLight ? '#0f172a' : '#3a3b44';
  const crosshairBadgeText = '#ffffff';

  const drawMain = isLight ? '#334155' : '#F8FAFC';
  const drawBg = isLight ? 'rgba(51, 65, 85, 0.06)' : 'rgba(248, 250, 252, 0.06)';
  const drawPointBorder = isLight ? '#FFFFFF' : '#0F172A';
  const drawPointActiveBorder = isLight ? '#0F172A' : '#FFFFFF';
  const drawPointActiveColor = isLight ? '#1E293B' : '#F8FAFC';
  const textBg = isLight ? '#FFFFFF' : '#0F172A';
  const textColor = isLight ? '#1E293B' : '#F8FAFC';

  return {
    grid: {
      horizontal: { color: gridColor, dashedValue: [3, 3] },
      vertical: { color: gridColor, dashedValue: [3, 3] },
    },
    xAxis: {
      axisLine: { color: axisLineColor },
      tickLine: { color: axisLineColor },
      tickText: { color: axisTextColor, family: FONT, size: 11 },
    },
    yAxis: {
      size: 64,
      axisLine: { show: true, color: axisLineColor },
      tickLine: { color: axisLineColor },
      tickText: { color: axisTextColor, family: FONT, size: 11 },
    },
    separator: { color: axisLineColor },
    crosshair: {
      horizontal: {
        line: { color: crosshairLine },
        text: { backgroundColor: crosshairBadgeBg, color: crosshairBadgeText, family: FONT, size: 11 },
      },
      vertical: {
        line: { color: crosshairLine },
        text: { backgroundColor: crosshairBadgeBg, color: crosshairBadgeText, family: FONT, size: 11 },
      },
    },
    overlay: {
      point: {
        color: drawMain,
        borderColor: drawPointBorder,
        borderSize: 1,
        radius: 4,
        activeColor: drawPointActiveColor,
        activeBorderColor: drawPointActiveBorder,
        activeBorderSize: 2,
        activeRadius: 5,
      },
      line: {
        style: 'solid' as const,
        smooth: false,
        color: drawMain,
        size: 1,
        dashedValue: [2, 2],
      },
      rect: {
        style: 'fill' as const,
        color: drawBg,
        borderColor: drawMain,
        borderSize: 1,
        borderStyle: 'solid' as const,
        borderRadius: 4,
        borderDashedValue: [2, 2],
      },
      polygon: {
        style: 'fill' as const,
        color: drawBg,
        borderColor: drawMain,
        borderSize: 1,
        borderStyle: 'solid' as const,
        borderDashedValue: [2, 2],
      },
      circle: {
        style: 'fill' as const,
        color: drawBg,
        borderColor: drawMain,
        borderSize: 1,
        borderStyle: 'solid' as const,
        borderDashedValue: [2, 2],
      },
      arc: {
        style: 'solid' as const,
        color: drawMain,
        size: 1,
        dashedValue: [2, 2],
      },
      text: {
        style: 'fill' as const,
        color: textColor,
        size: 11,
        family: FONT,
        weight: 'bold',
        borderStyle: 'solid' as const,
        borderDashedValue: [2, 2],
        borderSize: 1,
        borderColor: drawMain,
        borderRadius: 4,
        backgroundColor: textBg,
        paddingLeft: 6,
        paddingRight: 6,
        paddingTop: 3,
        paddingBottom: 3,
      },
    },
  };
}

function applyYAxisEdge(
  chart: Chart,
  compact: boolean,
  isLight = false,
) {
  const axisLineColor = isLight ? 'rgba(0, 0, 0, 0.08)' : '#ffffff1f';
  chart.setStyles({
    yAxis: {
      axisLine: {
        show:
          !compact,

        color:
          compact
            ? 'transparent'
            : axisLineColor,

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

function buildMeasureTexts(points: any[]): string[] {
  const start = points?.[0];
  const end = points?.[1];

  if (
    start?.value === undefined ||
    end?.value === undefined
  ) {
    return [];
  }

  const change =
    end.value - start.value;

  const percent =
    start.value === 0
      ? 0
      : (change / start.value) * 100;

  return [
    `Price Change: ${change.toFixed(2)}`,
    `Change: ${percent.toFixed(2)}%`,
  ];
}

function persistCurrentDrawings(
  chart: Chart | null,
  storageKey: string,
  activeOverlayId?: string | null
) {
  if (!chart || !storageKey) return;

  const overlays = chart.getOverlays({
    groupId: USER_DRAWING_GROUP,
  });

  if (!overlays || overlays.length === 0) {
    saveDrawings(storageKey, []);
    return;
  }

  const completedOverlays = overlays.filter(
    (ov) => ov.id !== activeOverlayId
  );

  const drawingsToSave: SavedDrawing[] = [];

  for (const ov of completedOverlays) {
    if (!ov.name || !ALL_DRAWING_TOOL_NAMES.includes(ov.name as DrawTool)) {
      continue;
    }

    if (!Array.isArray(ov.points) || ov.points.length === 0) {
      continue;
    }

    const validPoints: SavedDrawingPoint[] = [];
    for (const pt of ov.points) {
      if (!pt || typeof pt !== 'object') continue;
      const timestamp = Number(pt.timestamp);
      if (!Number.isFinite(timestamp)) continue;

      const p: SavedDrawingPoint = { timestamp };
      if (pt.value !== undefined) {
        const val = Number(pt.value);
        if (Number.isFinite(val)) {
          p.value = val;
        }
      }
      validPoints.push(p);
    }

    if (validPoints.length === 0) continue;

    const record: SavedDrawing = {
      tool: ov.name,
      points: validPoints,
    };

    if (
      ov.name !== 'measure' &&
      ov.extendData !== undefined &&
      typeof ov.extendData !== 'function'
    ) {
      record.extendData = ov.extendData;
    }

    drawingsToSave.push(record);
  }

  saveDrawings(storageKey, drawingsToSave);
}

export default function KLineChartPane({
  candles,
  interval,
  symbol,
  drawingStorageKey,
  timezone,
  chartMode,
  showHighLow,
  showOhlcv,
  lines,
  showLines,
  tradeMarkers,
  showTradeMarkers,
  loadOlderCandles,
  indicatorsOpen,
  onIndicatorsOpenChange,
}: {
  candles:
    KLineCandle[];

  interval:
    CandleInterval;

  symbol:
    string;

  drawingStorageKey?:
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

  tradeMarkers?: KlineTradeMarker[];

  showTradeMarkers?: boolean;

  loadOlderCandles?: (
    beforeTimestampMs: number
  ) => Promise<{
    candles: KLineCandle[];
    hasMore: boolean;
  }>;

  indicatorsOpen?: boolean;
  onIndicatorsOpenChange?: (open: boolean) => void;
}) {
  const normalizedStorageKey = String(
    drawingStorageKey ||
    symbol ||
    'PERP'
  )
    .trim()
    .toUpperCase();

  const currentDrawingStorageKeyRef =
    useRef(normalizedStorageKey);

  const hostRef =
    useRef<HTMLDivElement>(
      null,
    );

  const chartRef =
    useRef<Chart | null>(
      null,
    );

  const restoreSavedDrawings = (
    chart: Chart,
    storageKey: string,
    isLightMode: boolean
  ) => {
    const saved = loadDrawings(storageKey);
    if (!saved || saved.length === 0) return;

    const themeOverlayStyles = getChartThemeStyles(isLightMode).overlay;

    for (const item of saved) {
      if (!ALL_DRAWING_TOOL_NAMES.includes(item.tool as DrawTool)) {
        continue;
      }
      if (!Array.isArray(item.points) || item.points.length === 0) {
        continue;
      }

      let createdId: string | null = null;

      const createParams: any = {
        name: item.tool,
        groupId: USER_DRAWING_GROUP,
        points: item.points,
        styles: themeOverlayStyles,
        onSelected: () => {
          if (createdId) {
            if (createdId !== activeDrawingIdRef.current) {
              if (activeDrawingIdRef.current) {
                chart.removeOverlay({ id: activeDrawingIdRef.current });
              }
              activeDrawingIdRef.current = null;
              activeDrawToolRef.current = null;
              setDrawTool(null);
              setMenuAnchor(null);
              setSelectedDrawingId(createdId);
            }
          }
          return false;
        },
        onDeselected: () => {
          setSelectedDrawingId((current) =>
            current === createdId ? null : current
          );
          return false;
        },
        onRemoved: () => {
          setSelectedDrawingId((current) =>
            current === createdId ? null : current
          );
          requestAnimationFrame(() => {
            persistCurrentDrawings(
              chartRef.current,
              currentDrawingStorageKeyRef.current,
              activeDrawingIdRef.current
            );
          });
          return false;
        },
        onPressedMoveEnd: () => {
          requestAnimationFrame(() => {
            persistCurrentDrawings(
              chartRef.current,
              currentDrawingStorageKeyRef.current,
              activeDrawingIdRef.current
            );
          });
          return false;
        },
      };

      if (item.tool === 'measure') {
        const currentOverlayStyles = (createParams.styles ?? {}) as any;
        createParams.styles = {
          ...currentOverlayStyles,
          backgroundColor: currentOverlayStyles.polygon?.color,
          lineColor: currentOverlayStyles.line?.color,
          tipBackgroundColor: currentOverlayStyles.text?.backgroundColor,
        };
        createParams.extendData = buildMeasureTexts;
      } else if (item.extendData !== undefined && typeof item.extendData !== 'function') {
        createParams.extendData = item.extendData;
      }

      const overlayId = chart.createOverlay(createParams);
      if (typeof overlayId === 'string') {
        createdId = overlayId;
      }
    }
  };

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

  const activeDrawingIdRef =
    useRef<string | null>(null);

  const activeDrawToolRef =
    useRef<DrawTool | null>(null);

  const [selectedDrawingId, setSelectedDrawingId] =
    useState<string | null>(null);

  const [
    drawnOverlayIds,
    setDrawnOverlayIds,
  ] = useState<string[]>([]);

  const [
    activeCategoryTool,
    setActiveCategoryTool,
  ] = useState<Record<string, DrawTool>>({
    trend: 'segment',
    horizontal: 'horizontalStraightLine',
    vertical: 'verticalStraightLine',
    channel: 'parallelStraightLine',
    fib: 'fibonacciLine',
    shapes: 'rect',
    patterns: 'abcd',
    waves: 'threeWaves',
    analysis: 'gannBox',
    draw: 'brush',
    text: 'simpleAnnotation',
  });

  const [
    menuAnchor,
    setMenuAnchor,
  ] = useState<{ catId: string; top: number; left: number } | null>(null);

  const [isLight, setIsLight] = useState<boolean>(() => getIsLightMode());

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const checkTheme = () => {
      setIsLight(getIsLightMode());
    };

    checkTheme();

    const observer = new MutationObserver(() => {
      checkTheme();
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style'],
    });

    window.addEventListener('storage', checkTheme);

    return () => {
      observer.disconnect();
      window.removeEventListener('storage', checkTheme);
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const themeStyles = getChartThemeStyles(isLight);
    chart.setStyles(themeStyles);

    const userOverlays = chart.getOverlays({ groupId: USER_DRAWING_GROUP });
    if (userOverlays && userOverlays.length > 0) {
      for (const ov of userOverlays) {
        chart.overrideOverlay({
          id: ov.id,
          styles: themeStyles.overlay,
        });
      }
    }
  }, [isLight]);

  useEffect(() => {
    const handleCloseMenu = () => setMenuAnchor(null);
    window.addEventListener('resize', handleCloseMenu);
    window.addEventListener('scroll', handleCloseMenu, true);
    return () => {
      window.removeEventListener('resize', handleCloseMenu);
      window.removeEventListener('scroll', handleCloseMenu, true);
    };
  }, []);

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
    ensureAnonymousLiquidDrawingExtensions();

    const initialThemeStyles = getChartThemeStyles(getIsLightMode());

    const chart =
      init(
        host,
        {
          locale:
            'en-US',

          timezone,

          styles: {
            ...initialThemeStyles,

            candle: {
              bar: {
                upColor:
                  CANDLE_UP,

                downColor:
                  CANDLE_DOWN,

                upBorderColor:
                  CANDLE_UP,

                downBorderColor:
                  CANDLE_DOWN,

                upWickColor:
                  CANDLE_UP,

                downWickColor:
                  CANDLE_DOWN,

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
                    '#FF9600',
                },
                {
                  color:
                    '#935EBD',
                },
                {
                  color:
                    '#1677FF',
                },
                {
                  color:
                    '#E11D74',
                },
                {
                  color:
                    '#01C5C4',
                },
              ],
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
      getIsLightMode(),
    );

    window.requestAnimationFrame(
      () => {
        applyDefaultViewport(
          chart
        );

        restoreSavedDrawings(
          chart,
          normalizedStorageKey,
          getIsLightMode()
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
            getIsLightMode(),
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

      if (chartRef.current) {
        persistCurrentDrawings(
          chartRef.current,
          currentDrawingStorageKeyRef.current,
          activeDrawingIdRef.current
        );
      }

      dispose(
        chart,
      );

      chartRef.current =
        null;
    };
  }, []);

  /*
   * Market / drawingStorageKey change:
   * save old market drawings and load new market drawings.
   */
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) {
      currentDrawingStorageKeyRef.current = normalizedStorageKey;
      return;
    }

    const previousKey = currentDrawingStorageKeyRef.current;
    if (previousKey === normalizedStorageKey) {
      return;
    }

    // A. STOP only current unfinished drawing
    activeDrawToolRef.current = null;
    if (activeDrawingIdRef.current) {
      chart.removeOverlay({ id: activeDrawingIdRef.current });
      activeDrawingIdRef.current = null;
    }

    // B. SAVE completed drawings under the PREVIOUS market key
    persistCurrentDrawings(chart, previousKey, null);

    // C. Remove current chart user drawings
    chart.removeOverlay({
      groupId: USER_DRAWING_GROUP,
    });

    // D. Clear only drawing UI selection state
    setDrawTool(null);
    setMenuAnchor(null);
    setSelectedDrawingId(null);

    // E. Update currentDrawingStorageKeyRef
    currentDrawingStorageKeyRef.current = normalizedStorageKey;

    // F. Load and restore drawings belonging to the NEW market key
    restoreSavedDrawings(chart, normalizedStorageKey, isLight);
  }, [normalizedStorageKey, isLight]);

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

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) {
      return;
    }

    syncKlineTradeMarkers(
      chart,
      tradeMarkers ?? [],
      showTradeMarkers === true
    );
  }, [
    tradeMarkers,
    showTradeMarkers,
    symbol,
    interval,
  ]);

  const startDraw = (next: DrawTool) => {
    const chart = chartRef.current;
    if (!chart) return;

    setSelectedDrawingId(null);

    if (activeDrawingIdRef.current) {
      chart.removeOverlay({ id: activeDrawingIdRef.current });
      activeDrawingIdRef.current = null;
    }

    activeDrawToolRef.current = next;
    setDrawTool(next);

    let createdOverlayId: string | null = null;

    const createParams: any = {
      name: next,
      groupId: USER_DRAWING_GROUP,
      styles: getChartThemeStyles(isLight).overlay,
      onSelected: () => {
        if (createdOverlayId) {
          if (createdOverlayId !== activeDrawingIdRef.current) {
            if (activeDrawingIdRef.current) {
              chart.removeOverlay({ id: activeDrawingIdRef.current });
            }
            activeDrawingIdRef.current = null;
            activeDrawToolRef.current = null;
            setDrawTool(null);
            setMenuAnchor(null);
            setSelectedDrawingId(createdOverlayId);
          }
        }
        return false;
      },
      onDeselected: () => {
        setSelectedDrawingId((current) =>
          current === createdOverlayId ? null : current
        );
        return false;
      },
      onRemoved: () => {
        setSelectedDrawingId((current) =>
          current === createdOverlayId ? null : current
        );
        requestAnimationFrame(() => {
          persistCurrentDrawings(
            chartRef.current,
            currentDrawingStorageKeyRef.current,
            activeDrawingIdRef.current
          );
        });
        return false;
      },
      onPressedMoveEnd: () => {
        requestAnimationFrame(() => {
          persistCurrentDrawings(
            chartRef.current,
            currentDrawingStorageKeyRef.current,
            activeDrawingIdRef.current
          );
        });
        return false;
      },
      onDrawEnd: () => {
        activeDrawingIdRef.current = null;
        setSelectedDrawingId(null);
        requestAnimationFrame(() => {
          persistCurrentDrawings(
            chartRef.current,
            currentDrawingStorageKeyRef.current,
            activeDrawingIdRef.current
          );
          if (activeDrawToolRef.current === next) {
            startDraw(next);
          }
        });
        return false;
      },
    };

    if (next === 'measure') {
      const currentOverlayStyles = (createParams.styles ?? {}) as any;
      createParams.styles = {
        ...currentOverlayStyles,
        backgroundColor: currentOverlayStyles.polygon?.color,
        lineColor: currentOverlayStyles.line?.color,
        tipBackgroundColor: currentOverlayStyles.text?.backgroundColor,
      };

      createParams.extendData = buildMeasureTexts;
    }

    const overlayId = chart.createOverlay(createParams);

    if (typeof overlayId === 'string') {
      createdOverlayId = overlayId;
      activeDrawingIdRef.current = overlayId;
    }
  };

  const handleDeleteSelected = () => {
    const chart = chartRef.current;
    const id = selectedDrawingId;

    if (!chart || !id) return;

    chart.removeOverlay({ id });

    if (activeDrawingIdRef.current === id) {
      activeDrawingIdRef.current = null;
      activeDrawToolRef.current = null;
      setDrawTool(null);
    }

    setSelectedDrawingId(null);

    requestAnimationFrame(() => {
      persistCurrentDrawings(
        chartRef.current,
        currentDrawingStorageKeyRef.current,
        activeDrawingIdRef.current
      );
    });
  };

  const handleCursor = () => {
    activeDrawToolRef.current = null;
    const chart = chartRef.current;

    if (chart && activeDrawingIdRef.current) {
      chart.removeOverlay({ id: activeDrawingIdRef.current });
    }

    activeDrawingIdRef.current = null;
    setDrawTool(null);
    setMenuAnchor(null);
    setSelectedDrawingId(null);
  };

  const handleUndo = () => {
    const chart = chartRef.current;
    if (!chart) return;

    const overlays = chart.getOverlays({
      groupId: USER_DRAWING_GROUP,
    });

    if (overlays && overlays.length > 0) {
      const completedOverlays = overlays.filter(
        (overlay) => overlay.id !== activeDrawingIdRef.current
      );

      if (completedOverlays.length > 0) {
        const last = completedOverlays[completedOverlays.length - 1];
        chart.removeOverlay({ id: last.id });

        if (selectedDrawingId === last.id) {
          setSelectedDrawingId(null);
        }

        requestAnimationFrame(() => {
          persistCurrentDrawings(
            chartRef.current,
            currentDrawingStorageKeyRef.current,
            activeDrawingIdRef.current
          );
        });
      }
    }
  };

  const handleClear = () => {
    activeDrawToolRef.current = null;
    const chart = chartRef.current;
    if (!chart) return;

    chart.removeOverlay({
      groupId: USER_DRAWING_GROUP,
    });

    activeDrawingIdRef.current = null;
    setDrawTool(null);
    setMenuAnchor(null);
    setSelectedDrawingId(null);

    saveDrawings(currentDrawingStorageKeyRef.current, []);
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
    <div className="relative flex h-full min-h-[240px] w-full flex-col overflow-hidden bg-brand-bg">
      {/* HORIZONTAL DRAWING TOOLBAR */}
      <div className="relative z-30 flex h-10 sm:h-11 w-full shrink-0 items-center justify-between border-b border-brand-border/60 bg-brand-surface/40 px-1.5 select-none text-[9px] sm:text-[11px]">
        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto scrollbar-none py-0.5 flex-nowrap w-full">
          {/* Cursor Button */}
          <button
            type="button"
            title="Select drawing to move or delete"
            aria-label="Select drawing"
            onClick={handleCursor}
            className={`flex flex-col items-center justify-center gap-0.5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md transition-colors shrink-0 ${
              drawTool === null
                ? 'border-[#2196F3]/40 bg-[#2196F3]/15 text-[#2196F3] font-semibold shadow-xs'
                : 'text-brand-sub hover:text-brand-text hover:bg-brand-card border border-transparent'
            }`}
          >
            <MousePointer size={12} className="shrink-0" />
            <span className="text-[7px] sm:text-[8px] leading-none whitespace-nowrap">Select</span>
          </button>

          <div className="h-5 w-px bg-brand-border/60 mx-0.5 shrink-0" />

          {/* Categories: Lines, Channel, Fib, Brush, Text */}
          {DRAW_CATEGORIES.map((cat) => {
            const ToolIcon = cat.icon;
            const isCatActive = drawTool !== null && cat.tools.some((t) => t.id === drawTool);
            const isMenuOpen = menuAnchor?.catId === cat.id;

            return (
              <button
                key={cat.id}
                type="button"
                title={`${cat.name} menu`}
                aria-label={cat.name}
                onClick={(e) => {
                  setSelectedDrawingId(null);
                  if (isMenuOpen) {
                    setMenuAnchor(null);
                  } else {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setMenuAnchor({
                      catId: cat.id,
                      top: rect.bottom + 4,
                      left: Math.max(8, Math.min(rect.left, window.innerWidth - 190)),
                    });
                  }
                }}
                className={`flex flex-col items-center justify-center gap-0.5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md border shrink-0 transition-colors ${
                  isCatActive
                    ? 'border-[#2196F3]/40 bg-[#2196F3]/15 text-[#2196F3] font-semibold shadow-xs'
                    : isMenuOpen
                    ? 'border-brand-border bg-brand-card text-brand-text shadow-xs'
                    : 'border-brand-border/60 bg-brand-surface text-brand-sub hover:border-brand-border hover:bg-brand-card hover:text-brand-text'
                }`}
              >
                <ToolIcon size={12} className="shrink-0" />
                <span className="text-[7px] sm:text-[8px] leading-none whitespace-nowrap">{cat.name}</span>
              </button>
            );
          })}

          <div className="h-5 w-px bg-brand-border/60 mx-0.5 shrink-0" />

          {/* Undo Button */}
          <button
            type="button"
            title="Undo last drawing"
            aria-label="Undo"
            onClick={handleUndo}
            className="flex flex-col items-center justify-center gap-0.5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md text-brand-sub hover:text-brand-text hover:bg-brand-card border border-transparent transition-colors shrink-0"
          >
            <Undo2 size={12} className="shrink-0" />
            <span className="text-[7px] sm:text-[8px] leading-none whitespace-nowrap">Undo</span>
          </button>

          {/* Clear All Button (Permanent) */}
          <button
            type="button"
            title="Clear all drawings"
            aria-label="Clear all drawings"
            onClick={handleClear}
            className="flex flex-col items-center justify-center gap-0.5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md text-brand-sub hover:text-red-400 hover:bg-red-500/10 border border-transparent transition-colors shrink-0"
          >
            <Eraser size={12} className="shrink-0" />
            <span className="text-[7px] sm:text-[8px] leading-none whitespace-nowrap">Clear</span>
          </button>
        </div>
      </div>

      {/* ACTUAL CHART CANVAS (Immediately below toolbar) */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        <div
          ref={hostRef}
          className={`absolute inset-0 transition-opacity duration-300 ${
            candles.length < 2 ? 'opacity-25' : 'opacity-100'
          }`}
        />

        {/* Contextual Delete button when a completed drawing is selected */}
        {selectedDrawingId !== null && (
          <button
            type="button"
            title="Delete selected drawing"
            aria-label="Delete selected drawing"
            onClick={handleDeleteSelected}
            className="absolute top-2 right-2 z-20 flex items-center gap-1 px-2 py-1 rounded-md text-red-400 hover:text-red-300 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 transition-colors shadow-sm font-medium text-[10px] sm:text-xs cursor-pointer"
          >
            <Trash2 size={13} className="shrink-0 text-red-400" />
            <span className="whitespace-nowrap">Delete</span>
          </button>
        )}

        {candles.length < 2 ? (
          <div
            className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center bg-brand-bg/30 text-[11px] font-semibold text-brand-sub"
            aria-busy
          >
            Loading chart...
          </div>
        ) : null}
      </div>

      {/* Submenu Portal */}
      {menuAnchor &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[100]"
              onClick={() => setMenuAnchor(null)}
            />
            <div
              className="fixed z-[101] min-w-[180px] max-h-[60dvh] overflow-y-auto rounded-lg border border-brand-border bg-brand-surface/95 dark:bg-brand-card/95 p-1 shadow-2xl backdrop-blur-md flex flex-col gap-0.5 text-xs select-none animate-in fade-in zoom-in-95 duration-100"
              style={{
                top: `${menuAnchor.top}px`,
                left: `${menuAnchor.left}px`,
              }}
            >
              {(() => {
                const cat = DRAW_CATEGORIES.find((c) => c.id === menuAnchor.catId);
                if (!cat) return null;
                const currentToolId = activeCategoryTool[cat.id] || cat.tools[0].id;

                return cat.tools.map((tool) => {
                  const SubIcon = tool.icon;
                  const isCurrent = currentToolId === tool.id;
                  const isDrawingThis = drawTool === tool.id;

                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setSelectedDrawingId(null);
                        setActiveCategoryTool((prev) => ({
                          ...prev,
                          [cat.id]: tool.id,
                        }));
                        setMenuAnchor(null);
                        requestAnimationFrame(() => {
                          startDraw(tool.id);
                        });
                      }}
                      className={`flex items-center gap-2 rounded px-2.5 py-1.5 text-left transition-colors ${
                        isDrawingThis
                          ? 'bg-[#2196F3]/15 text-[#2196F3] font-semibold'
                          : isCurrent
                          ? 'text-brand-text bg-brand-card font-medium shadow-xs border border-brand-border/40'
                          : 'text-brand-sub hover:bg-brand-card/70 hover:text-brand-text border border-transparent'
                      }`}
                    >
                      <SubIcon size={13} className="shrink-0 text-brand-muted" />
                      <span className="truncate">{tool.name}</span>
                    </button>
                  );
                });
              })()}
            </div>
          </>,
          document.body
        )}

      {/* IndicatorSheet (separate, preserved) */}
      <IndicatorSheet
        open={
          indicatorsOpen !== undefined
            ? indicatorsOpen
            : indicatorOpen
        }
        prefs={
          prefs
        }
        onChange={
          patchPrefs
        }
        onClose={() => {
          if (onIndicatorsOpenChange) {
            onIndicatorsOpenChange(false);
          }
          setIndicatorOpen(
            false,
          );
        }}
      />
    </div>
  );
}
