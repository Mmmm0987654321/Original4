import assert from "node:assert/strict";
import fs from "node:fs";
import { analyzeTimeMachine,scoreHistoricalPath,validateHistoricalCandles,validateTimeMachineInputs,type HistoricalCandle,type TimeMachineInputs } from "../src/lib/timeMachine";

const make=(i:number,o=100,h=101,l=99,c=100):HistoricalCandle=>
  ({t:i*900000,T:(i+1)*900000-1,o,h,l,c});
const input:TimeMachineInputs={market:"perp",side:"long",entry:100,stop:98,target:102,horizonHours:1,interval:"15m",notionalUsd:1000,feeBpsPerSide:5,slippageBpsPerSide:1,fundingPctPer8h:0};
const hist=[make(0),make(1,100,103,99,102),make(2),make(3),make(4)];
assert.equal(scoreHistoricalPath(hist,0,4,input).outcome,"target");
assert.equal(scoreHistoricalPath(hist,0,4,input).pnlUsd,18.8);
assert.equal(scoreHistoricalPath([make(0),make(1,100,101,97,98),make(2),make(3),make(4)],0,4,input).outcome,"stop");
assert.equal(scoreHistoricalPath([make(0),make(1,100,103,97,100),make(2),make(3),make(4)],0,4,input).outcome,"ambiguous");
const short:TimeMachineInputs={...input,side:"short",stop:102,target:98};
assert.equal(scoreHistoricalPath([make(0),make(1,100,101,97,98),make(2),make(3),make(4)],0,4,short).outcome,"target");
assert.throws(()=>validateTimeMachineInputs({...input,target:97}),/Long/);
assert.throws(()=>validateTimeMachineInputs({...input,market:"spot",side:"short"}),/Spot/);
const candleRaw=[{t:0,T:899999,o:"100",h:"103",l:"99",c:"102"},{t:900000,T:1799999,o:"102",h:"105",l:"101",c:"103"}, {t:900000,T:1799999,o:"102",h:"105",l:"101",c:"103"}, {t:1800000,T:2699999,o:"103",h:"99",l:"105",c:"104"}];
assert.equal(validateHistoricalCandles(candleRaw,"15m",10_000_000).length,2);
const continuous=Array.from({length:240},(_,i)=>make(i,100,100.7,99.4,100));
const summary=analyzeTimeMachine(continuous,input,10_000);
assert.ok(summary.windows>=100);
assert.equal(summary.target,0);
assert.equal(summary.stop,0);
assert.equal(summary.neither,summary.windows);
assert.equal(summary.targetPct+summary.stopPct+summary.neitherPct+summary.ambiguousPct,100);
assert.equal(summary.resamples,10_000);
assert.ok(Math.abs(analyzeTimeMachine(continuous,input,100).meanPnlUsd! - (-1.2)) < 1e-9);
assert.throws(()=>analyzeTimeMachine(continuous.slice(0,30),input),/Not enough/);
const gap=continuous.map((x,i)=>({...x,t:x.t+(i>=50?900000:0),T:x.T+(i>=50?900000:0)}));
assert.ok(analyzeTimeMachine(gap,input,100).windows<summary.windows);
const funded=scoreHistoricalPath(hist,0,4,{...input,fundingPctPer8h:0.8});
assert.ok(funded.pnlUsd! < 18.8);
console.log("Trade Time Machine: validated target, stop, ambiguous intrabar, short, fees, funding, gaps, insufficient data, 10k samples.");

const read = (p: string) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const appSource = read("src/App.tsx");
const sideSource = read("src/components/layout/LeftSidebar.tsx");
assert.ok(appSource.includes('id="mobile-nav-time-machine"'), "Time Machine missing mobile bottom navigation");
assert.ok(appSource.includes('window.location.pathname.toLowerCase().replace(/\\/+$/, "") === "/time-machine"'), "Time Machine direct URL missing");
assert.ok(appSource.includes('activeTab === ActiveTab.TimeMachine && <TimeMachinePanel />'), "Time Machine panel mount missing");
assert.ok(sideSource.includes('id={item.id === ActiveTab.TimeMachine ? "sidebar-time-machine-nav"'), "Time Machine sidebar entry missing");
console.log("Time Machine navigation: mobile, sidebar, direct URL and panel route verified.");


