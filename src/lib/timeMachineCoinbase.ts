/**
 * Read-only Coinbase Exchange USD SPOT OHLC history used only in HideDex Time Machine.
 * Hypothetical perpetual leverage is a research assumption, not Coinbase perpetual fills.
 * The Coinbase REST API serves at most 300 candles per request. Page with 295
 * buckets and keep the per-user load under 34 requests (~9000 raw candles).
 */
import {
  TIME_MACHINE_INTERVAL_MS, validateHistoricalCandles,
  type HistoricalCandle, type TimeMachineInterval, type TimeMachineAsset,
} from "./timeMachine";

const BASE = "https://api.exchange.coinbase.com";
const DAY = 86_400_000;
const PAGE_BARS = 295;
const MAX_PAGES = 34;
export const COINBASE_MAX_HISTORY_DAYS: Record<TimeMachineInterval,number> = {
  "5m":30, "15m":90, "30m":90, "1h":365, "2h":365, "4h":365, "1d":365,
};
const CACHE_TTL = 5*60_000;
const cache = new Map<string,{at:number;result:{candles:HistoricalCandle[];sourceCoin:string}}>();
type CoinbaseProduct={id?:string;base_currency?:string;quote_currency?:string;status?:string;trading_disabled?:boolean};
const DISPLAY_NAMES:Record<string,string> = {
  BTC:"Bitcoin",ETH:"Ethereum",SOL:"Solana",XRP:"XRP",BNB:"BNB",ADA:"Cardano",
  DOGE:"Dogecoin",HYPE:"Hyperliquid",AVAX:"Avalanche",LINK:"Chainlink",
  LTC:"Litecoin",TRX:"TRON",BCH:"Bitcoin Cash",SUI:"Sui",DOT:"Polkadot",
  NEAR:"NEAR",UNI:"Uniswap",AAVE:"Aave",XLM:"Stellar",PEPE:"Pepe",
};
let productCache:{at:number;assets:TimeMachineAsset[]}|null=null;
let productPending:Promise<TimeMachineAsset[]>|null=null;
/** Coinbase's currently online USD catalog, never guessed from another exchange. */
export function parseCoinbaseUsdProducts(raw:unknown):TimeMachineAsset[]{
  if(!Array.isArray(raw))throw Error("Coinbase products API returned an invalid catalog.");
  const unique=new Set<string>();
  const pairs:Omit<TimeMachineAsset,"id"|"market">[]=[];
  for(const item of raw as CoinbaseProduct[]){
    if(!item||typeof item!=="object")continue;
    const symbol=item.base_currency;
    if(typeof symbol!=="string" || !/^[A-Z0-9]{2,15}$/.test(symbol))continue;
    if(item.quote_currency!=="USD" || item.id!==symbol+"-USD" ||
       item.status!=="online" || item.trading_disabled===true || unique.has(item.id))continue;
    unique.add(item.id);
    pairs.push({sourceCoin:item.id,symbol,name:DISPLAY_NAMES[symbol]||symbol,
      logoSymbol:symbol,venue:"Coinbase USD spot",quote:"USD"});
  }
  const priority=(v:string)=>v==="BTC"?0:v==="ETH"?1:v==="SOL"?2:3;
  pairs.sort((a,b)=>priority(a.symbol)-priority(b.symbol||"")||a.symbol.localeCompare(b.symbol));
  return (["perp","spot"] as const).flatMap(market=>
    pairs.map(p=>({...p,id:market+":"+p.sourceCoin,market})));
}
export async function loadCoinbaseTimeMachineAssets(signal?:AbortSignal):Promise<TimeMachineAsset[]>{
  if(productCache&&Date.now()-productCache.at<5*60_000)return productCache.assets;
  if(productPending)return productPending;
  productPending=(async()=>{
    const response=await fetchPage(BASE+"/products",signal);
    const assets=parseCoinbaseUsdProducts(response);
    if(!assets.some(a=>a.id==="perp:BTC-USD"))
      throw Error("Coinbase USD product list is currently unavailable. Retry loading coins.");
    productCache={at:Date.now(),assets};
    return assets;
  })();
  try{return await productPending;}finally{productPending=null;}
}

