/**
 * Public, read-only Hyperliquid candle function for Vercel.
 * Vite's server.ts is a development server; Vercel needs an /api function.
 * No wallet, signer or trading credential is accepted here.
 */
const SOURCE="https://api.hyperliquid.xyz/info";
const VALID_INTERVALS=new Set(["1m","3m","5m","15m","30m","1h","2h","4h","8h","12h","1d","3d","1w","1M"]);
const INTERVAL_MS:Record<string,number>={
 "1m":60_000,"3m":180_000,"5m":300_000,"15m":900_000,"30m":1_800_000,
 "1h":3_600_000,"2h":7_200_000,"4h":14_400_000,"8h":28_800_000,
 "12h":43_200_000,"1d":86_400_000,"3d":259_200_000,"1w":604_800_000,
 "1M":2_592_000_000,
};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{
 status,headers:{"Content-Type":"application/json; charset=utf-8",
 "Cache-Control":status===200?"public,max-age=10,s-maxage=20":"no-store",
 "X-Content-Type-Options":"nosniff"}
});
async function info(payload:unknown):Promise<unknown>{
 const response=await fetch(SOURCE,{method:"POST",
  headers:{"Content-Type":"application/json","Accept":"application/json"},
  body:JSON.stringify(payload),signal:AbortSignal.timeout(12_000)});
 if(!response.ok)throw Error("External price feed unavailable");
 return response.json();
}
let inFlight=0;
const MAX_IN_FLIGHT=24;
const numeric=(v:string|null)=>v!==null&&/^[0-9]{1,16}$/.test(v)?Number(v):null;
export async function GET(req:Request):Promise<Response>{
 if(inFlight>=MAX_IN_FLIGHT)return json({detail:"Candle service temporarily busy"},503);
 inFlight++;
 try{
  const url=new URL(req.url);
  const raw=url.pathname.match(/^\/api\/candles\/([^/]+)\/?$/)?.[1];
  if(!raw)return json({detail:"Invalid candle asset path"},400);
  let coin:string;
  try{coin=decodeURIComponent(raw);}catch{return json({detail:"Invalid coin encoding"},400);}
  if(!/^[A-Za-z0-9@:_./-]{1,80}$/.test(coin))return json({detail:"Invalid coin"},400);
  const interval=url.searchParams.get("interval")??"1h";
  if(!VALID_INTERVALS.has(interval))return json({detail:"Invalid candle interval"},400);
  const limit=numeric(url.searchParams.get("limit")??"100");
  if(limit===null||!Number.isSafeInteger(limit)||limit<1||limit>5000)
   return json({detail:"Invalid candle count (1-5000)"},422);
  const now=Date.now();
  const startRaw=numeric(url.searchParams.get("startTime"));
  const endRaw=numeric(url.searchParams.get("endTime"));
  if(url.searchParams.has("startTime")&&startRaw===null||
     url.searchParams.has("endTime")&&endRaw===null)
   return json({detail:"Invalid candle timestamp"},422);
  const end=Math.min(endRaw??now,now);
  // Bound the UPSTREAM request window too, not just the returned array.
  // A "limit=1" request with a 1-year timestamp range must not fetch
  // a year of raw candles merely to discard them after parsing.
  const start=Math.max(
    startRaw??end-limit*INTERVAL_MS[interval],
    end-limit*INTERVAL_MS[interval],
    now-365*86_400_000,
  );
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)
   return json({detail:"Invalid historical range"},400);
  const isSpot=coin.startsWith("@")||coin.includes("/USDC");
  const dex=coin.includes(":")?coin.split(":")[0]:null;
  const marketPayload:Record<string,string>={type:isSpot?"spotMeta":"meta"};
  if(dex)marketPayload.dex=dex;
  const data=await info(marketPayload);
  const universe=(data&&typeof data==="object"&&!Array.isArray(data) &&
    Array.isArray((data as {universe?:unknown[]}).universe))
    ?(data as {universe:Array<{name?:string;index?:number}>}).universe:[];
  const localCoin=dex?coin.slice(dex.length+1):coin;
  const valid=universe.some(m=>isSpot
    ?m?.name===coin || (coin.startsWith("@")&&m?.index===Number(coin.slice(1)))
    :m?.name===coin || (dex&&m?.name===localCoin));
  if(!valid)return json({detail:"Asset not listed in selected Hyperliquid market"},404);
  const rawCandles=await info({type:"candleSnapshot",req:{coin,interval,
    startTime:Math.floor(start),endTime:Math.floor(end)}});
  if(!Array.isArray(rawCandles))throw Error("Invalid external candle result");
  const candles=rawCandles.flatMap((item:unknown)=>{
   const v=item&&typeof item==="object"?item as Record<string,unknown>:null;
   if(!v)return [];
   const t=Number(v.t),o=Number(v.o),h=Number(v.h),l=Number(v.l),c=Number(v.c),volume=Number(v.v??0);
   if(![t,o,h,l,c,volume].every(Number.isFinite)||
     t<=0||o<=0||h<=0||l<=0||c<=0||volume<0||h<Math.max(o,c,l)||l>Math.min(o,c,h))
    return [];
   return [{t,o,h,l,c,v:volume,n:Number.isFinite(Number(v.n))?Number(v.n):0}];
  }).sort((a,b)=>a.t-b.t).slice(-limit);
  return json({coin,interval,candles});
 }catch{
  return json({detail:"Candle source temporarily unavailable; no prices were fabricated."},503);
 }finally{inFlight--;}
}
