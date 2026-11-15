/**
 * Read-only HideDex Trade Time Machine.
 * Uses real Hyperliquid OHLC candles. Never signs a transaction or predicts a
 * future market outcome. Outputs are historical, overlapping-path estimates.
 */
export type TimeMachineMarket = "perp" | "spot";
export type TimeMachineSide = "long" | "short";
export type TimeMachineInterval = "5m" | "15m" | "30m" | "1h" | "2h" | "4h" | "1d";
export type TimeMachineHorizon = 1 | 2 | 4 | 8 | 12 | 24 | 48 | 72 | 168;
export type TimeMachineOutcome = "target" | "stop" | "neither" | "ambiguous";
export type HistoricalCandle = { t: number; T: number; o: number; h: number; l: number; c: number };
export type TimeMachineInputs = {
  market: TimeMachineMarket;
  side: TimeMachineSide;
  entry: number;
  stop: number;
  stopEnabled?: boolean;
  target: number;
  /** Fixed: actual USD price levels. Relative: target/entry ratios at every historical close. */
  priceMode?: "fixed" | "relative";
  horizonHours: TimeMachineHorizon;
  interval: TimeMachineInterval;
  notionalUsd: number;
  feeBpsPerSide: number;
  slippageBpsPerSide: number;
  fundingPctPer8h: number;
};
export type HistoricalPath = { outcome: TimeMachineOutcome; pnlUsd: number | null; elapsedHours: number;
  enteredAt: number; resolvedAt: number; entryPrice: number; exitPrice: number | null; }; 
export type TimeMachineAsset = { id:string; sourceCoin:string; symbol:string; name:string;
  logoSymbol:string; venue:string; market:TimeMachineMarket; quote:string; maxLeverage?:number };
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
  riskReward: number | null;
  sampledStart: number;
  sampledEnd: number;
  candlesCount: number;
  priceMode: "fixed" | "relative";
  periodHigh: number;
  periodLow: number;
  /** Number of candles that crossed the supplied absolute price, regardless of order. */
  entryTouchedCandles: number;
  targetTouchedCandles: number;
  history: HistoricalPath[];
};
export const TIME_MACHINE_INTERVAL_MS: Record<TimeMachineInterval, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "30m": 30 * 60_000,
  "1h": 60 * 60_000,
  "2h": 2 * 60 * 60_000,
  "4h": 4 * 60 * 60_000,
  "1d": 24 * 60 * 60_000,
};
export const TIME_MACHINE_RESAMPLES = 10_000;
export const TIME_MACHINE_HORIZONS: readonly TimeMachineHorizon[] = [1,2,4,8,12,24,48,72,168];
export const TIME_MACHINE_PERIODS = [7,14,30,45,60,90,120,150,180,270,365,730] as const;
export const TIME_MACHINE_CANDLE_MAX = 4_700; // Stay below Hyperliquid's approx 5k recent-candle ceiling.
export const maxTimeMachineHistoryDays = (interval: TimeMachineInterval) =>
  Math.floor((TIME_MACHINE_CANDLE_MAX*TIME_MACHINE_INTERVAL_MS[interval])/86_400_000);
