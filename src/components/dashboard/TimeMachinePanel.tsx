import React, { useEffect, useRef, useState } from "react";
import { Activity, BarChart3, AlertTriangle, Clock3, ShieldCheck, RefreshCw, Search, X, HelpCircle, Download, Check } from "lucide-react";
import { getOfficialTokenLogoCandidates } from "../../lib/tokenLogoData";
import { fmtPrice } from "../../lib/timeMachineDisplay";
import {
  analyzeTimeMachine, loadHistoricalCandles, type HistoricalCandle,
  type TimeMachineInputs, type TimeMachineSummary, type TimeMachineMarket,
  type TimeMachineSide, type TimeMachineInterval, type TimeMachineHorizon, type TimeMachineAsset,
  TIME_MACHINE_HORIZONS, TIME_MACHINE_INTERVAL_MS, TIME_MACHINE_PERIODS, maxTimeMachineHistoryDays, loadTimeMachineAssets,
} from "../../lib/timeMachine";

const field="w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2.5 text-sm text-brand-text outline-none focus:border-accent/60";
const label="block mb-1.5 text-xs font-bold text-brand-sub";
const usd=(v:number|null)=>v===null?"Not available":(v>=0?"+":"−")+"$"+Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=(v:number)=>"$"+v.toLocaleString("en-US",{maximumFractionDigits:v<1?6:2});


const utc=(ms:number)=>new Date(ms).toLocaleString("en-GB",{timeZone:"UTC",year:"numeric",month:"short",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false})+" UTC";
const outcomeInfo={
  target:{label:"TP hit first",desc:"Take-profit reached before stop-loss",color:"text-emerald-400"},
  stop:{label:"SL hit first",desc:"Stop-loss reached before take-profit",color:"text-rose-400"},
  neither:{label:"Neither hit",desc:"Neither level reached before the horizon ended",color:"text-sky-400"},
  ambiguous:{label:"Both touched",desc:"TP and SL in the same candle; order unknown",color:"text-amber-400"},
} as const;
// Symbols with an independently documented crypto-logo CDN fallback.
// Never treat HIP-3 sub-DEX tickers as the same asset merely by their symbol.
const VERIFIED_CRYPTO_LOGO_FALLBACKS = new Set([
  "BTC","ETH","USDT","XRP","BNB","SOL","USDC","DOGE","TRX","ADA","HYPE",
  "LINK","XLM","BCH","XMR","ZEC","NEAR","AVAX","DOT","TON","SUI","OP",
  "INJ","TIA","SEI","JUP","ONDO","ENA","PENDLE","KAS","HBAR","ICP",
  "FIL","AAVE","ARB","ALGO","SKY","SHIB","POL","MATIC","UNI","APT","ATOM",
]);
function CoinLogo({asset,priority=false}:{asset:TimeMachineAsset;priority?:boolean}){
  const urls=React.useMemo(()=>{
    const candidates=getOfficialTokenLogoCandidates(asset.symbol,asset.sourceCoin);
    // Independent provider only for well-known, unambiguous crypto identities.
    if(!asset.sourceCoin.includes(":")&&VERIFIED_CRYPTO_LOGO_FALLBACKS.has(asset.symbol)){
      candidates.push("https://logoapi.sh/crypto/"+asset.symbol+".svg");
    }
    return Array.from(new Set(candidates)).slice(0,8);
  },[asset.id,asset.symbol,asset.sourceCoin]);
  const [index,setIndex]=useState(0),[ready,setReady]=useState(false);
  useEffect(()=>{setIndex(0);setReady(false);},[asset.id]);
  return <span className="relative w-9 h-9 shrink-0 rounded-full border border-brand-border bg-brand-bg flex items-center justify-center text-[10px] text-brand-sub font-bold overflow-hidden">
    <span aria-hidden="true">{asset.symbol.slice(0,3)}</span>
    {index<urls.length&&<img key={urls[index]} src={urls[index]} alt="" loading={priority?"eager":"lazy"} decoding="async"
      className={"absolute inset-0 w-full h-full object-contain p-0.5 "+(ready?"opacity-100":"opacity-0")}
      onLoad={()=>setReady(true)} onError={()=>{setReady(false);setIndex(i=>i+1)}}/>}
  </span>;
}

