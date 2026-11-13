/**
 * Read-only HideDex Trade Time Machine.
 * Uses real Hyperliquid OHLC candles. Never signs a transaction or predicts a
 * future market outcome. Outputs are historical, overlapping-path estimates.
 */
export type TimeMachineMarket = "perp" | "spot";
export type TimeMachineSide = "long" | "short";
export type TimeMachineInterval = "5m" | "15m";
export type TimeMachineOutcome = "target" | "stop" | "neither" | "ambiguous";
export type HistoricalCandle = { t: number; T: number; o: number; h: number; l: number; c: number };
export type TimeMachineInputs = {
  market: TimeMachineMarket;
  side: TimeMachineSide;
  entry: number;
  stop: number;
  target: number;
  horizonHours: 1 | 4 | 24;
  interval: TimeMachineInterval;
  notionalUsd: number;
  feeBpsPerSide: number;
  slippageBpsPerSide: number;
  fundingPctPer8h: number;
};
export type HistoricalPath = { outcome: TimeMachineOutcome; pnlUsd: number | null; elapsedHours: number };
export type TimeMachineSummary = {
  windows: number;
  target: number;
  stop: number;
  neither: number;
  ambiguous: number;
  resamples: number;
  targetPct: number;
  stopPct: number;
  neitherPct: number;
  ambiguousPct: number;
  meanPnlUsd: number | null;
  p05PnlUsd: number | null;
  medianPnlUsd: number | null;
  p95PnlUsd: number | null;
  riskReward: number;
  sampledStart: number;
  sampledEnd: number;
};
export const TIME_MACHINE_INTERVAL_MS: Record<TimeMachineInterval, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
};
export const TIME_MACHINE_RESAMPLES = 10_000;
const API = "https://api.hyperliquid.xyz/info";

async function info(body: unknown, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(API, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal,
  });
  if (!response.ok) throw new Error("Hyperliquid history request failed (HTTP " + response.status + ").");
  return response.json();
}

/** Spot uses Hyperliquid spot market identifiers, not perpetual ticker names. */
export async function resolveTimeMachineCoin(
  ticker: string, market: TimeMachineMarket, signal?: AbortSignal,
): Promise<string> {
  const symbol = ticker.trim().toUpperCase();
  if (!/^[A-Z0-9]{2,14}$/.test(symbol)) throw new Error("Enter a valid asset symbol (e.g. BTC, ETH or SOL).");
  if (market === "perp") return symbol;
  const raw = await info({ type: "spotMeta" }, signal);
  const metadata = raw as { universe?: { name?: string; tokens?: number[] }[]; tokens?: { name?: string; index?: number }[] };
  if (!Array.isArray(metadata?.universe) || !Array.isArray(metadata.tokens)) {
    throw new Error("Hyperliquid spot market catalog unavailable.");
  }
  const byIndex = new Map<number, string>();
  for (const token of metadata.tokens) {
    if (typeof token.index === "number" && Number.isInteger(token.index) && typeof token.name === "string") {
      byIndex.set(token.index!, token.name.toUpperCase());
    }
  }
  const listing = metadata.universe.find(row =>
    Array.isArray(row.tokens) && row.tokens.length === 2 &&
    byIndex.get(row.tokens[0]) === symbol && byIndex.get(row.tokens[1]) === "USDC"
  );
  if (!listing?.name) throw new Error(symbol + "/USDC spot candles are not available on Hyperliquid.");
  return listing.name;
}

export function validateHistoricalCandles(raw: unknown, interval: TimeMachineInterval, now: number): HistoricalCandle[] {
  if (!Array.isArray(raw)) throw new Error("History service returned an invalid response.");
  const size = TIME_MACHINE_INTERVAL_MS[interval];
  const seen = new Set<number>();
  const candles: HistoricalCandle[] = [];
  for (const item of raw) {
    const v = item as Record<string, unknown> | null;
    if (!v || typeof v !== "object") continue;
    const t = Number(v.t), T = Number(v.T), o = Number(v.o), h = Number(v.h),
      l = Number(v.l), c = Number(v.c);
    if (!Number.isInteger(t) || !Number.isInteger(T) || t < 0 || T > now ||
      T < t || T - t >= size || seen.has(t) ||
      ![o,h,l,c].every(n => Number.isFinite(n) && n > 0) ||
      h < Math.max(o,c) || l > Math.min(o,c) || h < l) continue;
    seen.add(t);
    candles.push({ t, T, o, h, l, c });
  }
  candles.sort((a,b) => a.t - b.t);
  return candles;
}

