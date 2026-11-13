import React, { useEffect, useRef, useState } from "react";
import { Activity, BarChart3, AlertTriangle, Clock3, ShieldCheck, RefreshCw } from "lucide-react";
import {
  analyzeTimeMachine, loadHistoricalCandles, type HistoricalCandle,
  type TimeMachineInputs, type TimeMachineSummary, type TimeMachineMarket,
  type TimeMachineSide, type TimeMachineInterval,
} from "../../lib/timeMachine";

const field="w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2.5 text-sm text-brand-text outline-none focus:border-accent/60";
const label="block mb-1.5 text-xs font-bold text-brand-sub";
const usd=(v:number|null)=>v===null?"Not available":(v>=0?"+":"−")+"$"+Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=(v:number)=>"$"+v.toLocaleString("en-US",{maximumFractionDigits:v<1?6:2});

export default function TimeMachinePanel(){
  const [market,setMarket]=useState<TimeMachineMarket>("perp");
  const [side,setSide]=useState<TimeMachineSide>("long");
  const [symbol,setSymbol]=useState("BTC");
  const [interval,setIntervalValue]=useState<TimeMachineInterval>("15m");
  const [horizon,setHorizon]=useState<1|4|24>(4);
  const [entry,setEntry]=useState("");
  const [stop,setStop]=useState("");
  const [target,setTarget]=useState("");
  const [notional,setNotional]=useState("1000");
  const [feeBps,setFeeBps]=useState("5");
  const [slippageBps,setSlippageBps]=useState("1");
  const [fundingPct,setFundingPct]=useState("0");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [summary,setSummary]=useState<TimeMachineSummary|null>(null);
  const [realPrice,setRealPrice]=useState<number|null>(null);
  const [resolved,setResolved]=useState("");
  const [cache,setCache]=useState<{key:string;candles:HistoricalCandle[];sourceCoin:string}|null>(null);
  const abortRef=useRef<AbortController|null>(null);
  useEffect(()=>()=>{abortRef.current?.abort();},[]);
  useEffect(()=>{if(market==="spot")setSide("long");setSummary(null);},[market]);
  const resetOutput=()=>{setSummary(null);setError("");};

  const handleAnalyze=async()=>{
    if(busy)return;
    setError("");setSummary(null);setBusy(true);
    const key=market+":"+symbol.trim().toUpperCase()+":"+interval;
    const controller=new AbortController();
    abortRef.current=controller;
    try{
      const loaded=cache?.key===key?cache:await loadHistoricalCandles(symbol,market,interval,controller.signal).then(x=>({...x,key}));
      if(controller.signal.aborted)return;
      setCache(loaded);setResolved(loaded.sourceCoin);
      const price=loaded.candles[loaded.candles.length-1]?.c;
      if(typeof price !== "number" || !Number.isFinite(price) || price<=0)throw new Error("No reliable latest completed close for this asset.");
      setRealPrice(price);
      const baseEntry=entry.trim()?Number(entry):price;
      const stopValue=stop.trim()?Number(stop):baseEntry*(side==="long"?.98:1.02);
      const targetValue=target.trim()?Number(target):baseEntry*(side==="long"?1.04:.96);
      if(!entry.trim())setEntry(String(baseEntry));
      if(!stop.trim())setStop(String(Number(stopValue.toPrecision(8))));
      if(!target.trim())setTarget(String(Number(targetValue.toPrecision(8))));
      const inputs:TimeMachineInputs={
        market,side,entry:baseEntry,stop:stopValue,target:targetValue,
        horizonHours:horizon,interval,notionalUsd:Number(notional),
        feeBpsPerSide:Number(feeBps),slippageBpsPerSide:Number(slippageBps),
        fundingPctPer8h:market==="spot"?0:Number(fundingPct)
      };
      const result=analyzeTimeMachine(loaded.candles,inputs);
      if(controller.signal.aborted)return;
      setSummary(result);
    }catch(e){
      if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Unable to analyze real market history.");
    }finally{
      if(abortRef.current===controller){abortRef.current=null;setBusy(false);}
    }
  };
  const progress=[
    {label:"Target before stop",value:summary?.targetPct??0,color:"bg-emerald-500"},
    {label:"Stop before target",value:summary?.stopPct??0,color:"bg-rose-500"},
    {label:"Neither in horizon",value:summary?.neitherPct??0,color:"bg-sky-500"},
    {label:"Both touched in one candle (unknown order)",value:summary?.ambiguousPct??0,color:"bg-amber-500"},
  ];
  return <div className="max-w-6xl mx-auto px-3 py-5 sm:px-6 sm:py-7 text-brand-text" id="hidedex-time-machine">
    <header className="mb-5">
      <div className="flex items-center gap-2 text-accent text-xs font-black uppercase tracking-widest"><Clock3 size={15}/> HideDex research tools</div>
      <h1 className="text-xl sm:text-2xl font-black mt-2">Trade Time Machine</h1>
      <p className="mt-2 text-sm text-brand-sub max-w-3xl">Replay real Hyperliquid candle history to study how often a hypothetical Stop Loss or Take Profit would have been touched first. Read-only research—no wallet, approval, signature, trades or future-price predictions.</p>
    </header>
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-4">
      <section className="rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5 space-y-4" aria-label="Historical simulation setup">
        <div className="flex items-center justify-between"><h2 className="font-bold flex items-center gap-2"><Activity size={17}/> Simulation setup</h2><span className="text-[11px] text-brand-muted">Hyperliquid historical feed</span></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={label} htmlFor="tm-market">Market</label><select id="tm-market" value={market} onChange={e=>{setMarket(e.target.value as TimeMachineMarket);resetOutput();setEntry("");setStop("");setTarget("");}} className={field}><option value="perp">Perpetual</option><option value="spot">Spot / USDC</option></select></div>
          <div><label className={label} htmlFor="tm-side">Direction</label><select id="tm-side" value={side} onChange={e=>{setSide(e.target.value as TimeMachineSide);setStop("");setTarget("");resetOutput();}} className={field}><option value="long">Long / Buy</option>{market==="perp"&&<option value="short">Short</option>}</select></div>
          <div><label className={label} htmlFor="tm-coin">Asset symbol</label><input id="tm-coin" value={symbol} maxLength={14} placeholder="BTC" onChange={e=>{setSymbol(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""));setEntry("");setStop("");setTarget("");resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-interval">Candle interval</label><select id="tm-interval" value={interval} onChange={e=>{setIntervalValue(e.target.value as TimeMachineInterval);resetOutput();}} className={field}><option value="15m">15m · last 30 days</option><option value="5m">5m · last 14 days</option></select></div>
          <div><label className={label} htmlFor="tm-horizon">Trade horizon</label><select id="tm-horizon" value={horizon} onChange={e=>{setHorizon(Number(e.target.value) as 1|4|24);resetOutput();}} className={field}><option value="1">1 hour</option><option value="4">4 hours</option><option value="24">24 hours</option></select></div>
          <div><label className={label} htmlFor="tm-notional">Trade notional (USD)</label><input id="tm-notional" type="number" min="1" max="1000000000" step="1" inputMode="decimal" value={notional} onChange={e=>{setNotional(e.target.value);resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-entry">Reference entry price</label><input id="tm-entry" type="number" min="0.00000001" step="any" inputMode="decimal" placeholder="Latest close if blank" value={entry} onChange={e=>{setEntry(e.target.value);resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-stop">Stop loss price</label><input id="tm-stop" type="number" min="0.00000001" step="any" inputMode="decimal" placeholder={side==="long"?"Auto: −2%":"Auto: +2%"} value={stop} onChange={e=>{setStop(e.target.value);resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-target">Take profit price</label><input id="tm-target" type="number" min="0.00000001" step="any" inputMode="decimal" placeholder={side==="long"?"Auto: +4%":"Auto: −4%"} value={target} onChange={e=>{setTarget(e.target.value);resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-fee">Fee per side (bps)</label><input id="tm-fee" type="number" min="0" max="100" step="0.1" inputMode="decimal" value={feeBps} onChange={e=>{setFeeBps(e.target.value);resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-slip">Slippage per side (bps)</label><input id="tm-slip" type="number" min="0" max="100" step="0.1" inputMode="decimal" value={slippageBps} onChange={e=>{setSlippageBps(e.target.value);resetOutput();}} className={field}/></div>
          {market==="perp"&&<div><label className={label} htmlFor="tm-funding">Assumed funding % / 8h</label><input id="tm-funding" type="number" min="-10" max="10" step="0.001" inputMode="decimal" value={fundingPct} onChange={e=>{setFundingPct(e.target.value);resetOutput();}} className={field}/></div>}
        </div>
        <p className="text-xs text-brand-muted">Blank entry uses the latest completed candle close. Blank SL/TP use 2%/4% distances. Fees/slippage are illustrative inputs, not live exchange quotes. Funding is an optional constant-rate assumption (0 = excluded).</p>
        <button type="button" disabled={busy||!symbol} onClick={()=>void handleAnalyze()} className="w-full py-3 rounded-lg bg-accent text-brand-bg font-black text-sm disabled:opacity-50 hover:opacity-90 flex items-center justify-center gap-2"><RefreshCw size={15} className={busy?"animate-spin":""}/>{busy?"Fetching real candles & analyzing…":"Analyze 10,000 historical resamples"}</button>
        {error&&<p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs p-3">{error}</p>}
      </section>
      <section className="rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5" aria-label="Trade Time Machine results">
        <div className="flex items-center justify-between gap-2"><h2 className="font-bold flex items-center gap-2"><BarChart3 size={17}/> Historical outcomes</h2><span className="text-[11px] text-brand-muted">No future predictions</span></div>
        {!summary?<div className="mt-16 text-center text-brand-muted text-sm px-5"><Clock3 size={28} className="mx-auto mb-3 opacity-50"/>Run an analysis to display evidence from actual completed market candles. Results are not generated without enough valid history.</div>:<>
          <div className="grid grid-cols-2 gap-3 mt-5">
            <div className="rounded-lg bg-brand-bg border border-brand-border p-3"><span className="text-xs text-brand-muted">Valid historical windows</span><p className="text-lg font-bold mt-1 tabular-nums">{summary.windows.toLocaleString()}</p></div>
            <div className="rounded-lg bg-brand-bg border border-brand-border p-3"><span className="text-xs text-brand-muted">Bootstrap replay draws</span><p className="text-lg font-bold mt-1 tabular-nums">{summary.resamples.toLocaleString()}</p></div>
            <div className="rounded-lg bg-brand-bg border border-brand-border p-3"><span className="text-xs text-brand-muted">Risk / reward</span><p className="text-lg font-bold mt-1">{summary.riskReward.toFixed(2)} : 1</p></div>
            <div className="rounded-lg bg-brand-bg border border-brand-border p-3"><span className="text-xs text-brand-muted">Most recent close</span><p className="text-lg font-bold mt-1">{realPrice===null?"--":money(realPrice)}</p></div>
          </div>
          {resolved&&<p className="text-xs text-brand-muted mt-3">Source: Hyperliquid {resolved} · historical 24/7 trading candles · {new Date(summary.sampledStart).toLocaleDateString()} – {new Date(summary.sampledEnd).toLocaleDateString()}</p>}
          <div className="mt-5 space-y-4">{progress.map(row=><div key={row.label}>
            <div className="flex items-center justify-between text-xs mb-1.5"><span className="text-brand-sub">{row.label}</span><strong>{row.value.toFixed(1)}%</strong></div>
            <div className="h-2.5 rounded-full bg-brand-bg overflow-hidden"><div className={"h-full rounded-full "+row.color} style={{width:Math.max(0,Math.min(100,row.value))+"%"}}/></div>
          </div>)}</div>
          <h3 className="mt-6 text-sm font-bold">Net trade P&amp;L distribution (USD)</h3>
          <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
            {[["5th percentile",summary.p05PnlUsd],["Median",summary.medianPnlUsd],["95th percentile",summary.p95PnlUsd],["Average resolved path",summary.meanPnlUsd]].map(([name,value])=><div key={String(name)} className="border border-brand-border rounded-lg p-3"><span className="text-brand-muted">{name}</span><p className="text-sm font-bold mt-1">{usd(value as number|null)}</p></div>)}
          </div>
          <p className="text-xs text-brand-muted mt-3">Costs include the user-selected entry/exit fees, slippage and, for perpetuals, assumed funding. Ambiguous same-candle touches cannot determine order and are excluded from P&amp;L quantiles.</p>
        </>}
      </section>
    </div>
    <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-xs text-brand-sub leading-relaxed flex gap-3"><AlertTriangle size={17} className="shrink-0 text-amber-400"/><p><strong className="text-brand-text">Method &amp; limitations:</strong> Entry is each completed historical candle close; only subsequent candles are scored. The input SL/TP percentages are applied to historical entries. Intracandle high/low order is unknown, so both-touched bars are labeled ambiguous. The 10,000 bootstrap draws reuse overlapping historical windows—they are <strong>not 10,000 independent observations</strong> and cannot predict future returns. No order-book execution, liquidation, market impact or time-varying funding modeling. Historical data is bounded by Hyperliquid's latest-candle limit.</p></div>
    <p className="text-xs text-brand-muted flex items-center gap-2 mt-4"><ShieldCheck size={14}/> Research-only. No connected wallet required; no transactions or signatures are sent.</p>
  </div>;
}