export default function TimeMachinePanel(){
  const [market,setMarket]=useState<TimeMachineMarket>("perp");
  const [side,setSide]=useState<TimeMachineSide>("long");
  const [assets,setAssets]=useState<TimeMachineAsset[]>([]);
  const [assetsBusy,setAssetsBusy]=useState(true);
  const [assetsError,setAssetsError]=useState("");
  const [selectedId,setSelectedId]=useState("perp:BTC");
  const [coinPopup,setCoinPopup]=useState(false);
  const [helpPopup,setHelpPopup]=useState(false);
  const [coinSearch,setCoinSearch]=useState("");
  const [eventFilter,setEventFilter]=useState<"all"|"target"|"stop"|"neither"|"ambiguous">("all");
  const [eventPage,setEventPage]=useState(1);
  const [interval,setIntervalValue]=useState<TimeMachineInterval>("1h");
  const [horizon,setHorizon]=useState<TimeMachineHorizon>(4);
  const [lookbackDays,setLookbackDays]=useState(150);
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
  const [coverageNotice,setCoverageNotice]=useState("");
  const asset=assets.find(a=>a.id===selectedId&&a.market===market)||null;
  const options=TIME_MACHINE_PERIODS.filter(d=>d<=maxTimeMachineHistoryDays(interval)&&
    d*86_400_000/TIME_MACHINE_INTERVAL_MS[interval]>=100+Math.ceil(horizon*3_600_000/TIME_MACHINE_INTERVAL_MS[interval]));
  const filteredAssets=assets.filter(a=>a.market===market&&(
    !coinSearch||[a.symbol,a.name,a.venue,a.sourceCoin].some(t=>t.toLowerCase().includes(coinSearch.trim().toLowerCase()))
  )).slice(0,140);
  const filteredEvents=(summary?.history||[]).filter(e=>eventFilter==="all"||e.outcome===eventFilter).slice().reverse();
  const eventPages=Math.max(1,Math.ceil(filteredEvents.length/20));
  const eventRows=filteredEvents.slice((eventPage-1)*20,eventPage*20);
  const loadAssets=()=>{
    const ctrl=new AbortController();setAssetsBusy(true);setAssetsError("");
    void loadTimeMachineAssets(ctrl.signal).then(rows=>{
      if(ctrl.signal.aborted)return;
      setAssets(rows);setSelectedId(old=>rows.some(a=>a.id===old)?old:(rows.find(a=>a.symbol==="BTC"&&a.market==="perp")||rows[0]).id);
    }).catch(e=>{if(!ctrl.signal.aborted)setAssetsError(e instanceof Error?e.message:"Coin list unavailable");})
      .finally(()=>{if(!ctrl.signal.aborted)setAssetsBusy(false);});
    return()=>ctrl.abort();
  };
  const abortRef=useRef<AbortController|null>(null);
  useEffect(()=>()=>{abortRef.current?.abort();},[]);
  useEffect(()=>loadAssets(),[]);
  useEffect(()=>{
    if(!coinPopup&&!helpPopup)return;
    const old=document.body.style.overflow;document.body.style.overflow="hidden";
    const handle=(e:KeyboardEvent)=>{if(e.key==="Escape"){setCoinPopup(false);setHelpPopup(false);}};
    document.addEventListener("keydown",handle);
    return()=>{document.body.style.overflow=old;document.removeEventListener("keydown",handle);};
  },[coinPopup,helpPopup]);
  useEffect(()=>{if(market==="spot")setSide("long");setSummary(null);},[market]);
  const resetOutput=()=>{abortRef.current?.abort();setBusy(false);setSummary(null);setError("");setCoverageNotice("");setEventPage(1);};
  const setMarketMode=(next:TimeMachineMarket)=>{
    setMarket(next);setSide("long");setSelectedId(assets.find(a=>a.market===next&&a.symbol==="BTC")?.id||
      assets.find(a=>a.market===next)?.id||"");
    setEntry("");setStop("");setTarget("");setCoinSearch("");resetOutput();
  };
  const changeInterval=(next:TimeMachineInterval)=>{
    setIntervalValue(next);
    const h=(horizon*3_600_000<TIME_MACHINE_INTERVAL_MS[next]?24:horizon) as TimeMachineHorizon;
    setHorizon(h);
    const valid=TIME_MACHINE_PERIODS.filter(d=>d<=maxTimeMachineHistoryDays(next)&&
      d*86_400_000/TIME_MACHINE_INTERVAL_MS[next]>=100+Math.ceil(h*3_600_000/TIME_MACHINE_INTERVAL_MS[next]));
    if(!valid.some(d=>d===lookbackDays))setLookbackDays(valid.find(d=>d>=lookbackDays)||valid[0]||14);
    resetOutput();
  };
  const exportHistory=()=>{
    if(!summary||!asset)return;
    const enc=(v:unknown)=>'"'+String(v??"").replace(/"/g,'""')+'"';
    const header=["Asset","Market","Candle","Horizon hours","Entry UTC","Hit or expiry UTC","Outcome","Historical entry","Historical exit","Duration hours","Net assumed PnL USD"];
    const rows=summary.history.map(e=>[asset.sourceCoin,market,interval,horizon,
      new Date(e.enteredAt).toISOString(),new Date(e.resolvedAt).toISOString(),e.outcome,
      e.entryPrice,e.exitPrice??"",e.elapsedHours,e.pnlUsd??""]);
    const blob=new Blob([[header,...rows].map(row=>row.map(enc).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");link.href=url;link.download="HideDex-TimeMachine-"+asset.symbol+".csv";
    document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
  };

  const handleAnalyze=async()=>{
    if(busy||!asset)return;
    setError("");setCoverageNotice("");setSummary(null);setBusy(true);
    const controller=new AbortController();
    abortRef.current=controller;
    try{
      const loaded=await loadHistoricalCandles(asset.sourceCoin,market,interval,lookbackDays,controller.signal);
      if(controller.signal.aborted)return;
      setResolved(loaded.sourceCoin);
      const price=loaded.candles[loaded.candles.length-1]?.c;
      if(typeof price !== "number" || !Number.isFinite(price) || price<=0)throw new Error("No reliable latest completed close for this asset.");
      setRealPrice(price);
      const baseEntry=entry.trim()?Number(entry):price;
      const stopValue=stop.trim()?Number(stop):baseEntry*(side==="long"?.98:1.02);
      const targetValue=target.trim()?Number(target):baseEntry*(side==="long"?1.04:.96);
      // Blank fields stay automatic. Do not silently freeze old market prices
      // after a run; a later timeframe/asset/range analysis must refresh them.
      const inputs:TimeMachineInputs={
        market,side,entry:baseEntry,stop:stopValue,target:targetValue,
        horizonHours:horizon,interval,notionalUsd:Number(notional),
        feeBpsPerSide:Number(feeBps),slippageBpsPerSide:Number(slippageBps),
        fundingPctPer8h:market==="spot"?0:Number(fundingPct)
      };
      const result=analyzeTimeMachine(loaded.candles,inputs);
      if(controller.signal.aborted)return;
      const observedDays=(loaded.candles[loaded.candles.length-1].T-loaded.candles[0].t)/86_400_000;
      setCoverageNotice(observedDays<lookbackDays*0.8
        ? "Only "+observedDays.toFixed(1)+" days of completed candles were returned for your "+lookbackDays+"-day request (this coin may be newly listed). Results use the available history, not the full requested range."
        : "");
      setSummary(result);setEventFilter("all");setEventPage(1);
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
      <div className="flex flex-wrap justify-between items-center gap-3"><h1 className="text-xl sm:text-2xl font-black mt-2">Trade Time Machine</h1><button type="button" onClick={()=>setHelpPopup(true)} className="rounded-lg border border-brand-border px-3 py-2 text-xs font-bold flex items-center gap-2 hover:bg-brand-overlay-subtle"><HelpCircle size={16}/> How it works</button></div>
      <p className="mt-2 text-sm text-brand-sub max-w-3xl">Replay real Hyperliquid candle history to study how often a hypothetical Stop Loss or Take Profit would have been touched first. Read-only research—no wallet, approval, signature, trades or future-price predictions.</p>
    </header>
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-4">
      <section className="rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5 space-y-4" aria-label="Historical simulation setup">
        <div className="flex items-center justify-between"><h2 className="font-bold flex items-center gap-2"><Activity size={17}/> Simulation setup</h2><span className="text-[11px] text-brand-muted">Hyperliquid historical feed</span></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={label} htmlFor="tm-market">Market</label><select id="tm-market" value={market} onChange={e=>setMarketMode(e.target.value as TimeMachineMarket)} className={field}><option value="perp">Perpetual</option><option value="spot">Spot / USDC</option></select></div>
          <div><label className={label} htmlFor="tm-side">Direction</label><select id="tm-side" value={side} onChange={e=>{setSide(e.target.value as TimeMachineSide);setStop("");setTarget("");resetOutput();}} className={field}><option value="long">Long / Buy</option>{market==="perp"&&<option value="short">Short</option>}</select></div>
          <div className="col-span-2">
            <label className={label} htmlFor="tm-coin-picker">Choose listed coin (name and logo)</label>
            <button type="button" id="tm-coin-picker" aria-haspopup="dialog" aria-expanded={coinPopup}
              onClick={()=>{setCoinPopup(true);setCoinSearch("");}}
              className={field+" flex items-center gap-3 text-left min-h-[58px] hover:border-accent/60"}>
              {asset?<><CoinLogo asset={asset} priority/><span className="flex-1 min-w-0">
                <span className="block font-bold text-sm truncate">{asset.name} ({asset.symbol})</span>
                <span className="block text-xs text-brand-muted truncate">{asset.venue} · {asset.sourceCoin}</span>
              </span></>:<span className="flex-1 text-brand-muted">{assetsBusy?"Loading official coin list…":"Choose a market"}</span>}
              <Search size={17} className="shrink-0 text-brand-muted"/>
            </button>
            {assetsError?<p className="mt-2 text-xs text-amber-400">{assetsError} <button onClick={()=>loadAssets()} className="underline">Retry</button></p>:
              <p className="mt-1 text-[11px] text-brand-muted">{assets.filter(a=>a.market===market).length} currently listed markets · verified market identities</p>}
          </div>
          <div><label className={label} htmlFor="tm-interval">Candle timeframe</label><select id="tm-interval" value={interval} onChange={e=>changeInterval(e.target.value as TimeMachineInterval)} className={field}>
            {(["5m","15m","30m","1h","2h","4h","1d"] as const).map(i=><option key={i} value={i}>{i} candles</option>)}
          </select></div>
          <div><label className={label} htmlFor="tm-history">Historical range</label><select id="tm-history" className={field} value={lookbackDays} onChange={e=>{setLookbackDays(Number(e.target.value));resetOutput();}}>
            {options.map(d=><option key={d} value={d}>{d} days {d===150?"(~5 months)":d===180?"(~6 months)":""}</option>)}
          </select></div>
          <div><label className={label} htmlFor="tm-horizon">Trade horizon (time to hit TP/SL)</label><select id="tm-horizon" value={horizon} onChange={e=>{
            const n=Number(e.target.value) as TimeMachineHorizon;setHorizon(n);
            const available=TIME_MACHINE_PERIODS.filter(d=>d<=maxTimeMachineHistoryDays(interval)&&
              d*86_400_000/TIME_MACHINE_INTERVAL_MS[interval]>=100+Math.ceil(n*3_600_000/TIME_MACHINE_INTERVAL_MS[interval]));
            if(!available.some(d=>d===lookbackDays))setLookbackDays(available.find(d=>d>=lookbackDays)||available[0]||14);
            resetOutput();
          }} className={field}>
            {TIME_MACHINE_HORIZONS.filter(h=>h*3_600_000>=TIME_MACHINE_INTERVAL_MS[interval]).map(h=>
              <option key={h} value={h}>{h<24?h+" hours":h===24?"1 day":h/24+" days"}</option>)}
          </select></div>
          <div><label className={label} htmlFor="tm-notional">Trade notional (USD)</label><input id="tm-notional" type="number" min="1" max="1000000000" step="1" inputMode="decimal" value={notional} onChange={e=>{setNotional(e.target.value);resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-entry">Reference entry price</label><input id="tm-entry" type="number" min="0.00000001" step="any" inputMode="decimal" placeholder="Latest close if blank" value={entry} onChange={e=>{setEntry(e.target.value);resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-stop">Stop loss price</label><input id="tm-stop" type="number" min="0.00000001" step="any" inputMode="decimal" placeholder={side==="long"?"Auto: −2%":"Auto: +2%"} value={stop} onChange={e=>{setStop(e.target.value);resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-target">Take profit price</label><input id="tm-target" type="number" min="0.00000001" step="any" inputMode="decimal" placeholder={side==="long"?"Auto: +4%":"Auto: −4%"} value={target} onChange={e=>{setTarget(e.target.value);resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-fee">Fee per side (bps)</label><input id="tm-fee" type="number" min="0" max="100" step="0.1" inputMode="decimal" value={feeBps} onChange={e=>{setFeeBps(e.target.value);resetOutput();}} className={field}/></div>
          <div><label className={label} htmlFor="tm-slip">Slippage per side (bps)</label><input id="tm-slip" type="number" min="0" max="100" step="0.1" inputMode="decimal" value={slippageBps} onChange={e=>{setSlippageBps(e.target.value);resetOutput();}} className={field}/></div>
          {market==="perp"&&<div><label className={label} htmlFor="tm-funding">Assumed funding % / 8h</label><input id="tm-funding" type="number" min="-10" max="10" step="0.001" inputMode="decimal" value={fundingPct} onChange={e=>{setFundingPct(e.target.value);resetOutput();}} className={field}/></div>}
        </div>
<p className="text-xs text-brand-muted">For ~5 months, select 1h candles + 150 days. Blank entry uses the latest completed close, blank SL/TP use 2%/4% distances. Fees and slippage are estimates; funding is a constant assumption, not historical rates. Shorter timeframes have shorter free data coverage.</p>
        <button type="button" disabled={busy||!asset||assetsBusy||options.length===0} onClick={()=>void handleAnalyze()} className="w-full py-3 rounded-lg bg-accent text-brand-bg font-black text-sm disabled:opacity-50 hover:opacity-90 flex items-center justify-center gap-2"><RefreshCw size={15} className={busy?"animate-spin":""}/>{busy?"Loading actual completed candles…":"Analyze TP / SL hit history"}</button>
        {error&&<p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs p-3">{error}</p>}
      </section>
      <section className="rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5" aria-label="Trade Time Machine results">
        <div className="flex items-center justify-between gap-2"><h2 className="font-bold flex items-center gap-2"><BarChart3 size={17}/> Historical results & hit counts</h2><span className="text-[11px] text-brand-muted">No future predictions</span></div>
        {!summary?<div className="mt-16 text-center text-brand-muted text-sm px-5"><Clock3 size={28} className="mx-auto mb-3 opacity-50"/>Run an analysis to display evidence from actual completed market candles. Results are not generated without enough valid history.</div>:<>
          <div className="grid grid-cols-2 gap-3 mt-5">
            <div className="rounded-lg bg-brand-bg border border-brand-border p-3"><span className="text-xs text-brand-muted">Valid historical windows</span><p className="text-lg font-bold mt-1 tabular-nums">{summary.windows.toLocaleString()}</p></div>
            <div className="rounded-lg bg-brand-bg border border-brand-border p-3"><span className="text-xs text-brand-muted">Bootstrap replay draws</span><p className="text-lg font-bold mt-1 tabular-nums">{summary.resamples.toLocaleString()}</p></div>
            <div className="rounded-lg bg-brand-bg border border-brand-border p-3"><span className="text-xs text-brand-muted">Risk / reward</span><p className="text-lg font-bold mt-1">{summary.riskReward.toFixed(2)} : 1</p></div>
            <div className="rounded-lg bg-brand-bg border border-brand-border p-3"><span className="text-xs text-brand-muted">Most recent close</span><p className="text-lg font-bold mt-1">{realPrice===null?"--":money(realPrice)}</p></div>
          </div>
          {resolved&&<p className="text-xs text-brand-muted mt-3">Source: Hyperliquid {resolved} · {interval} candles · {summary.candlesCount.toLocaleString()} completed bars · {utc(summary.sampledStart)} – {utc(summary.sampledEnd)}</p>}
          {coverageNotice&&<p role="status" className="text-xs text-amber-400 mt-2">{coverageNotice}</p>}
          <div className="mt-5 space-y-4">{progress.map(row=><div key={row.label}>
            <div className="flex items-center justify-between text-xs mb-1.5"><span className="text-brand-sub">{row.label}</span><strong>{summary?summary[row.label==="Target before stop"?"target":row.label==="Stop before target"?"stop":row.label==="Neither in horizon"?"neither":"ambiguous"].toLocaleString():"0"} hits · {row.value.toFixed(1)}%</strong></div>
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

    {summary&&<section className="mt-4 rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5" id="tm-historical-events">
      <div className="flex flex-wrap justify-between items-start gap-3">
        <div><h2 className="font-bold text-lg">When did TP / SL hit?</h2>
          <p className="text-xs text-brand-muted mt-1">UTC candle-end timestamps, not the exact second of an intrabar touch. These are overlapping hypothetical windows, not executed orders.</p>
        </div>
        <button type="button" onClick={exportHistory} className="rounded-lg border border-brand-border px-3 py-2 text-xs font-bold flex items-center gap-2 hover:bg-brand-overlay-subtle"><Download size={15}/> Download all results (CSV)</button>
      </div>
      <div className="flex flex-wrap gap-2 mt-4">
        {(["all","target","stop","neither","ambiguous"] as const).map(k=>
          <button key={k} type="button" onClick={()=>{setEventFilter(k);setEventPage(1);}}
            className={"rounded-lg border px-3 py-2 text-xs font-bold "+(eventFilter===k?"border-accent bg-accent/10 text-accent":"border-brand-border text-brand-sub hover:bg-brand-overlay-subtle")}>
            {k==="all"?"All entries":outcomeInfo[k].label} {k==="all"?summary.windows:summary[k]}
          </button>)}
      </div>
      <div className="mt-4 overflow-x-auto border border-brand-border rounded-lg">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="bg-brand-bg text-brand-sub">
            <tr>{["Entry time (UTC)","First-touch candle end (UTC)","Result","Historical entry","Historical exit","Elapsed hours","Net hypothetical P&L"].map(h=><th key={h} className="px-3 py-3 whitespace-nowrap">{h}</th>)}</tr>
          </thead>
          <tbody>{eventRows.map((ev,i)=><tr key={ev.enteredAt+":"+i} className="border-t border-brand-border">
            <td className="px-3 py-2.5 whitespace-nowrap">{utc(ev.enteredAt)}</td>
            <td className="px-3 py-2.5 whitespace-nowrap">{utc(ev.resolvedAt)}</td>
            <td className={"px-3 py-2.5 whitespace-nowrap font-bold "+outcomeInfo[ev.outcome].color}>{outcomeInfo[ev.outcome].label}</td>
            <td className="px-3 py-2.5">{fmtPrice(ev.entryPrice)}</td>
            <td className="px-3 py-2.5">{ev.exitPrice===null?"Unknown":fmtPrice(ev.exitPrice)}</td>
            <td className="px-3 py-2.5">{ev.elapsedHours.toFixed(2)}</td>
            <td className="px-3 py-2.5">{usd(ev.pnlUsd)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
        <p className="text-xs text-brand-muted">Showing {eventRows.length} of {filteredEvents.length.toLocaleString()} matching historical start windows</p>
        <div className="flex items-center gap-2">
          <button type="button" disabled={eventPage===1} onClick={()=>setEventPage(p=>Math.max(1,p-1))} className="rounded-lg px-3 py-2 border border-brand-border disabled:opacity-30 text-xs">Previous</button>
          <span className="text-xs">{eventPage} / {eventPages}</span>
          <button type="button" disabled={eventPage>=eventPages} onClick={()=>setEventPage(p=>Math.min(eventPages,p+1))} className="rounded-lg px-3 py-2 border border-brand-border disabled:opacity-30 text-xs">Next</button>
        </div>
      </div>
    </section>}
    <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-xs text-brand-sub leading-relaxed flex gap-3"><AlertTriangle size={17} className="shrink-0 text-amber-400"/><p><strong className="text-brand-text">Method &amp; limitations:</strong> Entry is each completed historical candle close; only subsequent candles are scored. The input SL/TP percentages are applied to historical entries. Intracandle high/low order is unknown, so both-touched bars are labeled ambiguous. The 10,000 bootstrap draws reuse overlapping historical windows—they are <strong>not 10,000 independent observations</strong> and cannot predict future returns. No order-book execution, liquidation, market impact or time-varying funding modeling. Historical data is bounded by Hyperliquid's latest-candle limit.</p></div>
    <p className="text-xs text-brand-muted flex items-center gap-2 mt-4"><ShieldCheck size={14}/> Research-only. No connected wallet required; no transactions or signatures are sent.</p>

    {coinPopup&&<div className="fixed inset-0 z-[400] flex items-center justify-center p-3 bg-black/75 backdrop-blur-sm" onMouseDown={e=>{if(e.target===e.currentTarget)setCoinPopup(false);}}>
      <div role="dialog" aria-modal="true" aria-labelledby="tm-choose-coin" className="w-full max-w-lg max-h-[90dvh] min-h-0 flex flex-col rounded-2xl bg-brand-surface border border-brand-border shadow-2xl text-brand-text overflow-hidden">
        <div className="flex items-center justify-between gap-3 p-4 border-b border-brand-border">
          <div><h2 id="tm-choose-coin" className="font-bold text-base">Select a real {market==="perp"?"Perpetual":"Spot"} market</h2><p className="text-xs text-brand-muted mt-1">Names and source identity from Hyperliquid listings</p></div>
          <button type="button" aria-label="Close coin list" onClick={()=>setCoinPopup(false)} className="p-2 rounded-lg hover:bg-brand-overlay-subtle"><X size={19}/></button>
        </div>
        <div className="p-4 border-b border-brand-border"><div className="relative">
          <Search size={17} className="absolute left-3 top-3 text-brand-muted"/>
          <input autoFocus aria-label="Search markets" className={field+" pl-10"} placeholder="Search coin name, ticker, market…" value={coinSearch} onChange={e=>setCoinSearch(e.target.value)}/>
        </div><p className="text-[11px] mt-2 text-brand-muted">Showing {filteredAssets.length} matches · Search to find other listed coins</p></div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2">
          {!filteredAssets.length&&<p className="p-5 text-center text-brand-muted text-sm">No matching listed market. Try another name or switch market type.</p>}
          {filteredAssets.map(a=><button key={a.id} type="button"
            onClick={()=>{setSelectedId(a.id);setCoinPopup(false);setCoinSearch("");setEntry("");setStop("");setTarget("");resetOutput();}}
            className={"w-full text-left p-3 rounded-lg flex items-center gap-3 hover:bg-brand-overlay-subtle "+(a.id===selectedId?"bg-accent/10":"")}>
            <CoinLogo asset={a}/>
            <span className="flex-1 min-w-0"><span className="block font-bold text-sm truncate">{a.name} <span className="text-brand-muted">({a.symbol})</span></span><span className="block text-xs text-brand-muted truncate">{a.venue} · {a.sourceCoin}</span></span>
            {a.id===selectedId&&<Check size={17} className="text-accent"/>}
          </button>)}
        </div>
      </div>
    </div>}
    {helpPopup&&<div className="fixed inset-0 z-[400] flex items-center justify-center p-3 bg-black/75 backdrop-blur-sm" onMouseDown={e=>{if(e.target===e.currentTarget)setHelpPopup(false);}}>
      <div role="dialog" aria-modal="true" aria-labelledby="tm-help-title" className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-brand-border bg-brand-surface p-5 text-brand-text">
        <div className="flex items-center justify-between"><h2 id="tm-help-title" className="font-black text-lg">Time Machine · How to read results</h2>
          <button type="button" onClick={()=>setHelpPopup(false)} aria-label="Close help" className="p-2 rounded-lg hover:bg-brand-overlay-subtle"><X size={20}/></button></div>
        <div className="text-sm text-brand-sub mt-4 space-y-4 leading-relaxed">
          <p><strong className="text-brand-text">Coin:</strong> Choose one listed Hyperliquid market. Coin name and logo use existing verified source identities. No invented trading symbols.</p>
          <p><strong className="text-brand-text">Candle timeframe:</strong> How long each OHLC price bar lasts (5m, 15m, 1h and so on). Finer timeframes show less free history.</p>
          <p><strong className="text-brand-text">Historical range:</strong> How far back the simulation checks. For five months choose 1h candles + 150 days. Availability still depends on coin listing date.</p>
          <p><strong className="text-brand-text">Trade horizon:</strong> How long each hypothetical trade is allowed to reach TP or SL. For example, a 4h horizon checks the next four 1h candles.</p>
          <p><strong className="text-brand-text">Entry:</strong> The latest close and TP/SL inputs specify percentage distances. Each old historical window starts at its own completed candle close; it does not trade at today's price.</p>
          <p><strong className="text-emerald-400">TP first:</strong> Take-profit touched first. <strong className="text-rose-400">SL first:</strong> Stop-loss touched first. <strong className="text-sky-400">Neither:</strong> Time expired before either. <strong className="text-amber-400">Both:</strong> Same candle touched both; first hit is unknown.</p>
          <p><strong className="text-brand-text">Dates / counts:</strong> The history table lists every eligible hypothetical entry and the end of the first candle touching TP/SL (or expiry), not an exact execution timestamp. CSV includes all windows. These windows overlap, so counts are not independent real trades.</p>
          <p><strong className="text-brand-text">Limits:</strong> 10,000 bootstrap draws re-use historical outcomes. This is not a prediction. Fees/slippage/funding are user assumptions; liquidation and order-book execution are not simulated. Free public API is capped and rate-limited.</p>
        </div>
        <button type="button" onClick={()=>setHelpPopup(false)} className="w-full rounded-lg bg-accent text-brand-bg font-black text-sm py-3 mt-5">Understood</button>
      </div>
    </div>}
  </div>;
}
