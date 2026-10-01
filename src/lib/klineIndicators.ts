import { registerIndicator, type Chart, type KLineData } from 'klinecharts';
import {
  enabledAverageRows,
  barSource,
  emaSeries,
  smaSeries,
  RSI_BAND_SLOT_COUNT,
  type MaPriceSource,
  type WebIndicatorPrefs,
} from './indicatorPrefs';

export const MA_WEB = 'MA_WEB';
export const EMA_WEB = 'EMA_WEB';
export const VWAP_WEB = 'VWAP_WEB';
export const SUPERTREND_WEB = 'SUPERTREND_WEB';

type AvgExtend = { sources?: MaPriceSource[] };

function figuresFor(shortName: string, params: unknown[]) {
  return params.map((p, i) => ({
    key: `ma${i + 1}`,
    title: `${shortName}${p}: `,
    type: 'line' as const,
  }));
}

function calcAverage(kind: 'sma' | 'ema', dataList: KLineData[], indicator: { calcParams: unknown[]; extendData: unknown }) {
  const params = indicator.calcParams.map((n) => Math.round(Number(n))).filter((n) => Number.isFinite(n) && n >= 2);
  const sources = (indicator.extendData as AvgExtend | undefined)?.sources ?? [];
  const cache = new Map<string, number[]>();
  const series = params.map((period, i) => {
    const src = sources[i] ?? 'close';
    let prices = cache.get(src);
    if (!prices) {
      prices = dataList.map((b) => barSource(b, src));
      cache.set(src, prices);
    }
    return kind === 'ema' ? emaSeries(prices, period) : smaSeries(prices, period);
  });
  return dataList.map((_, i) => {
    const row: Record<string, number> = {};
    for (let idx = 0; idx < series.length; idx++) {
      const v = series[idx][i];
      if (v != null) row[`ma${idx + 1}`] = v;
    }
    return row;
  });
}

function computeATR(data: KLineData[], period: number) {
  const out: Array<{ time: number; value: number }> = [];
  let sum = 0;

  for (let i = 1; i < data.length; i++) {
    const high = data[i].high;
    const low = data[i].low;
    const prevClose = data[i - 1].close;

    const tr = Math.max(
      high - low,
      Math.abs(high - prevClose),
      Math.abs(low - prevClose)
    );

    sum += tr;

    if (i >= period) {
      const prevHigh = data[i - period].high;
      const prevLow = data[i - period].low;

      const prevPrevClose =
        data[i - period - 1]?.close ??
        prevClose;

      const prevTr = Math.max(
        prevHigh - prevLow,
        Math.abs(prevHigh - prevPrevClose),
        Math.abs(prevLow - prevPrevClose)
      );

      sum -= prevTr;
    }

    if (i >= period) {
      const t = data[i].timestamp ?? data[i].time ?? i;
      out.push({
        time: t,
        value: sum / period,
      });
    }
  }

  return out;
}

function calcSupertrend(dataList: KLineData[], indicator: { calcParams: unknown[] }) {
  const period = Math.max(1, Math.round(Number(indicator.calcParams[0])) || 10);
  const multiplier = Number.isFinite(Number(indicator.calcParams[1])) ? Number(indicator.calcParams[1]) : 3;

  const atr = computeATR(dataList, period);
  const atrMap = new Map(atr.map((a) => [a.time, a.value]));

  let prevUpper: number | null = null;
  let prevLower: number | null = null;
  let prevTrend = 1;

  return dataList.map((candle, i) => {
    const t = candle.timestamp ?? candle.time ?? i;
    const a = atrMap.get(t);
    if (a === undefined || a === null) {
      return {};
    }

    const high = candle.high;
    const low = candle.low;
    const close = candle.close;
    const prevClose = i > 0 ? dataList[i - 1].close : close;

    const hl2 = (high + low) / 2;
    let upper = hl2 + multiplier * a;
    let lower = hl2 - multiplier * a;

    if (prevUpper !== null) {
      if (upper > prevUpper && prevClose <= prevUpper) {
        upper = prevUpper;
      }
    }

    if (prevLower !== null) {
      if (lower < prevLower && prevClose >= prevLower) {
        lower = prevLower;
      }
    }

    let trend = prevTrend;
    if (close > (prevUpper ?? upper)) {
      trend = 1;
    }
    if (close < (prevLower ?? lower)) {
      trend = -1;
    }

    const value = trend === 1 ? lower : upper;

    prevUpper = upper;
    prevLower = lower;
    prevTrend = trend;

    return { supertrend: value };
  });
}