const ASSET_CACHE_MS = 5*60_000;
let catalogCache: {at:number;assets:TimeMachineAsset[]} | null = null;
let catalogPending: Promise<TimeMachineAsset[]> | null = null;
const HISTORY_CACHE_MS = 3*60_000;
const historyCache = new Map<string,{at:number;result:{candles:HistoricalCandle[];sourceCoin:string}}>();
// Known display names only. Unknown listed markets display their verified
// exchange ticker rather than a guessed full asset/project name.
const KNOWN_NAMES:Readonly<Record<string,string>>=Object.freeze({
 BTC:"Bitcoin",ETH:"Ethereum",SOL:"Solana",HYPE:"Hyperliquid",XRP:"XRP",BNB:"BNB",
 DOGE:"Dogecoin",ADA:"Cardano",AVAX:"Avalanche",LINK:"Chainlink",SUI:"Sui",
 LTC:"Litecoin",BCH:"Bitcoin Cash",ARB:"Arbitrum",OP:"Optimism",TRX:"TRON",
 AAVE:"Aave",UNI:"Uniswap",NEAR:"NEAR Protocol",DOT:"Polkadot",ATOM:"Cosmos",
 TON:"Toncoin",PEPE:"Pepe",WIF:"dogwifhat",BONK:"Bonk",PENGU:"Pudgy Penguins",
 FARTCOIN:"Fartcoin",ENA:"Ethena",WLD:"Worldcoin",XLM:"Stellar",XMR:"Monero",
 ZEC:"Zcash",APT:"Aptos",SEI:"Sei",TAO:"Bittensor",JUP:"Jupiter",
 PYTH:"Pyth Network",ONDO:"Ondo",PUMP:"Pump.fun",VIRTUAL:"Virtuals Protocol",
 JTO:"Jito",HBAR:"Hedera",USDC:"USD Coin",USDT:"Tether",
});
const SPOT_ALIASES:Readonly<Record<string,string>>=Object.freeze({
 UBTC:"BTC",UETH:"ETH",USOL:"SOL",UAVAX:"AVAX",UZEC:"ZEC",UENA:"ENA",
 UMON:"MON",UXPL:"XPL",UVIRT:"VIRTUAL",UPUMP:"PUMP",UBONK:"BONK",
 UFART:"FARTCOIN",ONEAR:"NEAR",
});
const normalizeSymbol=(v:string)=>v.toUpperCase().trim();
const displaySymbol=(s:string)=>SPOT_ALIASES[normalizeSymbol(s)]||s.toUpperCase();
export async function loadTimeMachineAssets(signal?:AbortSignal):Promise<TimeMachineAsset[]>{
  if(catalogCache&&Date.now()-catalogCache.at<ASSET_CACHE_MS)return catalogCache.assets;
  if(catalogPending)return catalogPending;
  const load=async()=>{
    const calls=[{type:"meta"},{type:"spotMeta"},{type:"meta",dex:"xyz"},{type:"meta",dex:"io"}];
    // Shared metadata fetch must not inherit a single component mount's abort signal.
    const resolved=await Promise.allSettled(calls.map(q=>info(q)));
    const assets:TimeMachineAsset[]=[];
    const add=(a:TimeMachineAsset)=>{if(!assets.some(x=>x.id===a.id))assets.push(a);};
    for(const k of [0,2,3]){
      const response=resolved[k];
      if(response.status!=="fulfilled")continue;
      const data=response.value as {universe?:Array<{name?:string;isDelisted?:boolean;maxLeverage?:number}>};
      const dex=k===0?"":k===2?"xyz":"io";
      for(const coin of data?.universe||[]){
        if(coin.isDelisted||!coin.name)continue;
        const raw=String(coin.name);
        const sourceCoin=dex?(raw.startsWith(dex+":")?raw:dex+":"+raw):raw;
        const simple=raw.split(":").pop()||raw;
        const symbol=simple.toUpperCase();
        add({id:"perp:"+sourceCoin,sourceCoin,symbol,name:KNOWN_NAMES[symbol]||symbol,
          logoSymbol:symbol,venue:dex.toUpperCase()||"Hyperliquid",market:"perp",quote:"USDC",
          maxLeverage:Number.isFinite(coin.maxLeverage)&&Number(coin.maxLeverage)>=1?Math.floor(Number(coin.maxLeverage)):undefined});
      }
    }
    // Never cache a deceptively "complete" catalog missing the essential
    // native-perp or spot listing. The next attempt can then retry immediately.
    if (resolved[0].status !== "fulfilled" || resolved[1].status !== "fulfilled")
      throw Error("Hyperliquid core or Spot listings are temporarily unavailable. Retry loading the market list.");
    const spot=resolved[1];
    if(spot.status==="fulfilled"){
      const m=spot.value as {universe?:Array<{name?:string;tokens?:number[];isDelisted?:boolean}>;
        tokens?:Array<{name?:string;index?:number}>};
      const tokenMap=new Map<number,string>();
      for(const t of m.tokens||[])if(typeof t.index==="number"&&typeof t.name==="string")tokenMap.set(t.index,t.name);
      for(const row of m.universe||[]){
        if(row.isDelisted||!row.name||!row.tokens||row.tokens.length!==2)continue;
        const raw=tokenMap.get(row.tokens[0]),quote=tokenMap.get(row.tokens[1]);
        if(!raw||quote!=="USDC")continue; // USD-defined PnL, only actual USDC quote pairs
        const symbol=displaySymbol(raw);
        add({id:"spot:"+row.name,sourceCoin:row.name,symbol,
          name:KNOWN_NAMES[symbol]||symbol,logoSymbol:symbol,venue:"Hyperliquid Spot",market:"spot",quote:"USDC"});
      }
    }
    if(assets.length===0)throw Error("Live Hyperliquid asset list could not be loaded. Retry when the public API is available.");
    assets.sort((a,b)=>(a.symbol==="BTC"?-1:a.symbol==="ETH"?-0.5:0)-
      (b.symbol==="BTC"?-1:b.symbol==="ETH"?-0.5:0)||a.symbol.localeCompare(b.symbol)||a.venue.localeCompare(b.venue));
    catalogCache={at:Date.now(),assets};
    return assets;
  };
  catalogPending=load();
  try{return await catalogPending;}finally{catalogPending=null;}
}

