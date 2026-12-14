/**
 * Optional VibeChart engine for HideDex's existing trading terminal.
 * Pure chart and UI: all order execution stays in the original order form
 * and ClosePositionModal, never inside the chart instance.
 */
import React,{useCallback,useEffect,useMemo,useRef,useState} from "react";
import {Chart,type SavedChart} from "vibechart";
import type {ChartPriceLine} from "../../lib/chartLines";
import type {Position} from "../../types";
import {VibeMarketDatafeed} from "../../lib/vibeMarketDatafeed";

const VIBE_HEIGHT_KEY="user_chart_height";
const LAYOUT_KEY="hidedex_vibe_chart_layout";
const normalize=(s:string)=>s.replace(/^HIDEDEX:/i,"").toUpperCase();
function matchedPosition(positions:Position[],marketCoin:string):Position|null {
  return positions.find(pos=>(
    normalize(String(pos.sourceCoin||pos.symbol||""))===normalize(marketCoin)
    && Number(pos.size)>0 && pos.status!=="CLOSED"
  ))||null;
}
function validLine(line:ChartPriceLine,pos:Position|null):boolean {
  if(!Number.isFinite(line.price)||line.price<=0)return false;
  if(line.kind==="entry" && pos?.metricAvailability?.entry===false)return false;
  if(line.kind==="liq" && pos?.metricAvailability?.liquidation===false)return false;
  return true;
}
function fmt(n:number):string{
  if(!Number.isFinite(n))return "—";
  return n.toLocaleString("en-US",{minimumFractionDigits:0,maximumFractionDigits:n>=100?2:6});
}
type Props={
  marketCoin:string;
  symbol:string;
  lines:ChartPriceLine[];
  positions:Position[];
  onPrepareOrder:(side:"BUY"|"SELL")=>void;
  onRequestClose:(position:Position)=>void;
  onUnavailable:()=>void;
};
type DrawLine={key:string;kind:ChartPriceLine["kind"];y:number;label:string;color:string;dashed:boolean};
function VibePane({
  marketCoin,symbol,slot,height,lines,onUnavailable,onReady,selected,onSelect,
}:{
  marketCoin:string;symbol:string;slot:number;height:number;lines:ChartPriceLine[];
  onUnavailable:()=>void;onReady:()=>void;selected:boolean;onSelect:()=>void;
}){
  const mountRef=useRef<HTMLDivElement|null>(null);
  const chartRef=useRef<Chart|null>(null);
  const [marks,setMarks]=useState<DrawLine[]>([]);
  const [error,setError]=useState<string|null>(null);
  const [ready,setReady]=useState(false);
  const storageKey=useMemo(()=>`hidedex:vibe:v1:${marketCoin}:slot${slot}`,[marketCoin,slot]);
  const positionsRef=useRef(lines);
  positionsRef.current=lines;
  const paint=useCallback(()=>{
    const chart=chartRef.current;
    const host=mountRef.current;
    if(!chart||!host)return;
    const pane=host.querySelector<HTMLElement>(".vc-pane");
    if(!pane){setMarks([]);return}
    const plot=pane.getBoundingClientRect(),root=host.getBoundingClientRect();
    let priceScale:ReturnType<Chart["priceScale"]>;
    try{priceScale=chart.priceScale("main","right")}catch{return}
    const linesOnScreen:DrawLine[]=[];
    for(const item of positionsRef.current){
      const y=priceScale.priceToCoordinate(item.price);
      const target=plot.top-root.top+y;
      if(!Number.isFinite(y)||y<0||y>plot.height||!Number.isFinite(target))continue;
      linesOnScreen.push({key:item.id,kind:item.kind,y:target,label:item.label,color:item.color,dashed:item.dashed});
    }
    setMarks(prev=>{
      const same=prev.length===linesOnScreen.length && prev.every((p,i)=>p.key===linesOnScreen[i].key&&Math.abs(p.y-linesOnScreen[i].y)<0.3&&p.label===linesOnScreen[i].label);
      return same?prev:linesOnScreen;
    });
  },[]);
  useEffect(()=>{paint()},[lines,paint]);
  useEffect(()=>{
    const el=mountRef.current;
    if(!el)return;
    let cancelled=false,chart:Chart|null=null;
    let datafeed:VibeMarketDatafeed|null=null;
    let timer:ReturnType<typeof setTimeout>|null=null;
    const disposers:Array<()=>void>=[];
    const persist=()=>{
      if(!chart||cancelled)return;
      try{
        const value=JSON.stringify(chart.save());
        if(value.length<1_000_000)localStorage.setItem(storageKey,value);
      }catch{/* Some browsers block localStorage. */}
    };
    const schedule=()=>{
      if(timer)clearTimeout(timer);
      timer=setTimeout(persist,350);
    };
    try{
      datafeed=new VibeMarketDatafeed(marketCoin,message=>{
        if(cancelled)return;
        setError(message);
        // Keep legacy chart as a safe fallback if the market is unsupported.
        if(/invalid|unsupported|no recent chart candles/i.test(message))onUnavailable();
      });
      chart=new Chart({
        container:el,datafeed,symbol:marketCoin,interval:["60","15","240","1D"][slot]||"60",theme:"dark",
        handleScroll:{mouseWheel:true,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:true},
        handleScale:{mouseWheel:true,pinch:true,axisPressedMouseMove:{time:true,price:true},axisDoubleClickReset:{time:true,price:true}},
      });
      chartRef.current=chart;
      const saved=localStorage.getItem(storageKey);
      if(saved){
        try{
          const state=JSON.parse(saved) as SavedChart;
          if(state.version===1 && state.symbol===marketCoin && Array.isArray(state.drawings) && state.drawings.length<1000)chart.load(state);
        }catch{/* Damaged chart preferences must not affect wallet or trading. */}
      }
      const repaint=()=>{if(!cancelled)requestAnimationFrame(paint)};
      for(const event of ["dataLoaded","visibleRangeChanged","optionsChanged","indicatorAdded","indicatorRemoved","drawingCreated","drawingRemoved","symbolChanged","intervalChanged","chartTypeChanged"] as const){
        disposers.push(chart.subscribe(event,()=>{repaint();schedule()}));
      }
      const move=()=>repaint();
      for(const event of ["pointermove","touchmove","wheel","pointerup","touchend"])el.addEventListener(event,move,{passive:true});
      disposers.push(()=>{for(const event of ["pointermove","touchmove","wheel","pointerup","touchend"])el.removeEventListener(event,move)});
      const resize=new ResizeObserver(()=>{chart?.resize();repaint()});
      resize.observe(el);disposers.push(()=>resize.disconnect());
      setReady(true);onReady();
      repaint();
    }catch(err){
      if(!cancelled){setError(err instanceof Error?err.message:"Chart cannot start");onUnavailable()}
    }
    return()=>{
      // Save before destroying; do not touch original trading chart state.
      persist();cancelled=true;
      if(timer)clearTimeout(timer);
      for(const off of disposers)try{off()}catch{}
      chartRef.current=null;
      datafeed?.destroy();
      try{chart?.destroy()}catch{}
    };
  },[marketCoin,slot,storageKey,paint,onUnavailable,onReady]);
  return <div className={`relative min-w-0 overflow-hidden bg-[#0b121e] border border-white/10 ${selected?"ring-1 ring-emerald-500/40":""}`} onPointerDown={onSelect}>
    <div ref={mountRef} className="relative w-full min-w-0 overflow-hidden" style={{height}} aria-label={`Vibe chart ${slot+1} ${symbol}`}/>
    {/* Read-only live entry, liquidation, TP, SL and open-order labels.
        These are deliberately not draggable executable orders. */}
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {marks.map(mark=><div key={mark.key} className="absolute left-10 right-[72px] border-t" style={{top:mark.y,borderTopColor:mark.color,borderTopStyle:mark.dashed?"dashed":"solid",opacity:0.85}}>
        <span className="absolute right-0 -top-4 max-w-[170px] truncate rounded-sm px-1 text-[9px] font-semibold bg-[#111a28e8]" style={{color:mark.color}}>{mark.label}</span>
      </div>)}
    </div>
    {!ready&&!error&&<div role="status" className="absolute bottom-8 left-12 rounded bg-[#0b121ee9] px-2 py-1 text-xs text-slate-300 pointer-events-none">Loading chart…</div>}
    {error&&<div role="alert" className="absolute bottom-8 left-12 right-2 rounded bg-rose-950/90 px-2 py-1 text-[11px] text-rose-200">{error}</div>}
  </div>;
}

