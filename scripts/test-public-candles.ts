import assert from "node:assert/strict";
import {GET} from "../api/candles/[coin]";

const request=(path:string)=>new Request("https://www.hidedex.com"+path);
const original=globalThis.fetch;
let calls=0,candleCalls=0;
const now=Date.now();
const candle=(t:number)=>({t,o:"100",h:"102",l:"99",c:"101",v:"19",n:2});
globalThis.fetch=(async(url:RequestInfo|URL,options?:RequestInit)=>{
  calls++;
  assert.equal(String(url),"https://api.hyperliquid.xyz/info",
    "Serverless candle route must fetch only official Hyperliquid market information.");
  assert.equal(options?.method,"POST");
  const body=JSON.parse(String(options?.body));
  if(body.type==="meta"&&body.dex==="xyz")
    return Response.json({universe:[{name:"TEST",szDecimals:2}]});
  if(body.type==="meta")
    return Response.json({universe:[{name:"BTC",szDecimals:5}]});
  if(body.type==="spotMeta")
    return Response.json({universe:[{name:"PURR/USDC",index:0}]});
  if(body.type==="candleSnapshot"){
    candleCalls++;
    assert.ok(body.req.interval==="1h");
    return Response.json([candle(now-3600000),candle(now)]);
  }
  throw Error("Unexpected Hyperliquid API method");
}) as typeof globalThis.fetch;
try{
 const r=await GET(request("/api/candles/BTC?interval=1h&limit=2"));
 assert.equal(r.status,200);const data=await r.json();
 assert.equal(data.coin,"BTC");assert.equal(data.candles.length,2);
 assert.equal(data.candles[0].c,101);assert.equal(candleCalls,1);
 const spot=await GET(request("/api/candles/PURR%2FUSDC?interval=1h&limit=2"));
 assert.equal(spot.status,200);assert.equal((await spot.json()).coin,"PURR/USDC");
 const hip=await GET(request("/api/candles/xyz:TEST?interval=1h&limit=2"));
 assert.equal(hip.status,200);
 const before=calls;
 for(const path of [
  "/api/candles/BTC?limit=99999999",
  "/api/candles/BTC?interval=garbage",
  "/api/candles/BTC?limit=0",
  "/api/candles/BTC?startTime=banana",
  "/api/candles/%3Cscript%3E?interval=1h",
  "/api/candles/BTC?endTime=0"
 ]){
   const response=await GET(request(path));
   assert.ok([400,422].includes(response.status),path+" should fail validation");
 }
 assert.equal(calls,before,"Bad input must be rejected before requesting upstream exchange.");
 const notListed=await GET(request("/api/candles/NONEXISTENT?interval=1h&limit=2"));
 assert.equal(notListed.status,404);assert.equal(candleCalls,3,"Unlisted asset must never request candles.");
 console.log("Vercel candle function: verified public BTC, Spot and HIP-3 routing, real OHLC, no invented markets and input safety.");
} finally{
 globalThis.fetch=original;
}