const API = "https://api.hyperliquid.xyz/info";

async function info(body: unknown, signal?: AbortSignal): Promise<unknown> {
  // A stalled public API request must never leave the Time Machine spinner running forever.
  // Use an internal timeout while preserving the caller's cancellation signal.
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", onAbort, { once: true });
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(API, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: controller.signal,
    });
    if (response.status === 429) throw new Error("Hyperliquid public API rate limit reached. Try again later.");
    if (!response.ok) throw new Error("Hyperliquid request failed (HTTP " + response.status + ").");
    return await response.json();
  } catch (error) {
    if (controller.signal.aborted && !signal?.aborted)
      throw new Error("Hyperliquid API request timed out after 15 seconds. Check your network and retry.");
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onAbort);
  }
}

/** Accept only current catalog identities; do not silently resolve to a different venue. */
export async function resolveTimeMachineCoin(ticker:string,market:TimeMachineMarket,signal?:AbortSignal):Promise<string>{
  const assets=(await loadTimeMachineAssets(signal)).filter(a=>a.market===market);
  const raw=ticker.trim();
  const selected=assets.find(a=>a.sourceCoin===raw)||assets.find(a=>a.symbol===raw.toUpperCase());
  if(!selected)throw Error("This "+market+" market is not listed by Hyperliquid. Select an asset from the live coin list.");
  return selected.sourceCoin;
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
    // Hyperliquid completed candles close at t + interval - 1 ms. Reject
    // partial, off-grid and inconsistent bars before computing TP/SL outcomes.
    if (!Number.isInteger(t) || !Number.isInteger(T) || t < 0 || t >= now ||
      t % size !== 0 || T !== t + size - 1 || T > now || seen.has(t) ||
      ![o,h,l,c].every(n => Number.isFinite(n) && n > 0) ||
      h < Math.max(o,c) || l > Math.min(o,c) || h < l) continue;
    seen.add(t);
    candles.push({ t, T, o, h, l, c });
  }
  candles.sort((a,b) => a.t - b.t);
  return candles;
}