export async function loadHistoricalCandles(
  ticker: string, market: TimeMachineMarket, interval: TimeMachineInterval, signal?: AbortSignal,
): Promise<{ candles: HistoricalCandle[]; sourceCoin: string }> {
  const sourceCoin = await resolveTimeMachineCoin(ticker, market, signal);
  const until = Date.now();
  const lookbackDays = interval === "5m" ? 14 : 30; // Both remain under the most-recent-5000-candles cap.
  const from = until - lookbackDays * 86_400_000;
  const raw = await info({ type: "candleSnapshot",
    req: { coin: sourceCoin, interval, startTime: from, endTime: until } }, signal);
  const candles = validateHistoricalCandles(raw, interval, until);
  if (candles.length < 36) {
    throw new Error("Insufficient completed real candles for this asset. No result was estimated.");
  }
  return { candles, sourceCoin };
}
export function validateTimeMachineInputs(input: TimeMachineInputs): void {
  const {entry, stop, target, market, side, notionalUsd, feeBpsPerSide, slippageBpsPerSide, fundingPctPer8h}=input;
  if (![entry,stop,target].every(x=>Number.isFinite(x)&&x>0)) throw new Error("Entry, stop-loss and take-profit must all be positive prices.");
  if (side !== "long" && side !== "short") throw new Error("Unsupported direction.");
  if (market === "spot" && side !== "long") throw new Error("Spot Time Machine supports long only.");
  if (side === "long" ? !(stop < entry && target > entry) : !(stop > entry && target < entry))
    throw new Error("For Long: stop < entry < target. For Short: target < entry < stop.");
  if (!Number.isFinite(notionalUsd) || notionalUsd <= 0 || notionalUsd > 1e9)
    throw new Error("Enter valid USD trade notional (max $1B).");
  if (![feeBpsPerSide, slippageBpsPerSide].every(x=>Number.isFinite(x)&&x>=0&&x<=100))
    throw new Error("Fees and slippage must be between 0 and 100 basis points per side.");
  if (!Number.isFinite(fundingPctPer8h) || Math.abs(fundingPctPer8h) > 10)
    throw new Error("Funding assumption must be within ±10% per 8 hours.");
  if (![1,4,24].includes(input.horizonHours) || !Object.hasOwn(TIME_MACHINE_INTERVAL_MS,input.interval))
    throw new Error("Unsupported horizon or candle interval.");
}