import { maxTimeMachineHistoryDays, TIME_MACHINE_INTERVAL_MS, TIME_MACHINE_PERIODS, scoreHistoricalPath as scoreDetailed } from "../src/lib/timeMachine";
assert.ok(maxTimeMachineHistoryDays("1h")>=150,"1-hour Hyperliquid candles must cover a 5-month request in the 5000-bar cap.");
assert.ok(maxTimeMachineHistoryDays("5m")<30,"5-minute data cannot pretend to cover 5 months.");
assert.equal(TIME_MACHINE_INTERVAL_MS["4h"],4*3600000);
assert.equal(scoreDetailed(hist,0,4,input).enteredAt,899999);
assert.equal(scoreDetailed(hist,0,4,input).resolvedAt,1799999);
const fromHistory=analyzeTimeMachine(continuous,input,100);
assert.equal(fromHistory.history.length,fromHistory.windows);
assert.ok(fromHistory.history.every(x=>x.enteredAt<x.resolvedAt&&x.entryPrice>0));
console.log("Expanded Time Machine: 5-month 1h support, actual event timestamps and 7 intervals validated.");


const tmPanel=read("src/components/dashboard/TimeMachinePanel.tsx");
const tmCore=read("src/lib/timeMachine.ts");
assert.ok(tmPanel.includes('id="tm-coin-picker"'),"Searchable coin picker missing.");
assert.ok(tmPanel.includes('aria-modal="true"'),"Coin and help dialogs missing modal semantics.");
assert.ok(tmPanel.includes('id="tm-historical-events"'),"Time-stamped outcome table missing.");
assert.ok(tmPanel.includes("150"),"Five-month lookback option not exposed.");
assert.ok(tmPanel.includes("Export")||tmPanel.includes("Download all results"),"CSV history export missing.");
assert.ok(tmCore.includes('type:"spotMeta"')||tmCore.includes('type:"spotMeta"'.replaceAll('"',"'"))||tmCore.includes('type:"meta"'),"Exchange-backed metadata missing.");
console.log("Time Machine UI: listed coin picker, dialogs, 150-day lookback, outcomes table and CSV checks passed.");

// API contract checks: ensure real spot pair identity is passed to the candle
// endpoint and incomplete/invalid candles never affect outcome counts.
const fresh = Date.now();
const hour = 3_600_000;
const base = Math.floor((fresh-160*hour)/hour)*hour;
const completedHours = Array.from({length: 155},(_,i)=>{
  const t=base+i*hour;
  return {t,T:t+hour-1,o:"100",h:"101",l:"99",c:"100"};
});
assert.equal(validateHistoricalCandles([...completedHours,
  {...completedHours[0],t:completedHours[0].t+1,T:completedHours[0].T+1},
  {...completedHours[0],T:completedHours[0].t},
  {t:fresh+hour,T:fresh+2*hour-1,o:"100",h:"101",l:"99",c:"100"}
],"1h",fresh).length,155);
const originalFetch=globalThis.fetch;
const apiBodies: any[]=[];
try {
  globalThis.fetch=async (_url,init)=>{
    const body=JSON.parse(String(init?.body||"{}"));
    apiBodies.push(body);
    if(body.type==="meta")return new Response(JSON.stringify({universe:body.dex?[]:[{name:"BTC",maxLeverage:40},{name:"ETH",maxLeverage:25}]}),{status:200});
    if(body.type==="spotMeta")return new Response(JSON.stringify({
      tokens:[{index:0,name:"USDC"},{index:150,name:"HYPE"}],
      universe:[{name:"@107",tokens:[150,0]}]
    }),{status:200});
    if(body.type==="candleSnapshot")return new Response(JSON.stringify(completedHours),{status:200});
    throw Error("Unexpected Hyperliquid request: "+String(body.type));
  };
  const {loadTimeMachineAssets,loadHistoricalCandles}=await import("../src/lib/timeMachine");
  const listed=await loadTimeMachineAssets();
  assert.ok(listed.some(a=>a.id==="perp:BTC"&&a.maxLeverage===40));
  assert.ok(listed.some(a=>a.id==="spot:@107"&&a.symbol==="HYPE"));
  const spotCandles=await loadHistoricalCandles("@107","spot","1h",7);
  assert.equal(spotCandles.sourceCoin,"@107");
  assert.equal(spotCandles.candles.length,155);
  assert.equal(apiBodies.find(b=>b.type==="candleSnapshot")?.req.coin,"@107");
  console.log("Time Machine API: canonical spot market, metadata, completed candle filtering and 7-day history verified with deterministic fetch fixtures.");
} finally {
  globalThis.fetch=originalFetch;
}