export async function loadHistoricalCandles(
  ticker:string,market:TimeMachineMarket,interval:TimeMachineInterval,lookbackDays:number,
  signal?:AbortSignal,
):Promise<{candles:HistoricalCandle[];sourceCoin:string}>{
  if(!Object.hasOwn(TIME_MACHINE_INTERVAL_MS,interval))throw Error("Unsupported candle interval.");
  if(!Number.isInteger(lookbackDays)||lookbackDays<1||lookbackDays>maxTimeMachineHistoryDays(interval))
    throw Error("Selected history exceeds the latest-candle limit for "+interval+". Choose a larger timeframe.");
  const sourceCoin=await resolveTimeMachineCoin(ticker,market,signal);
  const key=market+":"+sourceCoin+":"+interval+":"+lookbackDays;
  const cached=historyCache.get(key);
  if(cached&&Date.now()-cached.at<HISTORY_CACHE_MS)return cached.result;
  const until=Date.now(),from=until-lookbackDays*86_400_000;
  const raw=await info({type:"candleSnapshot",req:{coin:sourceCoin,interval,startTime:from,endTime:until}},signal);
  const candles=validateHistoricalCandles(raw,interval,until);
  if(candles.length<100)throw Error("Not enough completed historical candles for this asset/timeframe. No result was estimated.");
  const result={candles,sourceCoin};
  if(!signal?.aborted){historyCache.set(key,{at:Date.now(),result});if(historyCache.size>15)historyCache.delete(historyCache.keys().next().value!);}
  return result;
}
export function validateTimeMachineInputs(input: TimeMachineInputs): void {
  const {entry, stop, target, market, side, notionalUsd, feeBpsPerSide, slippageBpsPerSide, fundingPctPer8h}=input;
  if (![entry,target].every(x=>Number.isFinite(x)&&x>0))
    throw new Error("Entry and take-profit must both be positive prices.");
  if (input.stopEnabled!==false&&(!Number.isFinite(stop)||stop<=0))
    throw new Error("Stop-loss must be a positive price when enabled.");
  if (side !== "long" && side !== "short") throw new Error("Unsupported direction.");
  if (market === "spot" && side !== "long") throw new Error("Spot Time Machine supports long only.");
  if (side==="long" ? target<=entry : target>=entry)
    throw new Error("Take-profit must be above entry for Long or below entry for Short.");
  if(input.stopEnabled!==false && (side==="long"?stop>=entry:stop<=entry))
    throw new Error("Stop-loss must be below entry for Long or above entry for Short.");
  if (!Number.isFinite(notionalUsd) || notionalUsd <= 0 || notionalUsd > 1e9)
    throw new Error("Enter valid USD trade notional (max $1B).");
  if (![feeBpsPerSide, slippageBpsPerSide].every(x=>Number.isFinite(x)&&x>=0&&x<=100))
    throw new Error("Fees and slippage must be between 0 and 100 basis points per side.");
  if (!Number.isFinite(fundingPctPer8h) || Math.abs(fundingPctPer8h) > 10)
    throw new Error("Funding assumption must be within ±10% per 8 hours.");
  if (!TIME_MACHINE_HORIZONS.includes(input.horizonHours) || !Object.hasOwn(TIME_MACHINE_INTERVAL_MS,input.interval))
    throw new Error("Unsupported horizon or candle interval.");
}