let registered = false;

export function ensureKlineAverages() {
  if (registered) return;
  registered = true;
  for (const spec of [
    { name: MA_WEB, shortName: 'MA', kind: 'sma' as const, calcParams: [7, 25, 99] },
    { name: EMA_WEB, shortName: 'EMA', kind: 'ema' as const, calcParams: [7, 50, 200] },
  ]) {
    registerIndicator({
      name: spec.name,
      shortName: spec.shortName,
      series: 'price',
      calcParams: spec.calcParams,
      figures: figuresFor(spec.shortName, spec.calcParams),
      regenerateFigures: (params) => figuresFor(spec.shortName, params),
      shouldUpdate: (prev, curr) => {
        const calc =
          JSON.stringify(prev.calcParams) !== JSON.stringify(curr.calcParams) ||
          JSON.stringify(prev.extendData) !== JSON.stringify(curr.extendData);
        return { calc, draw: true };
      },
      calc: (dataList, indicator) => calcAverage(spec.kind, dataList, indicator),
    });
  }
  registerIndicator({
    name: VWAP_WEB,
    shortName: 'VWAP',
    series: 'price',
    calcParams: [14],
    figures: [{ key: 'vwap', title: 'VWAP: ', type: 'line' }],
    regenerateFigures: (params) => [{ key: 'vwap', title: `VWAP${params[0] ?? ''}: `, type: 'line' }],
    calc: (dataList, indicator) => {
      const period = Math.max(2, Math.round(Number(indicator.calcParams[0]) || 14));
      return dataList.map((_, i) => {
        const from = Math.max(0, i - period + 1);
        let pv = 0;
        let vol = 0;
        for (let j = from; j <= i; j++) {
          const d = dataList[j];
          const tp = (d.high + d.low + d.close) / 3;
          const v = d.volume ?? 0;
          pv += tp * v;
          vol += v;
        }
        return vol > 0 ? { vwap: pv / vol } : {};
      });
    },
  });
  registerIndicator({
    name: SUPERTREND_WEB,
    shortName: 'Supertrend',
    series: 'price',
    calcParams: [10, 3],
    figures: [{ key: 'supertrend', title: 'ST: ', type: 'line' }],
    regenerateFigures: () => [{ key: 'supertrend', title: 'ST: ', type: 'line' }],
    calc: (dataList, indicator) => calcSupertrend(dataList, indicator),
  });
}

function syncAverage(
  chart: Chart,
  name: string,
  shortName: string,
  rows: ReturnType<typeof enabledAverageRows>,
  visible = true,
) {
  const existing = chart.getIndicators({ name });
  if (!rows.length) {
    if (existing.length) chart.removeIndicator({ name });
    return;
  }
  const payload = {
    name,
    shortName,
    visible,
    calcParams: rows.map((r) => r.period),
    extendData: { sources: rows.map((r) => r.source) } satisfies AvgExtend,
    paneId: 'candle_pane',
    styles: {
      lines: rows.map((r) => ({ color: r.color })),
      tooltip: overlayTooltip(),
    },
  };
  if (existing.length) {
    chart.overrideIndicator(payload);
    return;
  }
  chart.createIndicator(payload, true);
}

function syncNamed(
  chart: Chart,
  name: string,
  on: boolean,
  opts: { overlay?: boolean; calcParams?: number[]; styles?: { lines: { color: string; size?: number }[] }; visible?: boolean } = {},
) {
  const existing = chart.getIndicators({ name });
  if (!on) {
    if (existing.length) chart.removeIndicator({ name });
    return;
  }
  if (existing.length > 1) {
    chart.removeIndicator({ name });
  }
  const payload = {
    name,
    visible: opts.visible !== false,
    calcParams: opts.calcParams,
    styles: {
      ...opts.styles,
      ...(opts.overlay ? { tooltip: overlayTooltip() } : {}),
    },
    ...(opts.overlay ? { paneId: 'candle_pane' } : {}),
  };
  if (existing.length === 1) {
    chart.overrideIndicator(payload);
    return;
  }
  chart.createIndicator(payload, !!opts.overlay);
}

const LEGEND_LEFT = 28;

/** Candle tooltip: OHLCV only — no time (crosshair / axis already show it). */
const OHLCV_LEGEND_TEMPLATE = [
  { title: 'O: ', value: '{open}' },
  { title: 'H: ', value: '{high}' },
  { title: 'L: ', value: '{low}' },
  { title: 'C: ', value: '{close}' },
  { title: 'V: ', value: '{volume}' },
];

