import React,{useCallback,useEffect,useMemo,useRef,useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {Maximize2,Minimize2,Search,ChevronDown,Check} from "lucide-react";
import type {TokenMetadata,Position,OpenOrder,TradeHistoryItem} from "../../types";
import {getSpotAssetData} from "../../lib/hyperliquid";
import {buildChartLines} from "../../lib/chartLines";
import MarketSelector from "./MarketSelector";
import TVChart from "./TVChart";
import ChartModeToggle from "./ChartModeToggle";

// The heavyweight Advanced chart is only loaded when an Advanced pane is visible.
const AdvancedPane=React.lazy(()=>import("./VibeTradeChart").then(mod=>({default:mod.VibePane})));
type Engine="vibe"|"original";
type MarketMode="perp"|"spot";
type Slot={symbol:string;mode:MarketMode;engine:Engine};
const LAYOUT_KEY="hidedex_vibe_chart_layout";
const SLOTS_KEY="hidedex_chart_slots_v2";
const HEIGHT_KEY="user_chart_height";
const HEIGHT_RESTORE_KEY="hidedex_chart_single_height_v3";
const validCoin=(coin:string)=>/^[A-Za-z0-9:_-]{1,80}$/.test(coin)||/^@[0-9]{1,6}$/.test(coin)||coin==="PURR/USDC";
function readLayout(){
  try{const n=Number(localStorage.getItem(LAYOUT_KEY));return n>=1&&n<=4?Math.trunc(n):1}catch{return 1}
}
function readSlots(initial:string,initialMode:MarketMode):Slot[]{
  let saved:unknown=null;
  try{saved=JSON.parse(localStorage.getItem(SLOTS_KEY)||"null")}catch{}
  const arr=Array.isArray(saved)?saved:[];
  return Array.from({length:4},(_,i)=>{
    const entry=arr[i]&&typeof arr[i]==="object"?arr[i]:{};
    return {
      symbol:typeof entry.symbol==="string"&&entry.symbol.length<100?entry.symbol:initial,
      mode:entry.mode==="spot"?"spot" as const:entry.mode==="perp"?"perp" as const:initialMode,
      engine:entry.engine==="original"?"original" as const:"vibe" as const,
    };
  });
}
const norm=(s:string)=>String(s||"").replace(/-PERP$|-SPOT$|\/USDC$/gi,"").toUpperCase();
function MarketChartSlot({
  slot,index,tokens,selectedSymbol,positions,orders,tradeHistory,
  height,focused,onFocus,onSlotChange,onPicker,onPrepareOrder,onClosePosition,
}:{
  slot:Slot;index:number;tokens:TokenMetadata[];selectedSymbol:string;
  positions:Position[];orders:OpenOrder[];tradeHistory:TradeHistoryItem[];
  height:number;focused:boolean;onFocus:()=>void;onSlotChange:(s:Partial<Slot>)=>void;
  onPicker:()=>void;onPrepareOrder:(side:"BUY"|"SELL",token:TokenMetadata,mode:MarketMode)=>void;
  onClosePosition:(position:Position)=>void;
}){
  const token=tokens.find(t=>t.symbol===slot.symbol) ||
    (slot.symbol===selectedSymbol?tokens.find(t=>t.symbol===selectedSymbol):undefined);
  const isSpot=slot.mode==="spot"||token?.isSpotOnly===true;
  const spotBase=token?.spotSymbol||token?.displayBaseAsset||token?.symbol||"";
  const spotQuery=useQuery({
    queryKey:["multi-chart-spot-symbol",spotBase],
    queryFn:()=>getSpotAssetData(spotBase),
    enabled:isSpot&&!!token&&!!spotBase,
    staleTime:60000,
    retry:1,
  });
  const marketCoin=isSpot?(spotQuery.data?.spotSymbol||""):(token?.sourceCoin||token?.displayBaseAsset||"");
  const valid=!!token&&!!marketCoin&&validCoin(marketCoin);
  const [failedCoin,setFailedCoin]=useState<string|null>(null);
  // Spot and perpetuals must never show the other's price. The spot context
  // comes from the exact spot instrument resolved above, not perp token.price.
  const rawPrice=isSpot?(spotQuery.data?.midPx??spotQuery.data?.markPx):token?.price;
  const nativePrice=typeof rawPrice==="number"&&Number.isFinite(rawPrice)&&rawPrice>0?rawPrice:null;
  const advancedReady=valid&&failedCoin!==marketCoin;
  const engine:Engine=slot.engine==="vibe"&&advancedReady?"vibe":"original";
  const symbolLabel=token?.displayBaseAsset||norm(token?.name||slot.symbol)||slot.symbol;
  const lines=useMemo(
    ()=>marketCoin?buildChartLines({coin:marketCoin,positions,orders,mark:nativePrice}):[],
    [marketCoin,positions,orders,nativePrice],
  );
  const matched=positions.find(p=>!isSpot&&p.status!=="CLOSED"&&p.size>0&&
    (String(p.sourceCoin||"")===marketCoin||norm(p.symbol)===norm(token?.symbol||"")));
  const activeMarket=slot.symbol===selectedSymbol;
  const sameSpot=isSpot===(token?.isSpotOnly===true);
  const originalHistory=activeMarket&&sameSpot?tradeHistory:[];
  const unavailable=useCallback(()=>setFailedCoin(marketCoin),[marketCoin]);
  const noop=useCallback(()=>{},[]);
  const [tradeOpen,setTradeOpen]=useState(false);
  return <section className="relative min-w-0 overflow-hidden border border-brand-border bg-brand-bg" data-chart-slot={index+1} data-chart-symbol={slot.symbol}>
    <div className="flex h-[38px] min-w-0 items-center gap-1 border-b border-brand-border bg-brand-surface px-1.5">
      <span className="shrink-0 text-[10px] font-semibold text-brand-muted">#{index+1}</span>
      <button type="button" aria-label={`Choose market for chart ${index+1}`} onClick={onPicker}
        className="flex min-w-0 max-w-[45%] items-center gap-1 rounded border border-brand-border px-1.5 py-1 text-[11px] font-semibold text-brand-text hover:bg-brand-overlay-normal">
        <Search size={12} className="shrink-0"/><span className="truncate">{symbolLabel}</span>
        <span className="shrink-0 text-[9px] font-normal text-brand-muted">{isSpot?"Spot":"Perp"}</span>
      </button>
      <button type="button" title="Open order form for this market" aria-expanded={tradeOpen}
        onClick={()=>setTradeOpen(x=>!x)}
        className="ml-auto shrink-0 rounded border border-brand-border px-1.5 py-1 text-[10px] text-brand-sub">Trade ▾</button>
      <button type="button" title={focused?"Restore all charts":"Maximize this chart"} aria-label={focused?"Restore all charts":`Maximize chart ${index+1}`}
        onClick={onFocus} className="shrink-0 rounded border border-brand-border p-1.5 text-brand-sub hover:text-brand-text">
        {focused?<Minimize2 size={14}/>:<Maximize2 size={14}/>}
      </button>
    </div>
    {tradeOpen&&token&&<div className="flex items-center justify-between gap-2 border-b border-brand-border bg-brand-surface px-2 py-1.5 text-xs">
      <span className="text-brand-muted">Open existing order form</span>
      <div className="flex gap-1">
        <button type="button" className="rounded border border-brand-profit/50 px-2 py-1 font-semibold text-brand-profit"
          onClick={()=>{setTradeOpen(false);onPrepareOrder("BUY",token,isSpot?"spot":"perp")}}>{isSpot?"Buy":"Long"}</button>
        <button type="button" className="rounded border border-brand-loss/50 px-2 py-1 font-semibold text-brand-loss"
          onClick={()=>{setTradeOpen(false);onPrepareOrder("SELL",token,isSpot?"spot":"perp")}}>{isSpot?"Sell":"Short"}</button>
      </div>
    </div>}
    {!valid?<div className="flex min-h-[240px] items-center justify-center p-4 text-center text-xs text-brand-muted">
      {isSpot&&spotQuery.isPending?"Loading exact Spot market…":isSpot&&spotQuery.isError?"Spot market not available; choose another listed market.":"This market has no verified chart feed; choose another market."}
    </div>:engine==="vibe"?<React.Suspense fallback={<div className="flex items-center justify-center text-xs text-brand-muted" style={{height}}>Loading Advanced chart…</div>}>
      <AdvancedPane key={marketCoin+":"+index} marketCoin={marketCoin} symbol={symbolLabel} slot={index} height={height} referencePrice={nativePrice}
        lines={lines} selected={true} onSelect={noop} onReady={noop} onChooseMarket={onPicker} showScaleButton={false} onUnavailable={unavailable}/>
    </React.Suspense>:<TVChart key={marketCoin+":"+index} symbol={slot.symbol} marketCoin={marketCoin}
      isSpot={isSpot} currentPrice={nativePrice}
      high24h={activeMarket&&sameSpot?token?.high24h??null:null}
      low24h={activeMarket&&sameSpot?token?.low24h??null:null}
      volume24h={activeMarket&&sameSpot?token?.volume24h??null:null}
      fundingRate={!isSpot&&activeMarket?token?.fundingRate??null:null}
      openInterest={!isSpot&&activeMarket?token?.openInterest??null:null}
      change24h={activeMarket&&sameSpot?token?.change24h??null:null}
      priceLines={lines.filter(l=>l.kind!=="entry"&&l.kind!=="liq")}
      tradeHistory={originalHistory}
    />}
    {matched&&<div className="flex items-center gap-2 overflow-hidden border-t border-brand-border bg-brand-surface px-2 py-1 text-[10px] text-brand-sub">
      <span className={matched.type==="LONG"?"text-brand-profit":"text-brand-loss"}>{matched.type}</span>
      <span className="truncate">Size {matched.size} · Entry {matched.metricAvailability?.entry===false?"—":matched.entryPrice}</span>
      <button type="button" title="Review position close" onClick={()=>onClosePosition(matched)} className="ml-auto shrink-0 rounded border border-brand-loss/50 px-2 py-0.5 text-brand-loss">Close…</button>
    </div>}
    <div className="relative flex h-[31px] items-center border-t border-brand-border bg-brand-surface px-1 text-[10px] text-brand-muted">
      <span className="max-w-[calc(100%-142px)] truncate">{engine==="vibe"?"Advanced":"Original"} · {symbolLabel}</span>
      {slot.engine==="vibe"&&!advancedReady&&<span className="ml-1 text-brand-loss">Feed unavailable</span>}
      <ChartModeToggle active={engine} advancedAvailable={advancedReady} onChange={next=>onSlotChange({engine:next})}/>
    </div>
  </section>;
}

export default function ChartMultiWorkspace({
  tokens,selectedSymbol,initialMode="perp",positions,orders,tradeHistory,
  onPrepareOrder,onClosePosition,
}:{
  tokens:TokenMetadata[];selectedSymbol:string;initialMode?:MarketMode;positions:Position[];orders:OpenOrder[];
  tradeHistory:TradeHistoryItem[];
  onPrepareOrder:(side:"BUY"|"SELL",token:TokenMetadata,mode:MarketMode)=>void;
  onClosePosition:(position:Position)=>void;
}){
  const [count,setCount]=useState(readLayout);
  const [layoutOpen,setLayoutOpen]=useState(false);
  const layoutRef=useRef<HTMLDivElement|null>(null);
  useEffect(()=>{
    if(!layoutOpen)return;
    const outside=(event:PointerEvent)=>{
      if(!layoutRef.current?.contains(event.target as Node))setLayoutOpen(false);
    };
    const escape=(event:KeyboardEvent)=>{
      if(event.key==="Escape"){setLayoutOpen(false);layoutRef.current?.querySelector<HTMLButtonElement>("#chart-workspace-count")?.focus()}
    };
    document.addEventListener("pointerdown",outside);
    document.addEventListener("keydown",escape);
    return()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("keydown",escape);
    };
  },[layoutOpen]);
  const [slots,setSlots]=useState<Slot[]>(()=>readSlots(selectedSymbol,initialMode));
  const [focus,setFocus]=useState<number|null>(null);
  const [picker,setPicker]=useState<number|null>(null);
  const [height,setHeight]=useState(()=>{
    const preferred=typeof window!=="undefined"&&window.innerWidth<640?460:440;
    try{
      const raw=localStorage.getItem(HEIGHT_KEY);
      const n=raw===null?NaN:Number(raw);
      // The old 280px default left only ~188px for candles after toolbars.
      // Upgrade that historical default once. Future deliberate user resizing
      // is preserved without being silently reset on every visit.
      if(!localStorage.getItem(HEIGHT_RESTORE_KEY)){
        localStorage.setItem(HEIGHT_RESTORE_KEY,"1");
        if(!Number.isFinite(n)||n<=320){
          localStorage.setItem(HEIGHT_KEY,String(preferred));
          return preferred;
        }
      }
      return Number.isFinite(n)&&n>=320&&n<=800?n:preferred;
    }catch{return preferred}
  });
  const drag=useRef<{y:number;h:number}|null>(null);
  const [resizing,setResizing]=useState(false);
  useEffect(()=>{
    try{localStorage.setItem(LAYOUT_KEY,String(count));localStorage.setItem(SLOTS_KEY,JSON.stringify(slots))}catch{}
  },[slots,count]);
  // Global market changes reset only the first pane if it still follows
  // its previous global selection. Other panes retain independent markets.
  const prevGlobal=useRef(selectedSymbol);
  useEffect(()=>{
    if(prevGlobal.current!==selectedSymbol){
      const prior=prevGlobal.current;prevGlobal.current=selectedSymbol;
      setSlots(s=>s.map((slot,i)=>(slot.symbol===prior&&(i===0||prior===""))?
        {...slot,symbol:selectedSymbol,mode:initialMode}:slot));
    }
  },[selectedSymbol,initialMode]);
  const patchSlot=(index:number,changes:Partial<Slot>)=>setSlots(prev=>prev.map((s,i)=>i===index?{...s,...changes}:s));
  const changeHeight=(newH:number)=>{
    const next=Math.max(240,Math.min(800,Math.round(newH)));setHeight(next);
    try{localStorage.setItem(HEIGHT_KEY,String(next))}catch{}
  };
  const globalFocus=focus!==null;
  return <div className="w-full min-w-0 bg-brand-bg text-brand-text" data-testid="chart-multi-workspace">
    <div className="flex min-h-[35px] items-center gap-2 border-b border-brand-border bg-brand-surface px-2 text-xs">
      <span className="text-brand-sub">Charts</span>
      <div ref={layoutRef} className="relative">
        <button type="button" id="chart-workspace-count" aria-label="Number of charts"
          aria-haspopup="menu" aria-expanded={layoutOpen}
          onClick={()=>setLayoutOpen(v=>!v)}
          className="flex min-w-[58px] items-center justify-between gap-2 rounded-lg border border-brand-border bg-brand-card px-2 py-1.5 font-semibold text-brand-text shadow-sm hover:bg-brand-overlay-normal">
          {count} <ChevronDown size={14} className={layoutOpen?"rotate-180 transition-transform":"transition-transform"}/>
        </button>
        {layoutOpen&&<div role="menu" aria-label="Chart layout" className="absolute left-0 top-[calc(100%+7px)] z-[90] w-[192px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-brand-border bg-brand-card p-1.5 text-brand-text shadow-xl">
          <div className="border-b border-brand-border px-2 py-1.5 text-[11px] font-semibold text-brand-sub">CHART LAYOUT</div>
          {[1,2,3,4].map(n=><button key={n} type="button" role="menuitemradio" aria-checked={count===n}
            onClick={()=>{setCount(n);setFocus(null);setLayoutOpen(false)}}
            className={`flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-xs hover:bg-brand-overlay-normal ${count===n?"bg-brand-overlay-active text-brand-primary":"text-brand-text"}`}>
            <span aria-hidden="true" className={`grid h-[27px] w-[34px] shrink-0 gap-[2px] rounded border border-brand-border p-[3px] ${n>1?"grid-cols-2":"grid-cols-1"}`}>
              {Array.from({length:n},(_,i)=><span key={i} className="rounded-[2px] border border-current/40 bg-brand-overlay-normal"/>)}
            </span>
            <span className="flex-1">{n} {n===1?"Chart":"Charts"}</span>
            {count===n&&<Check size={15} className="shrink-0"/>}
          </button>)}
        </div>}
      </div>
      <span className="ml-auto truncate text-[10px] text-brand-muted">{globalFocus?"Focus view · restore to show all":"Independent markets · drawings · engines"}</span>
    </div>
    <div className={`grid min-w-0 gap-1 p-1 ${count>1&&!globalFocus?"grid-cols-1 md:grid-cols-2":"grid-cols-1"}`}>
      {slots.slice(0,count).map((slot,index)=><div key={index} className={`min-w-0 ${globalFocus&&index!==focus?"hidden":""}`}>
        <MarketChartSlot slot={slot} index={index} tokens={tokens} selectedSymbol={selectedSymbol}
          positions={positions} orders={orders} tradeHistory={tradeHistory} height={globalFocus&&focus===index?Math.max(560,height):count>1?Math.min(height,380):height}
          focused={focus===index} onFocus={()=>setFocus(focus===index?null:index)} onPicker={()=>setPicker(index)}
          onSlotChange={changes=>patchSlot(index,changes)}
          onPrepareOrder={onPrepareOrder} onClosePosition={onClosePosition}/>
      </div>)}
    </div>
    <div className="hidedex-vibe-resize" role="separator" aria-label="Drag to resize chart height" aria-orientation="horizontal" tabIndex={0}
      onPointerDown={e=>{if((e.target as HTMLElement).closest("button"))return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);drag.current={y:e.clientY,h:height};setResizing(true)}}
      onPointerMove={e=>{if(drag.current)changeHeight(drag.current.h+e.clientY-drag.current.y)}}
      onPointerUp={e=>{drag.current=null;setResizing(false);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}}
      onPointerCancel={()=>{drag.current=null;setResizing(false)}}
      onKeyDown={e=>{if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();changeHeight(height+(e.key==="ArrowDown"?20:-20))}}}>
      <div className="absolute left-1 flex items-center gap-1">
        <button type="button" aria-label="Decrease chart height" onClick={()=>changeHeight(height-40)}
          className="rounded border border-brand-border px-2 py-0.5 text-brand-text">−</button>
        <button type="button" aria-label="Increase chart height" onClick={()=>changeHeight(height+40)}
          className="rounded border border-brand-border px-2 py-0.5 text-brand-text">+</button>
      </div>
      <span>▲</span><span className="grip"/><span>▼</span>
      <span className="hidden sm:inline">{resizing?height+"px":"Drag height"}</span>
    </div>
    {picker!==null&&<MarketSelector
      tokens={tokens} selectedSymbol={slots[picker].symbol} initialCategory={slots[picker].mode==="spot"?"spot":"perps"}
      onClose={()=>setPicker(null)}
      onSelectToken={(symbol,mode)=>{const tok=tokens.find(t=>t.symbol===symbol);if(!tok)return;patchSlot(picker,{symbol,mode:tok.isSpotOnly?"spot":mode});setPicker(null)}}/>}
  </div>;
}