export function scoreHistoricalPath(
  data: HistoricalCandle[], start: number, count: number, input: TimeMachineInputs,
): HistoricalPath {
  const first = data[start];
  if (!first || start+count >= data.length) throw new Error("Incomplete historical path.");
  const fixed = input.priceMode === "fixed";
  if(fixed && !(first.l<=input.entry && first.h>=input.entry))
    throw new Error("Fixed-price entry was not touched by the candidate candle.");
  // In fixed mode, count only historical candles that cover the exact entry.
  // Start evaluating from the NEXT candle: intrabar sequencing is unknowable.
  const historicalEntry = fixed ? input.entry : first.c;
  const direction = input.side === "long" ? 1 : -1;
  const stopRatio = input.stop / input.entry;
  const targetRatio = input.target / input.entry;
  const stopLevel = fixed ? input.stop : historicalEntry * stopRatio;
  const targetLevel = fixed ? input.target : historicalEntry * targetRatio;
  let result: TimeMachineOutcome = "neither", exit = data[start+count].c, bars = count;
  for (let j=1;j<=count;j++) {
    const candle=data[start+j];
    const tp = input.side === "long" ? candle.h >= targetLevel : candle.l <= targetLevel;
    const sl = input.stopEnabled===false ? false :
      input.side === "long" ? candle.l <= stopLevel : candle.h >= stopLevel;
    if (tp && sl) { result="ambiguous"; bars=j; break; }
    if (tp) { result="target"; exit=targetLevel; bars=j; break; }
    if (sl) { result="stop"; exit=stopLevel; bars=j; break; }
  }
  const elapsedHours=bars*TIME_MACHINE_INTERVAL_MS[input.interval]/3_600_000;
  const eventBase={enteredAt:first.T,resolvedAt:data[start+bars].T,entryPrice:historicalEntry};
  if (result==="ambiguous") return {...eventBase,outcome:result,pnlUsd:null,elapsedHours,exitPrice:null};
  const gross=((exit-historicalEntry)/historicalEntry)*direction*input.notionalUsd;
  const tradingCosts=2*(input.feeBpsPerSide+input.slippageBpsPerSide)/10_000*input.notionalUsd;
  const fundingCost=input.market==="perp" ? (input.fundingPctPer8h/100)*(elapsedHours/8)*direction*input.notionalUsd : 0;
  return {...eventBase,outcome:result,pnlUsd:gross-tradingCosts-fundingCost,elapsedHours,exitPrice:exit};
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
  const fixedMode=input.priceMode==="fixed";
  const periodHigh=Math.max(...candles.map(c=>c.h));
  const periodLow=Math.min(...candles.map(c=>c.l));
  const entryTouchedCandles=candles.filter(c=>c.l<=input.entry&&c.h>=input.entry).length;
  const targetTouchedCandles=candles.filter(c=>c.l<=input.target&&c.h>=input.target).length;
  // Exclude gaps and overlapping/current unfinished candles; historical windows may overlap.
  let lastGap=-1;
  for (let i=0;i+horizonBars<candles.length;i++) {
    const last=i+horizonBars;
    for (let k=Math.max(i+1,lastGap+1);k<=last;k++) {
      if (candles[k].t-candles[k-1].t!==intervalMs) lastGap=k;
    }
    if (lastGap>i) continue;
    if (fixedMode && !(candles[i].l<=input.entry && candles[i].h>=input.entry)) continue;
    scored.push(scoreHistoricalPath(candles,i,horizonBars,input));
    startTimes.push(candles[i].T);
  }
  if(scored.length<(fixedMode?1:100)){
    if(fixedMode){
      const fmt=(v:number)=>v.toLocaleString("en-US",{maximumFractionDigits:8});
      throw new Error("No completed entry-to-target setup found: entry $"+fmt(input.entry)+
        " was "+(entryTouchedCandles?"touched, but no full continuous hold window followed":"not touched")+
        " in the selected data (low $"+fmt(periodLow)+", high $"+fmt(periodHigh)+
        "). Target $"+fmt(input.target)+" was touched in "+targetTouchedCandles+
        " candles. A target touch alone is not a completed entry-to-target trade.");
    }
    throw new Error("Not enough continuous, completed historical paths. Refusing to show probabilities.");
  }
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
    riskReward:input.stopEnabled===false?null:Math.abs((input.target-input.entry)/(input.entry-input.stop)),
    sampledStart:Math.min(...startTimes),sampledEnd:Math.max(...startTimes),
    candlesCount:candles.length,history:scored,
    priceMode:fixedMode?"fixed":"relative",periodHigh,periodLow,
    entryTouchedCandles,targetTouchedCandles,
  };
}