function candleOhlcvTooltip(show: boolean) {
  return {
    showRule: (show ? 'always' : 'none') as 'always' | 'none',
    offsetLeft: LEGEND_LEFT,
    offsetTop: 6,
    title: { show: false },
    legend: {
      size: 11,
      marginTop: 2,
      marginBottom: 2,
      template: OHLCV_LEGEND_TEMPLATE,
    },
  };
}

function overlayTooltip() {
  return { offsetLeft: LEGEND_LEFT, showRule: 'none' as const };
}

function applyLegendVisibility(chart: Chart, collapsed: boolean, showOhlcv: boolean) {
  chart.setStyles({
    candle: { tooltip: candleOhlcvTooltip(!collapsed && showOhlcv) },
    indicator: { tooltip: { showRule: 'none', offsetLeft: LEGEND_LEFT } },
  });
}

const NEON = '#4ef2bb';

export function applyChartDisplay(
  chart: Chart,
  opts: { mode: 'candle' | 'line'; showHighLow: boolean; showOhlcv: boolean; legendCollapsed?: boolean },
) {
  chart.setStyles({
    candle: {
      type: opts.mode === 'line' ? 'area' : 'candle_solid',
      area: {
        lineSize: 2,
        lineColor: NEON,
        smooth: true,
        backgroundColor: [
          { offset: 0, color: 'rgba(78, 242, 187, 0.32)' },
          { offset: 1, color: 'rgba(78, 242, 187, 0.02)' },
        ],
        point: {
          show: true,
          color: NEON,
          radius: 3,
          rippleColor: 'rgba(78, 242, 187, 0.35)',
          rippleRadius: 10,
          animation: true,
        },
      },
      priceMark: {
        high: { show: opts.showHighLow },
        low: { show: opts.showHighLow },
      },
      tooltip: candleOhlcvTooltip(!opts.legendCollapsed && opts.showOhlcv),
    },
    indicator: { tooltip: { showRule: 'none', offsetLeft: LEGEND_LEFT } },
  });
}

export function applyIndicatorPrefs(
  chart: Chart,
  prefs: WebIndicatorPrefs,
  legendCollapsed = false,
  showOhlcv = true,
) {
  syncAverage(chart, EMA_WEB, 'EMA', enabledAverageRows(prefs.emaRows), prefs.emaVisible);
  syncAverage(chart, MA_WEB, 'MA', enabledAverageRows(prefs.maRows), prefs.maVisible);
  syncNamed(chart, VWAP_WEB, prefs.vwap, {
    overlay: true,
    visible: prefs.vwapVisible !== false,
    calcParams: [Math.max(2, prefs.vwapLength || 14)],
    styles: { lines: [{ color: prefs.vwapColor, size: prefs.vwapLineWidth || 2 }] },
  });
  syncNamed(chart, 'BOLL', prefs.boll, {
    overlay: true,
    visible: prefs.bollVisible !== false,
    calcParams: [Math.max(2, prefs.bollLength || 20), prefs.bollMult || 2],
    styles: { lines: prefs.bollColors.map((color) => ({ color })) },
  });
  syncNamed(chart, 'VOL', prefs.vol, { calcParams: [] });
  syncNamed(chart, 'MACD', prefs.macd, { calcParams: prefs.macdParams });

  const activeRsiRows = (prefs.rsiRows ?? [])
    .filter(
      (row) =>
        row.enabled &&
        Number.isFinite(Number(row.period)) &&
        Number(row.period) > 0,
    )
    .slice(0, RSI_BAND_SLOT_COUNT);

  const rsiOn = prefs.rsi && activeRsiRows.length > 0;
  syncNamed(chart, 'RSI', rsiOn, {
    calcParams: activeRsiRows.map((r) => r.period),
    styles: {
      lines: activeRsiRows.map((r) => ({ color: r.color, size: r.lineWidth || 1 })),
    },
  });

  syncNamed(chart, 'CCI', prefs.cci, {
    calcParams: [20],
    styles: {
      lines: [{ color: prefs.cciColor || '#22d3ee', size: prefs.cciLineWidth || 1 }],
    },
  });

  syncNamed(chart, SUPERTREND_WEB, prefs.supertrend, {
    overlay: true,
    calcParams: [prefs.supertrendPeriod, prefs.supertrendMultiplier],
    styles: { lines: [{ color: prefs.supertrendColor, size: prefs.supertrendLineWidth || 1 }] },
  });
  applyLegendVisibility(chart, legendCollapsed, showOhlcv);
}