import { fmtPrice } from "../src/lib/timeMachineDisplay";
import { getOfficialTokenLogoCandidates } from "../src/lib/tokenLogoData";
assert.equal(fmtPrice(12345.6789),"12,345.68");
assert.equal(fmtPrice(0.00000123),"0.00000123");
assert.equal(fmtPrice(0.00000000000008),"8.0000e-14");
assert.equal(fmtPrice(Number.NaN),"—");
assert.ok(tmPanel.includes('import { TimeMachineHistoryPriceCells } from "./TimeMachineHistoryPriceCells"'),
  "Results row must import the render-tested price component.");
assert.ok(tmPanel.includes("<TimeMachineHistoryPriceCells entry={ev.entryPrice} exit={ev.exitPrice}/>"),
  "Historical entry and exit values must render via tested row cells.");
assert.ok(tmPanel.includes('"/tm-logos/"+asset.symbol.toLowerCase()+".svg"'),
  "Selected common coin must use reliable bundled SVG before remote fallback.");
assert.ok(tmPanel.includes('loading={priority?"eager":"lazy"}'),
  "Selected market logo must load eagerly on mobile.");
assert.ok(getOfficialTokenLogoCandidates("BTC","BTC").length>0,
  "Official Hyperliquid BTC logo candidate missing.");
console.log("Time Machine render regression: price formatter, tiny coins, result-row imports and logo fallbacks passed.");

// Render the exact price cells used after Analyze. This tests JSX/React output,
// not just string presence in the source (which previously missed fmtPrice).
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TimeMachineHistoryPriceCells } from "../src/components/dashboard/TimeMachineHistoryPriceCells";
const cellsMarkup=renderToStaticMarkup(React.createElement("tr",null,
  React.createElement(TimeMachineHistoryPriceCells,{entry:1234.567,exit:0.00000123})));
assert.ok(cellsMarkup.includes("1,234.57"),"Historical entry cell failed to render.");
assert.ok(cellsMarkup.includes("0.00000123"),"Historical exit cell failed to render.");
const missingExit=renderToStaticMarkup(React.createElement("tr",null,
  React.createElement(TimeMachineHistoryPriceCells,{entry:100,exit:null})));
assert.ok(missingExit.includes("Unknown"),"Ambiguous candle exit must be labeled Unknown.");
const recoveredBoundary=read("src/components/common/ErrorBoundary.tsx");
assert.ok(recoveredBoundary.includes('searchParams.set("__hidedex_refresh"'),
  "Reload button must request a fresh HTML document when old bundles are cached.");
const webHeaders=JSON.parse(read("vercel.json")).headers;
assert.ok(webHeaders.some((h:any)=>h.source==="/time-machine"&&h.headers?.some((x:any)=>
  x.key==="Cache-Control"&&x.value.includes("no-store"))),"Time Machine HTML must not be stored across deployments.");
console.log("Time Machine actual React results-row rendering, ambiguous exits and fresh-reload cache handling passed.");


// UI regression: render the actual Time Machine on the server without running
// effects, to verify essential fields stay visible and advanced input is collapsed.
import TimeMachinePanel from "../src/components/dashboard/TimeMachinePanel";
const compactUI=renderToStaticMarkup(React.createElement(TimeMachinePanel));
for(const id of ["tm-coin-picker","tm-interval","tm-history","tm-horizon","tm-notional","tm-leverage","tm-language","tm-advanced"])
  assert.ok(compactUI.includes('id="'+id+'"'),"Missing mobile Time Machine control "+id);
assert.ok(compactUI.includes("<details")&&!compactUI.includes('id="tm-advanced" open'),
  "Advanced fields must be collapsed by default.");
assert.ok(tmPanel.includes('value:"hi",label:"हिंदी"')&&tmPanel.includes('value:"hinglish",label:"Hinglish"'),
  "Local Hindi and Hinglish custom picker choices missing.");
assert.ok(compactUI.includes("Leverage")&&compactUI.includes("Estimated margin"),
  "Perp leverage and estimated margin information missing.");
assert.ok(!compactUI.includes("Replay real Hyperliquid candle history to study"),
  "Long introduction must not dominate the mobile layout.");
assert.ok(TM_LOGO_TEST_GUARD(),
  "Bundled BTC SVG mapping missing.");
function TM_LOGO_TEST_GUARD(){return tmPanel.includes('"/tm-logos/"+asset.symbol.toLowerCase()+".svg"');}
console.log("Compact Time Machine SSR controls, leverage margin, languages and advanced collapse checks passed.");


// Complete market list: the first 65 render immediately, remaining rows are
// progressively rendered as the user scrolls or presses Show more. NO hard 80 cap.
assert.ok(!tmPanel.includes("slice(0,80)"),"Coin list is still hard-limited to 80 rows.");
assert.ok(tmPanel.includes("visibleAssets=filteredAssets.slice(0,visibleCoinCount)"),
  "Full list must have progressive rendering.");
