import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {requireFreshMarketReference} from "../src/lib/priceIntegrity";

const read=(p:string)=>readFileSync(p,"utf8");
const check=(shown:number,official:number,bps:number)=>requireFreshMarketReference(shown,official,bps);
assert.equal(check(100,100,300),100,"Market quotes that agree must pass.");
assert.equal(check(102.9,100,300),100,"Use the exchange price, not displayed price.");
assert.equal(check(98,100,300),100,"Within-bound market drift is allowed.");
for(const price of [90,110,-10,0,NaN,Infinity]){
 assert.throws(()=>check(price,100,300),/price|display|exchange|refresh|invalid/i,
  "A corrupt/forged client price must fail before signed execution.");
}
for(const quote of [0,-1,NaN,Infinity]){
 assert.throws(()=>check(100,quote,300),/price|exchange/i,
  "A missing or invalid exchange price must fail closed.");
}
assert.throws(()=>check(104,100,300),/Refresh the market/);
assert.throws(()=>check(106,100,500),/Refresh the market/);
assert.throws(()=>check(100,100,0),/deviation/i);
assert.throws(()=>check(100,100,999999),/deviation/i);
const hyper=read("src/lib/hyperliquid.ts");
const ws=read("src/providers/WebSocketProvider.tsx");
const lighter=read("src/lib/lighterTrading.ts");
const aster=read("src/lib/asterMarketData.ts");
const server=read("server.ts");
const vercel=JSON.parse(read("vercel.json"));
const tm=read("src/lib/timeMachineCoinbase.ts");
assert.ok(ws.includes('wss://api.hyperliquid.xyz/ws'),"Main exchange WebSocket must use real mainnet endpoint.");
assert.ok(hyper.includes('https://api.hyperliquid.xyz/info')&&
 hyper.includes('https://api.hyperliquid.xyz/exchange'),"Hyperliquid must use the official live endpoints.");
assert.ok(hyper.includes('isTestnet: false'),"No trading testnet mainnet substitution.");
assert.ok(hyper.includes('exchange.order({'),"Real venue orders must be signed and submitted.");
assert.ok(hyper.includes('r: true, // reduce-only'),"Perpetual position close must remain reduce-only.");
assert.ok(hyper.includes('const getReferencePx = async')&&
 hyper.includes('return requireFreshMarketReference(display,officialReferencePx,'),
 "Perpetual market orders must compare a fresh exchange quote with the UI.");
assert.ok(!hyper.includes("if (Number.isFinite(input.referencePx) && (input.referencePx as number) > 0) {\n      return input.referencePx as number;"),
 "Do not blindly trust UI market price for execution.");
assert.ok(hyper.includes('const ctx=getSpotContextForMarket(universe[i],i,contexts);') &&
 hyper.includes('refPxRaw=requireFreshMarketReference(Number(input.referencePx),officialPrice,300);'),
 "Spot market price must match the correct exchange spot context.");
assert.ok(lighter.includes('requireFreshMarketReference(args.referencePrice,Number(official),500);'),
 "Lighter market order reference must match the official market catalog.");
assert.ok(lighter.includes('getLighterMarkets()')&&lighter.includes('s.client.rest.createMarketOrder'),
 "Lighter orders must still use verified mainnet market data and signed execution.");
assert.ok(aster.includes('https://fapi.asterdex.com'),
 "Aster market data must not be mislabeled as Hyperliquid.");
assert.ok(tm.includes('https://api.exchange.coinbase.com')&&
 tm.includes('Hypothetical perpetual leverage'),
 "Coinbase spot candles must remain a research source, not executable Perp fills.");
assert.ok(server.includes('limitValue > 5000'),"Candle query resource limit is required.");
const csp=vercel.headers.flatMap((h:any)=>h.headers).find((h:any)=>h.key==="Content-Security-Policy")?.value??"";
assert.ok(csp.includes("script-src-attr 'none'"),"HTML inline event attributes must be blocked.");
console.log("Passed market price-integrity inputs, exchange-source provenance, live order signing, spot matching, query bounds and CSP attribute checks.");