export function scoreHistoricalPath(
  data: HistoricalCandle[], start: number, count: number, input: TimeMachineInputs,
): HistoricalPath {
  const first = data[start];
  if (!first || start+count >= data.length) throw new Error("Incomplete historical path.");
  const historicalEntry = first.c; // Entry at a completed close. Only subsequent candles are examined.
  const direction = input.side === "long" ? 1 : -1;
  const stopRatio = input.stop / input.entry;
  const targetRatio = input.target / input.entry;
  const stopLevel = historicalEntry * stopRatio;
  const targetLevel = historicalEntry * targetRatio;
  let result: TimeMachineOutcome = "neither", exit = data[start+count].c, bars = count;
  for (let j=1;j<=count;j++) {
    const candle=data[start+j];
    const tp = input.side === "long" ? candle.h >= targetLevel : candle.l <= targetLevel;
    const sl = input.side === "long" ? candle.l <= stopLevel : candle.h >= stopLevel;
    if (tp && sl) { result="ambiguous"; bars=j; break; }
    if (tp) { result="target"; exit=targetLevel; bars=j; break; }
    if (sl) { result="stop"; exit=stopLevel; bars=j; break; }
  }
  const elapsedHours=bars*TIME_MACHINE_INTERVAL_MS[input.interval]/3_600_000;
  if (result==="ambiguous") return {outcome:result,pnlUsd:null,elapsedHours};
  const gross=((exit-historicalEntry)/historicalEntry)*direction*input.notionalUsd;
  const tradingCosts=2*(input.feeBpsPerSide+input.slippageBpsPerSide)/10_000*input.notionalUsd;
  const fundingCost=input.market==="perp" ? (input.fundingPctPer8h/100)*(elapsedHours/8)*direction*input.notionalUsd : 0;
  return {outcome:result,pnlUsd:gross-tradingCosts-fundingCost,elapsedHours};
}
function percentile(sorted: number[], fraction: number): number | null {
  if (sorted.length===0) return null;
  const ix=(sorted.length-1)*fraction, base=Math.floor(ix), rem=ix-base;
  return sorted[base]+(sorted[Math.min(sorted.length-1,base+1)]-sorted[base])*rem;
}
export function analyzeTimeMachine(
  candles: HistoricalCandle[], input: TimeMachineInputs, resamples=TIME_MACHINE_RESAMPLES,
): TimeMachineSummary {
  validateTimeMachineInputs(input);
  if (resamples < 1 || resamples > 10_000 || !Number.isInteger(resamples))
    throw new Error("Invalid resampling count.");
  const intervalMs=TIME_MACHINE_INTERVAL_MS[input.interval];
  const horizonBars=(input.horizonHours*3_600_000)/intervalMs;
  if (!Number.isInteger(horizonBars)) throw new Error("Horizon must be a multiple of the candle interval.");
  if (candles.length < horizonBars+100) throw new Error("Not enough historical candles to estimate this horizon (need at least 100 eligible windows).");
  const scored: HistoricalPath[]=[];
  const startTimes: number[]=[];
  // Exclude gaps and overlapping/current unfinished candles; historical windows may overlap.
  let lastGap=-1;
  for (let i=0;i+horizonBars<candles.length;i++) {
    const last=i+horizonBars;
    for (let k=Math.max(i+1,lastGap+1);k<=last;k++) {
      if (candles[k].t-candles[k-1].t!==intervalMs) lastGap=k;
    }
    if (lastGap>i) continue;
    scored.push(scoreHistoricalPath(candles,i,horizonBars,input));
    startTimes.push(candles[i].T);
  }
  if(scored.length<100) throw new Error("Not enough continuous, completed historical paths. Refusing to show probabilities.");
  const counts:{[K in TimeMachineOutcome]:number}={target:0,stop:0,neither:0,ambiguous:0};
  for(const row of scored) counts[row.outcome]++;
  const resolved=scored.filter(x=>x.pnlUsd!==null).map(x=>x.pnlUsd!);
  // Fixed seed: repeatable bootstrap resampling. Duplicates are expected; resamples
  // are not 10,000 independent real trades or statistically independent paths.
  let state=0x41c6ce57;
  const next=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
  const draws:number[]=[];
  if(resolved.length>0)for(let i=0;i<resamples;i++)draws.push(resolved[Math.floor(next()*resolved.length)]);
  draws.sort((a,b)=>a-b);
  const average=resolved.length?resolved.reduce((acc,x)=>acc+x,0)/resolved.length:null;
  const total=scored.length;
  return {
    windows:total, ...counts, resamples:draws.length,
    targetPct:100*counts.target/total,
    stopPct:100*counts.stop/total,
    neitherPct:100*counts.neither/total,
    ambiguousPct:100*counts.ambiguous/total,
    meanPnlUsd:average,p05PnlUsd:percentile(draws,.05),
    medianPnlUsd:percentile(draws,.5),p95PnlUsd:percentile(draws,.95),
    riskReward:Math.abs((input.target-input.entry)/(input.entry-input.stop)),
    sampledStart:Math.min(...startTimes),sampledEnd:Math.max(...startTimes),
  };
}