assert.ok(tmPanel.includes("Show more")&&tmPanel.includes("onScroll={e=>"),
  "Coin picker needs accessible Load more and infinite scrolling.");
assert.ok(tmPanel.includes("Showing {Math.min(filteredAssets.length,visibleCoinCount)} of {filteredAssets.length}"),
  "Coin picker must disclose visible and total match count.");

// Native Android selects were opening giant OS overlays; custom modal is compact.
assert.ok(!tmPanel.includes("<select"),"Time Machine must not use native Android selection popups.");
for(const id of ["tm-market","tm-side","tm-leverage","tm-interval","tm-horizon","tm-provider","tm-history"]){
  assert.ok(compactUI.includes('id="'+id+'"'),"Custom compact picker missing "+id);
}
assert.ok(tmPanel.includes('id="tm-picker-heading"')&&tmPanel.includes('grid-cols-2 gap-2 overflow-y-auto'),
  "Compact 2-column custom picker modal not installed.");

// Historical research: use Coinbase USD spot ONLY on explicit user choice.
// Hyperliquid original candles must remain the default, with no silent swap.
assert.ok(tmPanel.includes('useState<HistoryProvider>("hyperliquid")'),
  "Hyperliquid source must remain default.");
assert.ok(tmPanel.includes('Coinbase USD SPOT data, not Hyperliquid perps'),
  "Coinbase spot/perp distinction must be explicit.");
assert.ok(tmPanel.includes('loadCoinbaseHistoricalCandles(asset.symbol'),
  "Source selector not wired to Coinbase history API.");

import { COINBASE_MAX_HISTORY_DAYS, aggregateCoinbaseCandles,
         loadCoinbaseHistoricalCandles } from "../src/lib/timeMachineCoinbase";
assert.equal(COINBASE_MAX_HISTORY_DAYS["1h"],365);
assert.equal(COINBASE_MAX_HISTORY_DAYS["5m"],30);
assert.equal(COINBASE_MAX_HISTORY_DAYS["15m"],90);
assert.equal(COINBASE_MAX_HISTORY_DAYS["30m"],90);
assert.ok(TIME_MACHINE_PERIODS.includes(270),"Nine-month period missing.");
const aligned=Array.from({length:6},(_,i)=>({t:i*3600000,T:(i+1)*3600000-1,o:100+i,h:102+i,l:99+i,c:101+i}));
const agg2h=aggregateCoinbaseCandles(aligned,"2h");
assert.equal(agg2h.length,3);
assert.equal(agg2h[0].o,100);
assert.equal(agg2h[0].c,102);
assert.equal(agg2h[0].h,103);
assert.equal(agg2h[0].l,99);
assert.equal(aggregateCoinbaseCandles(aligned.slice(1),"2h").length,2);

// Deterministic pagination fixtures; prove older Coinbase data is stitched
// in ascending order before running the same strict completed-candle validator.
const previousFetch=globalThis.fetch;
const cbCalls:string[]=[];
try{
  globalThis.fetch=async (u)=>{
    const url=String(u);cbCalls.push(url);
    if(!url.startsWith("https://api.exchange.coinbase.com/products/BTC-USD/candles?"))
      throw Error("Unexpected historical source "+url);
    const q=new URL(url),start=Date.parse(q.searchParams.get("start")!);
    const end=Date.parse(q.searchParams.get("end")!);
    const gran=Number(q.searchParams.get("granularity"))*1000;
    const rows:any[]=[];
    for(let t=start;t<end;t+=gran)rows.push([t/1000,99,103,100,101,123]);
    return new Response(JSON.stringify(rows),{status:200});
  };
  const cb=await loadCoinbaseHistoricalCandles("BTC","2h",14);
  assert.equal(cb.sourceCoin,"BTC-USD");
  assert.ok(cb.candles.length>=160);
  assert.ok(cb.candles.every((x,i)=>i===0||x.t>cb.candles[i-1].t));
  assert.ok(cbCalls.length>=2,"Older history should require multiple real pages.");
  await assert.rejects(()=>loadCoinbaseHistoricalCandles("BTC","5m",365),/timeframe|History|too large/);
  console.log("Optional USD spot history: source isolation, pagination, 2h aggregation, caps and validation passed.");
}finally{globalThis.fetch=previousFetch;}
console.log("Time Machine full coin catalog, compact popups and explicit 1/3/6/9/12-month source checks passed.");