function baseInterval(interval:TimeMachineInterval):TimeMachineInterval{
  return interval==="30m"?"15m":interval==="2h"||interval==="4h"?"1h":interval;
}
export function aggregateCoinbaseCandles(
  candles:HistoricalCandle[], destination:TimeMachineInterval,
):HistoricalCandle[]{
  const size=TIME_MACHINE_INTERVAL_MS[destination];
  if(!candles.length)return [];
  const baseSize=candles[0].T-candles[0].t+1;
  if(size===baseSize)return candles;
  if(size<baseSize||size%baseSize!==0)throw Error("Unsupported historical aggregation.");
  const ratio=size/baseSize;
  const output:HistoricalCandle[]=[];
  let i=0;
  while(i<candles.length){
    const first=candles[i],start=Math.floor(first.t/size)*size;
    const group:HistoricalCandle[]=[];
    while(i<candles.length&&candles[i].t<start+size)group.push(candles[i++]);
    if(group.length!==ratio || first.t!==start)continue;
    if(group.some((row,j)=>row.t!==start+j*baseSize))continue;
    output.push({t:start,T:start+size-1,o:first.o,
      h:Math.max(...group.map(x=>x.h)),l:Math.min(...group.map(x=>x.l)),
      c:group[group.length-1].c});
  }
  return output;
}
async function fetchPage(
  url:string, signal?:AbortSignal,
):Promise<unknown>{
  const ctrl=new AbortController();
  const onAbort=()=>ctrl.abort();
  if(signal?.aborted)ctrl.abort();
  else signal?.addEventListener("abort",onAbort,{once:true});
  const timer=setTimeout(()=>ctrl.abort(),16_000);
  try{
    const r=await fetch(url,{signal:ctrl.signal,headers:{"Accept":"application/json"}});
    if(r.status===404)throw Error("Coinbase does not list this USD spot pair. Select another Coinbase USD pair.");
    if(r.status===429)throw Error("Coinbase public candle API is rate-limiting requests. Retry later or use a larger timeframe.");
    if(!r.ok)throw Error("Coinbase historical data unavailable (HTTP "+r.status+").");
    return await r.json();
  }catch(e){
    if(ctrl.signal.aborted&&!signal?.aborted)throw Error("Coinbase historical data request timed out. Retry later.");
    throw e;
  }finally{clearTimeout(timer);signal?.removeEventListener("abort",onAbort);}
}
export async function loadCoinbaseHistoricalCandles(
  symbol:string, interval:TimeMachineInterval, lookbackDays:number, signal?:AbortSignal,
):Promise<{candles:HistoricalCandle[];sourceCoin:string}>{
  if(!/^[A-Z0-9]{2,15}$/.test(symbol))
    throw Error("Coinbase USD spot research supports plain crypto tickers only, not HIP-3 or synthetic market IDs.");
  if(!Number.isInteger(lookbackDays)||lookbackDays<1||lookbackDays>COINBASE_MAX_HISTORY_DAYS[interval])
    throw Error("That timeframe cannot cover the selected history within the public data budget. Choose a larger candle timeframe.");
  const sourceCoin=symbol+"-USD";
  const key=sourceCoin+":"+interval+":"+lookbackDays;
  const existing=cache.get(key);
  if(existing&&Date.now()-existing.at<CACHE_TTL)return existing.result;
  const native=baseInterval(interval),size=TIME_MACHINE_INTERVAL_MS[native];
  const now=Date.now(),end=Math.floor(now/size)*size;
  const start=Math.floor((end-lookbackDays*DAY)/size)*size;
  const pageCount=Math.ceil((end-start)/(PAGE_BARS*size));
  if(pageCount>MAX_PAGES)throw Error("History is too large for free public requests. Increase the timeframe.");
  const raw:Record<string,number>[]=[];
  for(let i=0;i<pageCount;i++){
    if(signal?.aborted)throw new DOMException("Analysis cancelled","AbortError");
    const from=start+i*PAGE_BARS*size,until=Math.min(end,from+PAGE_BARS*size);
    const query=new URLSearchParams({granularity:String(size/1000),
      start:new Date(from).toISOString(),end:new Date(until).toISOString()});
    const url=BASE+"/products/"+sourceCoin+"/candles?"+query.toString();
    const reply=await fetchPage(url,signal);
    if(!Array.isArray(reply))throw Error("Coinbase candle response was not a list.");
    for(const row of reply){
      if(!Array.isArray(row)||row.length<5)continue;
      const t=Number(row[0])*1000;
      raw.push({t,T:t+size-1,o:Number(row[3]),h:Number(row[2]),
        l:Number(row[1]),c:Number(row[4])});
    }
    // Public endpoint is shared by all users, so avoid rapid bursts.
    if(i+1<pageCount)await new Promise<void>(resolve=>setTimeout(resolve,135));
  }
  const complete=validateHistoricalCandles(raw,native,now);
  const candles=aggregateCoinbaseCandles(complete,interval);
  if(candles.length<100)throw Error("Coinbase has insufficient continuous USD spot candle history for this market. No results were invented.");
  const result={candles,sourceCoin};
  if(!signal?.aborted){
    cache.set(key,{at:Date.now(),result});
    if(cache.size>8)cache.delete(cache.keys().next().value!);
  }
  return result;
}
