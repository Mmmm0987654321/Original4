import React,{useCallback,useEffect,useMemo,useRef,useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {Maximize2,Minimize2,Search,ChevronDown,Check,X,Plus} from "lucide-react";
import type {TokenMetadata,Position,OpenOrder,TradeHistoryItem} from "../../types";
import {getSpotAssetData} from "../../lib/hyperliquid";
import {buildChartLines,type ChartPriceLine} from "../../lib/chartLines";
import {belongsToPerpMarket} from "../../lib/chartPositionMatching";
import ChartPositionHud,{type ChartLineAction} from "./ChartPositionHud";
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
const VISIBLE_KEY="hidedex_chart_visible_slots_v1";
const HEIGHT_KEY="hidedex_chart_workspace_height_v4";
const MIN_CHART_HEIGHT=240;
const validCoin=(coin:string)=>/^[A-Za-z0-9:_-]{1,80}$/.test(coin)||/^@[0-9]{1,6}$/.test(coin)||coin==="PURR/USDC";
function readLayout(){
  try{const n=Number(localStorage.getItem(LAYOUT_KEY));return n>=1&&n<=4?Math.trunc(n):1}catch{return 1}
}
function readVisibleSlots():number[]{
  try{
    const stored=JSON.parse(localStorage.getItem(VISIBLE_KEY)||"null");
    if(Array.isArray(stored)){
      const valid=stored.filter((id):id is number=>Number.isInteger(id)&&id>=0&&id<4);
      // Keep the actual visible chart identities, including when #1 was
      // closed. Do not silently reinsert slot 0 after a reload.
      const unique=Array.from(new Set(valid));
      if(unique.length)return unique.slice(0,4);
    }
  }catch{}
  return Array.from({length:readLayout()},(_,i)=>i);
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
  slot,index,displayIndex,tokens,selectedSymbol,positions,orders,tradeHistory,
  height,focused,onFocus,onClose,onSlotChange,onPicker,layoutControl,onClosePosition,
  onPrepareOrder,onSavePositionTpSl,onCancelOrder,onModifyOrder,
}:{
  slot:Slot;index:number;displayIndex:number;tokens:TokenMetadata[];selectedSymbol:string;
  positions:Position[];orders:OpenOrder[];tradeHistory:TradeHistoryItem[];
  height:number;focused:boolean;onFocus:()=>void;onClose?:()=>void;onSlotChange:(s:Partial<Slot>)=>void;
  onPicker:()=>void;layoutControl?:React.ReactNode;
  onClosePosition:(position:Position)=>void;
  onPrepareOrder:(side:"BUY"|"SELL",token:TokenMetadata,mode:MarketMode)=>void;
  onSavePositionTpSl?:(position:Position,tp:number|null,sl:number|null)=>Promise<void>|void;
  onCancelOrder?:(id:string)=>Promise<void>|void;
  onModifyOrder?:(id:string,price:number,size:number)=>Promise<void>|void;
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
  const [fitPositionNonce,setFitPositionNonce]=useState(0);
  const [tradeMenu,setTradeMenu]=useState(false);
  const [lineAction,setLineAction]=useState<ChartLineAction|null>(null);
  const lineActionCounter=useRef(0);
  // Spot and perpetuals must never show the other's price. The spot context
  // comes from the exact spot instrument resolved above, not perp token.price.
  const rawPrice=isSpot?(spotQuery.data?.midPx??spotQuery.data?.markPx):token?.price;
  const nativePrice=typeof rawPrice==="number"&&Number.isFinite(rawPrice)&&rawPrice>0?rawPrice:null;
  const advancedReady=valid&&failedCoin!==marketCoin;
  const engine:Engine=slot.engine==="vibe"&&advancedReady?"vibe":"original";
  const symbolLabel=token?.displayBaseAsset||norm(token?.name||slot.symbol)||slot.symbol;
  // Use the same raw Perp instrument identity for position cards AND
  // price lines. Never match a different HIP-3 dex by display ticker.
  const displayMarketSymbol=token?.symbol||slot.symbol;
  const matched=useMemo(()=>isSpot?undefined:positions.find(p=>
    p.status!=="CLOSED"&&Number(p.size)>0&&
    belongsToPerpMarket(p,marketCoin,displayMarketSymbol)
  ),[isSpot,positions,marketCoin,displayMarketSymbol]);
  const matchedOrders=useMemo(()=>isSpot?[]:orders.filter(o=>
    (o.status==="OPEN"||o.status==="PARTIAL")&&
    belongsToPerpMarket(o,marketCoin,displayMarketSymbol)
  ),[isSpot,orders,marketCoin,displayMarketSymbol]);
  const onChartLineAction=useCallback((kind:ChartLineAction["kind"],lineId:string,price:number,isDrag=false,levels?:{tp:number;sl:number})=>{
    setLineAction({kind,lineId,price,isDrag,...levels,nonce:++lineActionCounter.current});
  },[]);
  const lines=useMemo(()=>{
    if(!marketCoin||isSpot)return [];
    // Canonicalize only legacy records lacking a sourceCoin so chartLines'
    // original strict raw-coin matcher can still find them. With a real
    // sourceCoin, HIP-3 prefixes must match exactly.
    const matchingPositions=matched
      ?[{...matched,sourceCoin:marketCoin}]:[];
    const matchingOrders=matchedOrders.map(o=>({...o,sourceCoin:marketCoin}));
    const result=buildChartLines({
      coin:marketCoin,
      positions:matchingPositions,
      orders:matchingOrders,
      mark:nativePrice,
    }).filter(l=>
      // Liquidation remains available in the lower Positions section.
      // Do not crowd the candle chart with a floating "Liq" label.
      l.kind!=="liq"&&
      !(l.kind==="entry"&&matched?.metricAvailability?.entry===false)
    );
    // Some venues return TP/SL on the position itself rather than a
    // separate order; do not duplicate a line if a live order supplied it.
    if(matched){
      for(const [kind,raw,color] of [
        ["tp",matched.tpPrice,"#77c7af"],
        ["sl",matched.slPrice,"#ff9c9c"],
      ] as const){
        const price=Number(raw);
        if(Number.isFinite(price)&&price>0&&!result.some(line=>line.kind===kind)){
          result.push({id:"position-"+kind,kind,price,
            label:(kind==="tp"?"TP ":"SL ")+price.toLocaleString("en-US",{maximumFractionDigits:6}),
            color,dashed:true} satisfies ChartPriceLine);
        }
      }
    }
    return result;
  },[marketCoin,isSpot,matched,matchedOrders,nativePrice]);
  const activeMarket=slot.symbol===selectedSymbol;
  const sameSpot=isSpot===(token?.isSpotOnly===true);
  const originalHistory=activeMarket&&sameSpot?tradeHistory:[];
  const unavailable=useCallback(()=>setFailedCoin(marketCoin),[marketCoin]);
  const noop=useCallback(()=>{},[]);
  return <section className="relative min-w-0 overflow-visible border border-brand-border bg-brand-bg" data-chart-slot={displayIndex+1} data-chart-slot-id={index} data-chart-symbol={slot.symbol}>
    <div className="relative z-[60] flex h-[38px] w-full min-w-0 items-center gap-1 border-b border-brand-border bg-brand-surface px-1">
      <button type="button" aria-label={`Choose market for chart ${displayIndex+1}`} onClick={onPicker}
        className="flex min-w-0 max-w-[27%] shrink items-center gap-1 rounded border border-brand-border px-1 py-1 text-[11px] font-semibold text-brand-text hover:bg-brand-overlay-normal">
        <Search size={12} className="shrink-0"/><span className="min-w-0 truncate">{symbolLabel}</span>
        <span className="shrink-0 text-[9px] font-normal text-brand-muted">{isSpot?"Spot":"Perp"}</span>
      </button>
      {onClose&&<button type="button" aria-label={`Close chart ${displayIndex+1}`}
        title="Close this chart" data-close-slot-id={index}
        onPointerDown={event=>event.stopPropagation()}
        onClick={event=>{
          event.preventDefault();
          event.stopPropagation();
          // The chart slot ID, not its visual grid position, owns the close.
          const actual=event.currentTarget.closest<HTMLElement>("[data-chart-slot-id]");
          if(actual?.dataset.chartSlotId!==String(index))return;
          onClose();
        }}
        className="relative z-[70] flex h-7 w-7 shrink-0 items-center justify-center rounded border border-brand-border text-brand-sub transition-colors hover:border-brand-loss/60 hover:bg-brand-loss/10 hover:text-brand-loss focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary">
        <X size={15} strokeWidth={2}/>
      </button>}
      {layoutControl}
      <div className="relative z-[95] shrink-0">
        <button type="button" aria-label="Trade from this chart" aria-expanded={tradeMenu}
          disabled={!token||!valid} onClick={()=>setTradeMenu(v=>!v)}
          title="Prepare a Buy or Sell order for this exact market"
          className="flex h-7 w-7 items-center justify-center rounded border border-brand-border text-brand-text disabled:opacity-40">
          <Plus size={15}/>
        </button>
        {tradeMenu&&token&&<div className="absolute left-0 top-[calc(100%+5px)] z-[100] min-w-[126px] rounded-lg border border-brand-border bg-brand-card p-1 shadow-xl">
          {(["BUY","SELL"] as const).map(side=><button type="button" key={side}
            className={`block w-full rounded px-2 py-2 text-left text-[11px] font-bold hover:bg-brand-overlay-normal ${side==="BUY"?"text-brand-profit":"text-brand-loss"}`}
            onClick={()=>{setTradeMenu(false);onPrepareOrder(side,token,isSpot?"spot":"perp")}}>
            {side==="BUY"?(isSpot?"Buy":"Buy / Long"):(isSpot?"Sell":"Sell / Short")}
          </button>)}
          <span className="block border-t border-brand-border px-2 py-1 text-[9px] text-brand-sub">Opens existing order form</span>
        </div>}
      </div>
      <div className="ml-auto shrink-0">
        <ChartModeToggle inline active={engine} advancedAvailable={advancedReady} onChange={next=>onSlotChange({engine:next})}/>
      </div>
      <button type="button" title={focused?"Restore all charts":"Maximize this chart"} aria-label={focused?"Restore all charts":`Maximize chart ${displayIndex+1}`}
        onClick={onFocus} className="shrink-0 rounded border border-brand-border p-1.5 text-brand-sub hover:text-brand-text">
        {focused?<Minimize2 size={14}/>:<Maximize2 size={14}/>}
      </button>
    </div>
    {/* Exactly one chart viewport. The position is painted at its real
        price level inside the engine, not in a row above the timeframe. */}
    <div className="relative isolate min-w-0" data-testid="chart-price-position-viewport">
    {!valid?<div className="flex min-h-[240px] items-center justify-center p-4 text-center text-xs text-brand-muted">
      {isSpot&&spotQuery.isPending?"Loading exact Spot market…":isSpot&&spotQuery.isError?"Spot market not available; choose another listed market.":"This market has no verified chart feed; choose another market."}
    </div>:engine==="vibe"?<React.Suspense fallback={<div className="flex items-center justify-center text-xs text-brand-muted" style={{height}}>Loading Advanced chart…</div>}>
      <AdvancedPane key={marketCoin+":"+index} marketCoin={marketCoin} symbol={symbolLabel} slot={index} height={height} referencePrice={nativePrice}
        lines={lines} position={matched??null} onLineAction={onChartLineAction}
        fitPositionNonce={fitPositionNonce} selected={true} onSelect={noop} onReady={noop} onChooseMarket={onPicker} showScaleButton={false} onUnavailable={unavailable}/>
    </React.Suspense>:<TVChart key={marketCoin+":"+index} symbol={slot.symbol} marketCoin={marketCoin}
      isSpot={isSpot} currentPrice={nativePrice}
      high24h={activeMarket&&sameSpot?token?.high24h??null:null}
      low24h={activeMarket&&sameSpot?token?.low24h??null:null}
      volume24h={activeMarket&&sameSpot?token?.volume24h??null:null}
      fundingRate={!isSpot&&activeMarket?token?.fundingRate??null:null}
      openInterest={!isSpot&&activeMarket?token?.openInterest??null:null}
      change24h={activeMarket&&sameSpot?token?.change24h??null:null}
      controlledHeight={height}
      priceLines={lines} onLineAction={onChartLineAction}
      forceShowPositionLines={lines.length>0}
      tradeHistory={originalHistory}
    />}
    <ChartPositionHud position={matched??null} positionSymbol={symbolLabel}
      orders={matchedOrders} onReviewClose={onClosePosition}
      onFitPosition={engine==="vibe"&&matched?()=>setFitPositionNonce(n=>n+1):undefined}
      onSavePositionTpSl={onSavePositionTpSl} onCancelOrder={onCancelOrder} onModifyOrder={onModifyOrder}
      requestedLineAction={lineAction}/>
    </div>
  </section>;
}
// Keep untouched chart panes from re-rendering when the chart-count dropdown
// or another pane's local controls change.
const MemoMarketChartSlot=React.memo(MarketChartSlot);

export default function ChartMultiWorkspace({
  tokens,selectedSymbol,initialMode="perp",positions,orders,tradeHistory,
  onClosePosition,onPrepareOrder,onSavePositionTpSl,onCancelOrder,onModifyOrder,
}:{
  tokens:TokenMetadata[];selectedSymbol:string;initialMode?:MarketMode;positions:Position[];orders:OpenOrder[];
  tradeHistory:TradeHistoryItem[];
  onPrepareOrder:(side:"BUY"|"SELL",token:TokenMetadata,mode:MarketMode)=>void;
  onClosePosition:(position:Position)=>void;
  onSavePositionTpSl?:(position:Position,tp:number|null,sl:number|null)=>Promise<void>|void;
  onCancelOrder?:(id:string)=>Promise<void>|void;
  onModifyOrder?:(id:string,price:number,size:number)=>Promise<void>|void;
}){
  // Visible IDs are stable chart identities, not their current grid positions.
  // Removing chart #2 must never reassign #3's saved coin, drawing storage, or
  // Advanced/Original engine to a different chart.
  const [visibleSlotIds,setVisibleSlotIds]=useState<number[]>(readVisibleSlots);
  const count=visibleSlotIds.length;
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
  const [slots,setSlots]=useState<Slot[]>(()=>{
    const saved=readSlots(selectedSymbol,initialMode);
    const visible=readVisibleSlots();
    // A one-chart workspace follows the actual page's current market/mode
    // on mount. Previously an old saved Spot mode silently suppressed
    // active Perp position overlays until users changed coins manually.
    // Preserve distinct per-chart preferences in 2–4 chart layouts.
    if(visible.length===1&&selectedSymbol){
      const first=visible[0];
      saved[first]={...saved[first],symbol:selectedSymbol,mode:initialMode};
    }
    return saved;
  });
  const [focus,setFocus]=useState<number|null>(null);
  const [picker,setPicker]=useState<number|null>(null);
  // Minimum chart height is the default for this workspace only. Adjustments
  // are saved on this browser, independently of the legacy TVChart settings.
  const [height,setHeight]=useState(()=>{
    try{
      const saved=localStorage.getItem(HEIGHT_KEY);
      const n=saved===null?NaN:Number(saved);
      return Number.isFinite(n)&&n>=MIN_CHART_HEIGHT&&n<=800?n:MIN_CHART_HEIGHT;
    }catch{return MIN_CHART_HEIGHT}
  });
  const drag=useRef<{y:number;h:number}|null>(null);
  const resizeFrame=useRef<number|null>(null);
  const queuedHeight=useRef<number|null>(null);
  const lastResizePaint=useRef(0);
  const [resizing,setResizing]=useState(false);
  useEffect(()=>()=>{if(resizeFrame.current!==null)cancelAnimationFrame(resizeFrame.current)},[]);
  useEffect(()=>{
    try{
      localStorage.setItem(LAYOUT_KEY,String(count));
      localStorage.setItem(SLOTS_KEY,JSON.stringify(slots));
      localStorage.setItem(VISIBLE_KEY,JSON.stringify(visibleSlotIds));
    }catch{}
  },[slots,count,visibleSlotIds]);
  // Global HideDex market selector synchronizes ALL visible charts. Each
  // chart's own search button below only edits its own stable slot ID.
  const prevGlobal=useRef({symbol:selectedSymbol,mode:initialMode});
  useEffect(()=>{
    const prior=prevGlobal.current;
    if(prior.symbol===selectedSymbol && prior.mode===initialMode)return;
    prevGlobal.current={symbol:selectedSymbol,mode:initialMode};
    if(!selectedSymbol)return;
    setSlots(current=>current.map(slot=>
      slot.symbol===selectedSymbol && slot.mode===initialMode
        ? slot : {...slot,symbol:selectedSymbol,mode:initialMode}
    ));
    setPicker(null);
  },[selectedSymbol,initialMode]);
  const patchSlot=(index:number,changes:Partial<Slot>)=>setSlots(prev=>prev.map((s,i)=>i===index?{...s,...changes}:s));
  const chooseCount=(nextCount:number)=>{
    const target=Math.max(1,Math.min(4,nextCount));
    setVisibleSlotIds(previous=>{
      if(previous.length>=target)return previous.slice(0,target);
      const next=[...previous];
      for(let id=0;id<4&&next.length<target;id++)if(!next.includes(id))next.push(id);
      return next;
    });
    setFocus(null);
    setLayoutOpen(false);
  };
  const changeHeight=(newH:number,persist=true)=>{
    const next=Math.max(MIN_CHART_HEIGHT,Math.min(800,Math.round(newH)));
    setHeight(previous=>previous===next?previous:next);
    if(persist)try{localStorage.setItem(HEIGHT_KEY,String(next))}catch{}
  };
  const queueDragHeight=(newH:number)=>{
    queuedHeight.current=Math.max(MIN_CHART_HEIGHT,Math.min(800,Math.round(newH)));
    if(resizeFrame.current!==null)return;
    resizeFrame.current=requestAnimationFrame(now=>{
      resizeFrame.current=null;
      // Four live charts resize together. Cap React canvas-layout updates
      // to ~25fps while dragging instead of one per pointermove event.
      if(now-lastResizePaint.current<40)return;
      lastResizePaint.current=now;
      if(queuedHeight.current!==null)changeHeight(queuedHeight.current,false);
    });
  };
  const finishHeightDrag=()=>{
    if(resizeFrame.current!==null){cancelAnimationFrame(resizeFrame.current);resizeFrame.current=null}
    if(queuedHeight.current!==null)changeHeight(queuedHeight.current,true);
    queuedHeight.current=null;
    drag.current=null;
    setResizing(false);
  };
  // These handlers keep stable identities across layout menu toggles.
  // Their state updates are functional, so they never capture stale focus
  // or market selections while each chart retains independent state.
  const slotActions=useMemo(()=>Array.from({length:4},(_,slotId)=>({
    onFocus:()=>setFocus(current=>current===slotId?null:slotId),
    onPicker:()=>setPicker(slotId),
    onClose:()=>{
      setVisibleSlotIds(current=>{
        // Never close a different chart or remove the final chart.
        if(!current.includes(slotId)||current.length<=1)return current;
        return current.filter(id=>id!==slotId);
      });
      setFocus(current=>current===slotId?null:current);
      setPicker(current=>current===slotId?null:current);
      setLayoutOpen(false);
    },
    onSlotChange:(changes:Partial<Slot>)=>
      setSlots(current=>current.map((item,i)=>i===slotId?{...item,...changes}:item)),
  })),[]);
  const globalFocus=focus!==null;
  const layoutControl=<div ref={layoutRef} className="relative z-[90] flex shrink-0 items-center">
    <button type="button" id="chart-workspace-count" aria-label={`Charts: ${count} open. Change chart layout`}
      aria-haspopup="menu" aria-expanded={layoutOpen}
      onClick={()=>setLayoutOpen(v=>!v)}
      className="flex h-7 min-w-0 shrink-0 items-center gap-1 whitespace-nowrap rounded border border-brand-border bg-brand-card px-1.5 text-[10px] font-semibold text-brand-text hover:bg-brand-overlay-normal"
      title="Choose 1, 2, 3 or 4 charts">
      <span>Charts</span><span className="tabular-nums">{count}</span>
      <ChevronDown size={11} className={layoutOpen?"rotate-180 transition-transform":"transition-transform"}/>
    </button>
    {layoutOpen&&<div role="menu" aria-label="Chart layout"
      className="absolute left-0 top-[calc(100%+7px)] z-[100] w-[192px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-brand-border bg-brand-card p-1.5 text-brand-text shadow-xl">
      <div className="border-b border-brand-border px-2 py-1.5 text-[11px] font-semibold text-brand-sub">CHART LAYOUT</div>
      {[1,2,3,4].map(n=><button key={n} type="button" role="menuitemradio" aria-checked={count===n}
        onClick={()=>chooseCount(n)}
        className={`flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-xs hover:bg-brand-overlay-normal ${count===n?"bg-brand-overlay-active text-brand-primary":"text-brand-text"}`}>
        <span aria-hidden="true" className={`grid h-[27px] w-[34px] shrink-0 gap-[2px] rounded border border-brand-border p-[3px] ${n>1?"grid-cols-2":"grid-cols-1"}`}>
          {Array.from({length:n},(_,i)=><span key={i} className="rounded-[2px] border border-current/40 bg-brand-overlay-normal"/>)}
        </span>
        <span className="flex-1">{n} {n===1?"Chart":"Charts"}</span>
        {count===n&&<Check size={15} className="shrink-0"/>}
      </button>)}
    </div>}
  </div>;
  return <div className="w-full min-w-0 bg-brand-bg text-brand-text" data-testid="chart-multi-workspace">
    <div className={`grid min-w-0 gap-1 p-1 ${count>1&&!globalFocus?"grid-cols-1 md:grid-cols-2":"grid-cols-1"}`}>
      {visibleSlotIds.map((slotId,displayIndex)=><div key={slotId} className={`min-w-0 ${globalFocus&&slotId!==focus?"hidden":""}`}>
        <MemoMarketChartSlot slot={slots[slotId]} index={slotId} displayIndex={displayIndex} tokens={tokens} selectedSymbol={selectedSymbol}
          positions={positions} orders={orders} tradeHistory={tradeHistory}
          height={globalFocus&&focus===slotId?Math.max(560,height):height}
          focused={focus===slotId} onFocus={slotActions[slotId].onFocus} onPicker={slotActions[slotId].onPicker}
          onClose={count>1?slotActions[slotId].onClose:undefined}
          layoutControl={displayIndex===0?layoutControl:undefined}
          onSlotChange={slotActions[slotId].onSlotChange}
          onClosePosition={onClosePosition} onPrepareOrder={onPrepareOrder}
          onSavePositionTpSl={onSavePositionTpSl} onCancelOrder={onCancelOrder}
          onModifyOrder={onModifyOrder}/>
      </div>)}
    </div>
    <div className="hidedex-vibe-resize" role="separator" aria-label="Drag to resize chart height" aria-orientation="horizontal" tabIndex={0}
      onPointerDown={e=>{if((e.target as HTMLElement).closest("button"))return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);drag.current={y:e.clientY,h:height};setResizing(true)}}
      onPointerMove={e=>{if(drag.current)queueDragHeight(drag.current.h+e.clientY-drag.current.y)}}
      onPointerUp={e=>{finishHeightDrag();if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}}
      onPointerCancel={finishHeightDrag}
      onKeyDown={e=>{if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();changeHeight(height+(e.key==="ArrowDown"?20:-20))}}}>
      <span>▲</span><span className="grip"/><span>▼</span>
      <span className="hidden sm:inline">{resizing?height+"px":"Drag height"}</span>
    </div>
    {picker!==null&&<MarketSelector
      tokens={tokens} selectedSymbol={slots[picker].symbol} initialCategory={slots[picker].mode==="spot"?"spot":"perps"}
      onClose={()=>setPicker(null)}
      onSelectToken={(symbol,mode)=>{const tok=tokens.find(t=>t.symbol===symbol);if(!tok)return;patchSlot(picker,{symbol,mode:tok.isSpotOnly?"spot":mode});setPicker(null)}}/>}
  </div>;
}