export default function VibeTradeChart({
  marketCoin,symbol,lines,positions,onPrepareOrder,onRequestClose,onUnavailable,
}:Props){
  const [count,setCount]=useState<number>(()=>{
    try{const n=Number(localStorage.getItem(LAYOUT_KEY));return [1,2,3,4].includes(n)?n:1}catch{return 1}
  });
  const [focused,setFocused]=useState<number|null>(null);
  const [selected,setSelected]=useState(0);
  const [chartHeight,setChartHeight]=useState(()=>{
    try{
      const h=Number(localStorage.getItem(VIBE_HEIGHT_KEY));
      return Number.isFinite(h)&&h>=240&&h<=800?h:typeof window!=="undefined"&&window.innerWidth<640?280:380;
    }catch{return 380}
  });
  const position=useMemo(()=>matchedPosition(positions,marketCoin),[positions,marketCoin]);
  const visibleLines=useMemo(()=>{
    return lines.filter(line=>validLine(line,position)).map(line=>{
      if(line.kind==="entry"&&position)return{...line,label:`${position.type} entry ${fmt(line.price)}`};
      return line;
    });
  },[lines,position]);
  const stableUnavailable=useCallback(()=>onUnavailable(),[onUnavailable]);
  const ready=useCallback(()=>{},[]);
  const adjustHeight=(step:number)=>{
    setChartHeight(prev=>{
      const next=Math.max(240,Math.min(800,prev+step));
      try{localStorage.setItem(VIBE_HEIGHT_KEY,String(next))}catch{}
      return next;
    });
  };
  return <div data-chart-engine="vibe" className="w-full min-w-0 flex flex-col bg-[#090e18]">
    <div className="flex flex-wrap items-center justify-between gap-1 border-b border-white/10 px-2 py-1 text-[11px] text-slate-300">
      <div className="flex items-center gap-1">
        <label htmlFor="hidedex-vibe-layout">Charts</label>
        <select id="hidedex-vibe-layout" aria-label="Number of independent charts" className="rounded border border-white/20 bg-[#152135] text-xs px-1 py-1" value={count} onChange={e=>{
          const n=Number(e.currentTarget.value);setCount(n);setFocused(null);setSelected(0);
          try{localStorage.setItem(LAYOUT_KEY,String(n))}catch{}
        }}>
          {[1,2,3,4].map(n=><option value={n} key={n}>{n}</option>)}
        </select>
        <button type="button" onClick={()=>adjustHeight(-40)} title="Make chart shorter" className="px-2 py-1 border border-white/20 rounded">H−</button>
        <button type="button" onClick={()=>adjustHeight(40)} title="Make chart taller" className="px-2 py-1 border border-white/20 rounded">H+</button>
      </div>
      <span className="text-[10px] text-slate-500">Live market · separate drawings</span>
    </div>
    <div className={`grid gap-1 p-1 ${count>1?"grid-cols-1 md:grid-cols-2":"grid-cols-1"}`}>
      {Array.from({length:count},(_,slot)=>(focused===null||focused===slot)&&<div key={slot} className="min-w-0">
        {count>1&&<div className="flex h-6 items-center justify-between px-2 bg-[#142136] text-[10px] text-slate-300">
          <button type="button" onClick={()=>setSelected(slot)} className={slot===selected?"text-emerald-300":"text-slate-300"}>Chart {slot+1}</button>
          <button type="button" onClick={()=>{setSelected(slot);setFocused(focused===slot?null:slot)}} title={focused===slot?"Show all charts":"Focus chart"}>{focused===slot?"Show all":"⛶"}</button>
        </div>}
        <VibePane key={marketCoin+":"+slot} slot={slot} symbol={symbol} marketCoin={marketCoin} height={chartHeight}
          lines={visibleLines} selected={selected===slot} onSelect={()=>setSelected(slot)}
          onUnavailable={stableUnavailable} onReady={ready}/>
      </div>)}
    </div>
    <div className="flex flex-wrap items-center gap-2 px-2 py-1.5 border-t border-white/10 bg-[#101b2b] text-[11px]">
      <button type="button" onClick={()=>onPrepareOrder("BUY")} className="rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 px-3 py-1 font-semibold" title="Prepare a Long order in the existing validated order form">Long</button>
      <button type="button" onClick={()=>onPrepareOrder("SELL")} className="rounded bg-rose-600/20 border border-rose-500/40 text-rose-300 px-3 py-1 font-semibold" title="Prepare a Short order in the existing validated order form">Short</button>
      {position?<>
        <span className={position.type==="LONG"?"text-emerald-300":"text-rose-300"}>{position.type}</span>
        <span className="text-slate-300">{fmt(position.size)} {symbol} @ {position.metricAvailability?.entry===false?"—":fmt(position.entryPrice)}</span>
        {position.metricAvailability?.pnl!==false&&Number.isFinite(position.unrealizedPnl)&&<span className={position.unrealizedPnl>=0?"text-emerald-300":"text-rose-300"}>PnL {position.unrealizedPnl>=0?"+":""}{fmt(position.unrealizedPnl)} USDC</span>}
        <button type="button" onClick={()=>onRequestClose(position)} className="ml-auto rounded border border-rose-500/40 bg-rose-950/30 text-rose-300 px-2 py-1 font-bold" title="Review a partial or full close in the existing confirmation modal">Close…</button>
      </>:<span className="text-slate-500 ml-auto">No open position for this market</span>}
    </div>
  </div>;
}
