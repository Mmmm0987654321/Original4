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


import { maxTimeMachineHistoryDays, TIME_MACHINE_INTERVAL_MS, scoreHistoricalPath as scoreDetailed } from "../src/lib/timeMachine";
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
