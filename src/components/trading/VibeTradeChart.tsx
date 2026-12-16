/**
 * Optional VibeChart engine for HideDex's existing trading terminal.
 * Pure chart and UI: all order execution stays in the original order form
 * and ClosePositionModal, never inside the chart instance.
 */
import React,{useCallback,useEffect,useMemo,useRef,useState} from "react";
import {Chart,type SavedChart} from "vibechart";
import type {ChartPriceLine} from "../../lib/chartLines";
import type {Position} from "../../types";
import type {ChartLineAction} from "./ChartPositionHud";
import ChartRiskRewardOverlay,{type RiskRewardDraft,type RiskRewardLayout} from "./ChartRiskRewardOverlay";
import NativePositionDrawingPanel from "./NativePositionDrawingPanel";
import {VibeMarketDatafeed} from "../../lib/vibeMarketDatafeed";
import "./vibe-theme.css";

const VIBE_HEIGHT_KEY="user_chart_height";
const LAYOUT_KEY="hidedex_vibe_chart_layout";
const normalize=(s:string)=>s.replace(/^HIDEDEX:/i,"").toUpperCase();
function siteTheme(){
  const root=document.documentElement;
  const vars=getComputedStyle(root);
  const color=(name:string,fallback:string)=>vars.getPropertyValue(name).trim()||fallback;
  const light=root.classList.contains("light");
  return {
    mode:light?"light" as const:"dark" as const,
    background:color("--bg-main",light?"#ffffff":"#040812"),
    surface:color("--bg-secondary",light?"#F7F9FC":"#111827"),
    text:color("--text-primary",light?"#000000":"#ffffff"),
    muted:color("--text-muted",light?"#64748b":"#94a3b8"),
    border:color("--border-brand",light?"#d9e3ee":"#223247"),
    accent:color("--accent-primary",light?"#3B82F6":"#00E878"),
  };
}
function syncChartTheme(chart:Chart,precision:number){
  const theme=siteTheme();
  chart.setTheme(theme.mode);
  // Subtle grid lines keep the price action foreground readable while
  // preserving positional guidance in both dark and light themes.
  const gridColor=theme.mode==="light"?"rgba(100,116,139,0.12)":"rgba(148,163,184,0.09)";
  const axisText=theme.mode==="light"?"#334155":"#E2E8F0";
  chart.applyOptions({
    layout:{
      background:{type:"solid",color:theme.background},
      textColor:theme.text,
      paneSeparatorColor:theme.border,
      paneSeparatorHoverColor:theme.accent,
    },
    grid:{
      vertLines:{color:gridColor,visible:true},
      horzLines:{color:gridColor,visible:true},
    },
    leftPriceScale:{textColor:theme.muted,borderColor:theme.border},
    rightPriceScale:{textColor:axisText,borderColor:theme.border},
    timeScale:{textColor:theme.muted,borderColor:theme.border},
    watermark:{visible:false},
    symbol:{precision},
    volume:{upColor:"rgba(8,153,129,0.34)",downColor:"rgba(242,54,69,0.34)",overlay:true,scaleMargins:{top:0.83,bottom:0}},
  });
}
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
  marketKind?:"perp"|"spot";
};
type DrawLine={key:string;kind:ChartPriceLine["kind"];y:number;left:number;right:number;price:number;label:string;color:string;dashed:boolean;offscreen:"above"|"below"|null};
export function VibePane({
  marketCoin,symbol,slot,height,lines,position=null,referencePrice,onUnavailable,onReady,selected,onSelect,onChooseMarket,onLineAction,fitPositionNonce=0,showScaleButton=true,
}:{
  marketCoin:string;symbol:string;slot:number;height:number;lines:ChartPriceLine[];position?:Position|null;referencePrice?:number|null;
  onUnavailable:()=>void;onReady:()=>void;selected:boolean;onSelect:()=>void;onChooseMarket?:()=>void;
  onLineAction?:(kind:ChartLineAction["kind"],lineId:string,price:number,isDrag?:boolean,levels?:{tp:number;sl:number})=>void;
  fitPositionNonce?:number;
  showScaleButton?:boolean;
}){
  const mountRef=useRef<HTMLDivElement|null>(null);
  const chartRef=useRef<Chart|null>(null);
  const chooseMarketRef=useRef(onChooseMarket);
  chooseMarketRef.current=onChooseMarket;
  const [marks,setMarks]=useState<DrawLine[]>([]);
  const [riskDraft,setRiskDraft]=useState<RiskRewardDraft|null>(null);
  const positionRef=useRef(position);
  positionRef.current=position;
  const riskRef=useRef<RiskRewardDraft|null>(null);
  const riskScaleBefore=useRef<{min:number;max:number;auto:boolean}|null>(null);
  const [riskLayout,setRiskLayout]=useState<RiskRewardLayout|null>(null);
  const [autoScaleActive,setAutoScaleActive]=useState(true);
  const syncAutoScale=useCallback(()=>{
    try{
      const auto=chartRef.current?.priceScale("main","right").raw.options.autoScale;
      if(typeof auto==="boolean")setAutoScaleActive(old=>old===auto?old:auto);
    }catch{/* Scale not yet initialized during a market transition. */}
  },[]);
  const riskPanTimer=useRef<ReturnType<typeof setInterval>|null>(null);
  const riskPanAt=useRef<{kind:"tp"|"sl";y:number}|null>(null);
  const stopRiskPan=()=>{
    riskPanAt.current=null;
    if(riskPanTimer.current!==null){clearInterval(riskPanTimer.current);riskPanTimer.current=null}
  };
  const [nativePositionDetailsOpen,setNativePositionDetailsOpen]=useState(false);
  const [nativeDrawingId,setNativeDrawingId]=useState<string|null>(null);
  const [nativeDrawingRevision,setNativeDrawingRevision]=useState(0);
  // A native Long/Short drawing is independent from an actual open position.
  // Its text is readable when selected but must dismiss on request/outside tap.
  const hideNativePositionDetails=()=>{
    const chart=chartRef.current;
    if(!chart)return;
    const active=chart.drawings.selected;
    if(active?.type!=="long_position"&&active?.type!=="short_position")return;
    chart.drawings.select(null);
    chart.drawings.hovered=null;
    chart.requestRender("full");
    setNativePositionDetailsOpen(false);
    setNativeDrawingId(null);
    mountRef.current?.closest<HTMLElement>(".hidedex-vibe-host")
      ?.setAttribute("data-native-position-selected","false");
  };
  const openRiskReward=()=>{
    const chart=chartRef.current,p=position;
    const entry=Number(p?.entryPrice),mark=Number(p?.markPrice);
    if(!chart||!p||p.status==="CLOSED"||!(Number(p.size)>0)||
       p.metricAvailability?.entry===false||!Number.isFinite(entry)||entry<=0)return;
    const long=p.type==="LONG",live=Number.isFinite(mark)&&mark>0?mark:entry;
    const span=Math.max(entry*.027,Math.abs(entry-live)*.12);
    const defaultTp=long?entry+span:entry-span;
    const defaultSl=long?Math.min(entry-span,live-span*.5):Math.max(entry+span,live+span*.5);
    const priorTp=Number(p.tpPrice),priorSl=Number(p.slPrice);
    const tp=Number.isFinite(priorTp)&&priorTp>0&&(long?priorTp>Math.max(entry,live):priorTp<Math.min(entry,live))?priorTp:defaultTp;
    const sl=Number.isFinite(priorSl)&&priorSl>0&&(long?priorSl<Math.min(entry,live):priorSl>Math.max(entry,live))?priorSl:defaultSl;
    if(tp<=0||sl<=0)return;
    const next:RiskRewardDraft={positionId:p.id,entry,tp,sl,side:p.type};
    riskRef.current=next;setRiskDraft(next);
    try{
      const raw=chart.priceScale("main","right").raw,r=raw.priceRange();
      if(r){
        if(!riskScaleBefore.current){
          riskScaleBefore.current={min:r.min,max:r.max,auto:raw.options.autoScale};
        }
        // Starting a draft must not flatten the candle chart. The user may
        // explicitly Fit levels or drag at an edge to extend the price view.
        chart.requestRender("full");
      }
    }catch{/* No wallet operation or fake price coordinate. */}
  };
  const fitRiskReward=()=>{
    const draft=riskRef.current,chart=chartRef.current;
    if(!draft||!chart)return;
    try{
      const raw=chart.priceScale("main","right").raw;
      const view=raw.priceRange();
      const mark=Number(positionRef.current?.markPrice);
      const live=Number.isFinite(mark)&&mark>0?mark:draft.entry;
      // Keep real candles as well as the planned levels on the same axis.
      const low=Math.min(draft.entry,draft.tp,draft.sl,live,view?.min??live);
      const high=Math.max(draft.entry,draft.tp,draft.sl,live,view?.max??live);
      const pad=Math.max((high-low)*.12,draft.entry*.002);
      raw.setPriceRange({min:Math.max(.00000001,low-pad),max:high+pad},true);
      setAutoScaleActive(false);
      chart.requestRender("full");
      requestAnimationFrame(paint);
    }catch{/* This only adjusts the chart viewport; no orders are placed. */}
  };
  const cancelRiskReward=()=>{
    stopRiskPan();
    riskRef.current=null;setRiskDraft(null);setRiskLayout(null);
    const previous=riskScaleBefore.current;
    riskScaleBefore.current=null;
    if(!previous)return;
    try{
      const chart=chartRef.current;
      if(!chart)return;
      const raw=chart.priceScale("main","right").raw;
      raw.setPriceRange({min:previous.min,max:previous.max},true);
      raw.setAutoScale(previous.auto);
      setAutoScaleActive(previous.auto);
      chart.requestRender("full");
    }catch{/* Restoring an optional visual planning tool must not change trades. */}
  };
  const moveRiskHandle=(kind:"tp"|"sl",clientY:number)=>{
    const draft=riskRef.current,chart=chartRef.current;
    const pane=mountRef.current?.querySelector<HTMLElement>(".vc-pane");
    if(!draft||!chart||!pane)return;
    try{
      const rect=pane.getBoundingClientRect();
      const pointerY=clientY-rect.top;
      const raw=chart.priceScale("main","right").raw;
      if(pointerY<20||pointerY>rect.height-20){
        // Scroll the native price axis while a finger remains against an edge.
        // No order is ever sent from the drag or its auto-scroll timer.
        riskPanAt.current={kind,y:clientY};
        if(riskPanTimer.current===null){
          riskPanTimer.current=setInterval(()=>{
            const last=riskPanAt.current;
            if(last&&riskRef.current)moveRiskHandle(last.kind,last.y);
            else stopRiskPan();
          },120);
        }
        const range=raw.priceRange();
        if(range&&range.max>range.min){
          const shift=Math.max((range.max-range.min)*.065,draft.entry*.00025);
          if(pointerY<20)raw.setPriceRange({min:range.min,max:range.max+shift},true);
          else raw.setPriceRange({min:Math.max(.00000001,range.min-shift),max:range.max},true);
          chart.requestRender("full");
        }
      }else if(riskPanAt.current)stopRiskPan();
      const y=Math.max(4,Math.min(rect.height-4,pointerY));
      const px=raw.yToPrice(y);
      const mark=Number(position?.markPrice);
      const ref=Number.isFinite(mark)&&mark>0?mark:draft.entry;
      const epsilon=Math.max(draft.entry*.00005,.00000001);
      const upper=Math.max(draft.entry,ref)+epsilon,lower=Math.min(draft.entry,ref)-epsilon;
      const long=draft.side==="LONG";
      const valid=kind==="tp"?(long?px>upper:px<lower):(long?px<lower:px>upper);
      if(!Number.isFinite(px)||px<=0||!valid)return;
      const next={...draft,[kind]:Number(px.toPrecision(8))};
      riskRef.current=next;setRiskDraft(next);
    }catch{/* Invalid scale cannot submit an order. */}
  };
  const reviewRiskReward=()=>{
    const draft=riskRef.current;
    if(!draft||!position||position.id!==draft.positionId)return;
    onLineAction?.("bracket","entry",draft.entry,false,{tp:draft.tp,sl:draft.sl});
    cancelRiskReward();
  };
  const dragOriginRef=useRef<{pointerId:number;startY:number;kind:"tp"|"sl";id:string}|null>(null);
  const dragCurrentRef=useRef<{kind:"tp"|"sl";id:string;price:number;y:number}|null>(null);
  const [dragPreview,setDragPreview]=useState<{kind:"tp"|"sl";id:string;price:number;y:number}|null>(null);
  const suppressLineClick=useRef(false);
  const entryLongPressRef=useRef<ReturnType<typeof setTimeout>|null>(null);
  const entryGestureRef=useRef<{pointerId:number;x:number;y:number;fired:boolean}|null>(null);
  const suppressEntryClickRef=useRef(false);
  const cancelEntryLongPress=()=>{
    if(entryLongPressRef.current!==null){
      clearTimeout(entryLongPressRef.current);
      entryLongPressRef.current=null;
    }
  };
  const entryPointerDown=(event:React.PointerEvent<HTMLButtonElement>,_mark:DrawLine)=>{
    event.stopPropagation();
    if(event.pointerType==="mouse"&&event.button!==0)return;
    cancelEntryLongPress();
    suppressEntryClickRef.current=false;
    entryGestureRef.current={pointerId:event.pointerId,x:event.clientX,y:event.clientY,fired:false};
    // Pointer capture keeps touch gestures active when the finger leaves the tag.
    try{event.currentTarget.setPointerCapture(event.pointerId)}catch{}
    entryLongPressRef.current=setTimeout(()=>{
      const gesture=entryGestureRef.current;
      if(!gesture||gesture.pointerId!==event.pointerId)return;
      gesture.fired=true;
      suppressEntryClickRef.current=true;
      entryLongPressRef.current=null;
      openRiskReward();
    },700);
  };
  const entryPointerMove=(event:React.PointerEvent<HTMLButtonElement>)=>{
    const gesture=entryGestureRef.current;
    if(!gesture||gesture.pointerId!==event.pointerId)return;
    if(gesture.fired){
      const draft=riskRef.current,chart=chartRef.current;
      const pane=mountRef.current?.querySelector<HTMLElement>(".vc-pane");
      if(!draft||!chart||!pane)return;
      try{
        const entryY=chart.priceScale("main","right").priceToCoordinate(draft.entry);
        const y=event.clientY-pane.getBoundingClientRect().top;
        if(!Number.isFinite(entryY))return;
        const kind:"tp"|"sl"=(y<entryY)===(draft.side==="LONG")?"tp":"sl";
        moveRiskHandle(kind,event.clientY);
      }catch{/* Gesture changes a visual draft only, never live orders. */}
      return;
    }
    if(Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>22)cancelEntryLongPress();
  };
  const entryPointerEnd=(event:React.PointerEvent<HTMLButtonElement>)=>{
    if(entryGestureRef.current?.pointerId!==event.pointerId)return;
    cancelEntryLongPress();
    stopRiskPan();
    entryGestureRef.current=null;
    try{if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId)}catch{}
  };
  useEffect(()=>()=>{if(entryLongPressRef.current!==null)clearTimeout(entryLongPressRef.current);stopRiskPan()},[]);
  const beginLineDrag=(event:React.PointerEvent<HTMLButtonElement>,mark:DrawLine)=>{
    event.stopPropagation();
    // A touch browser may not synthesize click after a captured drag.
    // Reset suppression on each new gesture so the next tap still works.
    suppressLineClick.current=false;
    if(!onLineAction||mark.offscreen||(mark.kind!=="tp"&&mark.kind!=="sl"))return;
    if(event.pointerType==="mouse"&&event.button!==0)return;
    dragOriginRef.current={pointerId:event.pointerId,startY:event.clientY,kind:mark.kind,id:mark.key};
    dragCurrentRef.current=null;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveLineDrag=(event:React.PointerEvent<HTMLButtonElement>)=>{
    const start=dragOriginRef.current;
    if(!start||event.pointerId!==start.pointerId)return;
    event.stopPropagation();
    if(Math.abs(event.clientY-start.startY)<5&&!dragCurrentRef.current)return;
    const chart=chartRef.current;
    const host=mountRef.current;
    const pane=host?.querySelector<HTMLElement>(".vc-pane");
    if(!chart||!host||!pane)return;
    const paneRect=pane.getBoundingClientRect();
    if(paneRect.height<=40)return;
    const y=Math.max(8,Math.min(paneRect.height-8,event.clientY-paneRect.top));
    try{
      const price=chart.priceScale("main","right").raw.yToPrice(y);
      if(!Number.isFinite(price)||price<=0)return;
      const draft={kind:start.kind,id:start.id,price,y:paneRect.top-host.getBoundingClientRect().top+y};
      dragCurrentRef.current=draft;
      setDragPreview(draft);
    }catch{/* Never alter a live order if the chart scale cannot convert. */}
  };
  const endLineDrag=(event:React.PointerEvent<HTMLButtonElement>)=>{
    const start=dragOriginRef.current;
    if(!start||start.pointerId!==event.pointerId)return;
    event.stopPropagation();
    dragOriginRef.current=null;
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
    const draft=dragCurrentRef.current;
    dragCurrentRef.current=null;
    setDragPreview(null);
    if(draft&&onLineAction){
      suppressLineClick.current=true;
      onLineAction(draft.kind,draft.id,draft.price,true);
    }
  };
  const cancelLineDrag=(event:React.PointerEvent<HTMLButtonElement>)=>{
    event.stopPropagation();
    dragOriginRef.current=null;
    dragCurrentRef.current=null;
    setDragPreview(null);
  };
  const [error,setError]=useState<string|null>(null);
  const [ready,setReady]=useState(false);
  const [scaleOpen,setScaleOpen]=useState(false);
  const storageKey=useMemo(()=>`hidedex:vibe:v1:${marketCoin}:slot${slot}`,[marketCoin,slot]);
  const displayTicker=symbol.replace(/-SPOT$/i,"").replace(/\/(USDC|USD)$/i,"").trim()||marketCoin;
  const pricePrecision=referencePrice&&referencePrice>0?(referencePrice>=10000?2:referencePrice>=100?2:referencePrice>=1?4:referencePrice>=0.01?6:8):/^(BTC|WBTC|UBTC)$/i.test(displayTicker)?2:5;
  const positionsRef=useRef(lines);
  positionsRef.current=lines;
  const paint=useCallback(()=>{
    const chart=chartRef.current;
    const host=mountRef.current;
    if(!chart||!host)return;
    // No active order/position lines: skip costly DOM geometry reads on
    // price ticks, pointer interactions and multi-pane grid updates.
    if(positionsRef.current.length===0){
      setMarks(prev=>prev.length?[]:prev);
      return;
    }
    const pane=host.querySelector<HTMLElement>(".vc-pane");
    if(!pane){setMarks([]);return}
    const plot=pane.getBoundingClientRect(),root=host.getBoundingClientRect();
    if(plot.height<=24)return;
    let priceScale:ReturnType<Chart["priceScale"]>;
    try{priceScale=chart.priceScale("main","right")}catch{return}
    // Do not place a position line at a made-up zero coordinate while the
    // native price range is still loading. The on-chart position badge remains
    // visible and dataLoaded/visibleRangeChanged will repaint real lines.
    if(!priceScale.raw.priceRange())return;
    const linesOnScreen:DrawLine[]=[];
    let aboveSlot=0;
    let belowSlot=0;
    for(const item of positionsRef.current){
      const y=priceScale.priceToCoordinate(item.price);
      if(!Number.isFinite(y))continue;
      const offscreen=y<0?"above":y>plot.height?"below":null;
      // Out-of-range prices are NOT candle prices currently visible.
      // Show only compact right-edge arrows, never a full-width line at
      // a clamped (fake) candle price. Stack edge tags to avoid overlap.
      const targetY=offscreen==="above"
        ?Math.min(plot.height-24,58+(aboveSlot++)*24)
        :offscreen==="below"
          ?Math.max(24,plot.height-48-(belowSlot++)*24)
          :y;
      const target=plot.top-root.top+targetY;
      if(!Number.isFinite(target))continue;
      linesOnScreen.push({key:item.id,kind:item.kind,y:target,
        left:Math.max(0,plot.left-root.left),
        right:Math.max(0,root.right-plot.right),
        price:item.price,label:item.label,color:item.color,dashed:item.dashed,offscreen});
    }
    const draft=riskRef.current;
    if(draft&&positionRef.current?.id===draft.positionId){
      const toY=(price:number)=>plot.top-root.top+priceScale.priceToCoordinate(price);
      const entryY=toY(draft.entry),tpY=toY(draft.tp),slY=toY(draft.sl);
      if([entryY,tpY,slY].every(Number.isFinite)){
        const plotLeft=Math.max(0,plot.left-root.left),plotWidth=Math.max(60,plot.width);
        const width=Math.max(100,Math.min(188,plotWidth*.37));
        const left=plotLeft+Math.max(6,plotWidth-width-12);
        const next:RiskRewardLayout={entryY,tpY,slY,left,width,
          plotLeft,plotTop:plot.top-root.top,plotWidth,plotHeight:plot.height};
        setRiskLayout(prev=>prev&&
          (Object.keys(next) as (keyof RiskRewardLayout)[]).every(k=>Math.abs(prev[k]-next[k])<.4)?prev:next);
      }
    }
    setMarks(prev=>{
      const same=prev.length===linesOnScreen.length && prev.every((p,i)=>p.key===linesOnScreen[i].key&&Math.abs(p.y-linesOnScreen[i].y)<0.3&&Math.abs(p.left-linesOnScreen[i].left)<0.3&&p.label===linesOnScreen[i].label&&p.offscreen===linesOnScreen[i].offscreen&&p.right===linesOnScreen[i].right&&p.color===linesOnScreen[i].color);
      return same?prev:linesOnScreen;
    });
  },[]);
  useEffect(()=>{paint()},[lines,paint,riskDraft]);
  useEffect(()=>{cancelRiskReward()},[marketCoin,position?.id]);
  // A real horizontal Entry price line only exists when the true entry
  // price is in the visible price range. On explicit user request,
  // expand the vertical range so both live candles and Entry fit.
  // This is opt-in: auto-changing the price scale can flatten candles.
  const lastFitNonce=useRef(0);
  useEffect(()=>{
    if(!fitPositionNonce||fitPositionNonce===lastFitNonce.current||!ready)return;
    const chart=chartRef.current;
    const entry=position?.metricAvailability?.entry===false?NaN:Number(position?.entryPrice);
    if(!chart||!Number.isFinite(entry)||entry<=0)return;
    try{
      const scale=chart.priceScale("main","right").raw;
      const r=scale.priceRange();
      if(!r)return;
      const low=Math.min(r.min,entry),high=Math.max(r.max,entry);
      const span=Math.max(high-low,Math.abs(entry)*0.005,0.00001);
      scale.setPriceRange({min:low-span*0.08,max:high+span*0.08},true);
      lastFitNonce.current=fitPositionNonce;
      paint();
    }catch{/* Keep the native chart responsive when its scale is unavailable. */}
  },[fitPositionNonce,ready,position?.entryPrice,position?.metricAvailability?.entry,paint]);
  const scaleAction=useCallback((action:string)=>{
    const chart=chartRef.current;
    if(!chart)return;
    try{
      const time=chart.timeScale(),price=chart.priceScale("main","right"),raw=price.raw;
      const mid=raw.height/2;
      if(action==="up"){raw.scrollByPixels(-34);setAutoScaleActive(false);}
      else if(action==="down"){raw.scrollByPixels(34);setAutoScaleActive(false);}
      else if(action==="taller"){raw.scaleAround(mid,.84);setAutoScaleActive(false);}
      else if(action==="shorter"){raw.scaleAround(mid,1.19);setAutoScaleActive(false);}
      else if(action==="wider")time.zoomIn();
      else if(action==="narrower")time.zoomOut();
      else if(action==="left"||action==="right"){
        const range=time.getVisibleLogicalRange();
        if(range){const shift=action==="left"?-8:8;time.setVisibleLogicalRange(range.from+shift,range.to+shift)}
      }else if(action==="auto"){price.setAutoScale(true);setAutoScaleActive(true);}
      else if(action==="center"){time.scrollToRealtime();price.setAutoScale(true);setAutoScaleActive(true);}
      else if(action==="reset"){chart.resetView();setAutoScaleActive(true);}
      chart.requestRender("full");
      requestAnimationFrame(paint);
      try{localStorage.setItem(storageKey,JSON.stringify(chart.save()))}catch{}
    }catch{/* UI controls must never interfere with order state. */}
  },[paint,storageKey]);
  useEffect(()=>{
    const el=mountRef.current;
    if(!el)return;
    let cancelled=false,chart:Chart|null=null;
    setNativePositionDetailsOpen(false);
    setNativeDrawingId(null);
    let datafeed:VibeMarketDatafeed|null=null;
    let timer:ReturnType<typeof setTimeout>|null=null;
    const disposers:Array<()=>void>=[];
    // Only the toolbar's *actual* symbol control can open HideDex's
    // per-chart market chooser. The name inside the price plot is read-only.
    const chartTitleSelector=".vc-legend-main .vc-legend-title";
    const chartSymbolButton=".vc-symbol-btn";
    const handleSymbolClick=(event:MouseEvent)=>{
      const target=event.target;
      if(!(target instanceof Element))return;
      const title=target.closest(chartTitleSelector);
      const selector=target.closest(chartSymbolButton);
      if(!title&&!selector)return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if(selector)chooseMarketRef.current?.();
    };
    const handleSymbolKey=(event:KeyboardEvent)=>{
      const target=event.target;
      if(!(target instanceof Element)||(event.key!=="Enter"&&event.key!==" "))return;
      const title=target.closest(chartTitleSelector);
      const selector=target.closest(chartSymbolButton);
      if(!title&&!selector)return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if(selector)chooseMarketRef.current?.();
    };
    el.addEventListener("click",handleSymbolClick,true);
    el.addEventListener("keydown",handleSymbolKey,true);
    disposers.push(()=>{
      el.removeEventListener("click",handleSymbolClick,true);
      el.removeEventListener("keydown",handleSymbolKey,true);
    });
    const popupNodes=new Set<HTMLElement>();
    const portalVars=["--vc-bg","--vc-bg2","--vc-bg3","--vc-text","--vc-text2",
      "--vc-border","--vc-accent","--vc-hover","--vc-active","--vc-shadow"];
    const updatePopupColors=(node:HTMLElement)=>{
      const root=el.querySelector<HTMLElement>(".vc-root");
      if(!root)return;
      const computed=getComputedStyle(root);
      for(const prop of portalVars)node.style.setProperty(prop,computed.getPropertyValue(prop).trim());
    };
    const portalPopup=(node:HTMLElement)=>{
      if(popupNodes.has(node))return;
      const isDialog=node.classList.contains("vc-dialog-backdrop");
      const isMenu=node.classList.contains("vc-menu");
      if(!isDialog&&!isMenu)return;
      // Some native chart actions (e.g. keyboard shortcuts or context-menu
      // actions) can still request the bundled one-symbol search. Close it
      // through the chart's own dialog button and open HideDex's complete
      // selector. Never expose the misleading "1 symbol" search.
      if(isDialog&&chooseMarketRef.current&&
        node.querySelector(".vc-dialog-header")?.textContent?.trim()==="Symbol Search"){
        node.querySelector<HTMLButtonElement>(".vc-dialog-close")?.click();
        queueMicrotask(()=>{if(!cancelled)chooseMarketRef.current?.()});
        return;
      }
      const rect=node.getBoundingClientRect();
      updatePopupColors(node);
      if(isDialog)node.classList.add("hidedex-vibe-dialog-backdrop");
      else{
        node.classList.add("hidedex-vibe-menu");
        const width=Math.min(Math.max(rect.width,185),innerWidth-16);
        const left=Math.max(8,Math.min(rect.left,innerWidth-width-8));
        const top=Math.max(8,Math.min(rect.top,innerHeight-Math.min(480,innerHeight*.65)-8));
        node.style.left=left+"px";
        node.style.top=top+"px";
        node.style.width=width+"px";
      }
      // This keeps native buttons, callbacks and chart state intact. Only
      // the presentation layer is moved outside the short chart viewport.
      popupNodes.add(node);
      document.body.appendChild(node);
    };
    const popupWatcher=new MutationObserver(records=>{
      for(const record of records)for(const added of Array.from(record.addedNodes)){
        if(!(added instanceof HTMLElement))continue;
        if(added.matches(".vc-dialog-backdrop,.vc-menu"))portalPopup(added);
        added.querySelectorAll<HTMLElement>(".vc-dialog-backdrop,.vc-menu").forEach(portalPopup);
      }
    });
    popupWatcher.observe(el,{subtree:true,childList:true});
    disposers.push(()=>{
      popupWatcher.disconnect();
      // Library may already have removed some of these on dialog close.
      for(const popup of popupNodes)popup.remove();
      popupNodes.clear();
    });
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
      // Persisted manual price ranges are not serialized by VibeChart:
      // restore the instrument, timeframe, drawings and indicators, but never
      // restore a manual price axis without its matching range. That leaves
      // candles offscreen after Original -> Advanced and volume still visible.
      // Use savedData on construction to avoid two competing candle requests
      // (constructor initial load + chart.load immediately afterwards).
      // First visit after this update starts at 5m; later choices persist.
      const defaultKey=storageKey+":default-5m-v2";
      let migrateToFive=true;
      try{migrateToFive=localStorage.getItem(defaultKey)!=="1"}catch{}
      let restored:SavedChart|undefined;
      try{
        const saved=localStorage.getItem(storageKey);
        if(saved&&saved.length<1_000_000){
          const state=JSON.parse(saved) as SavedChart;
          if(state.version===1&&(state.symbol===displayTicker||state.symbol===marketCoin)&&Array.isArray(state.drawings)&&state.drawings.length<1000){
            restored={
              ...state,
              symbol:displayTicker,
              // Simplify old native Long/Short drawings without changing
              // their saved price/time points, P/L math, or editable handles.
              drawings:state.drawings.map(d=>
                d.type==="long_position"||d.type==="short_position"
                  ?{...d,style:{...d.style,compact:true,alwaysShowStats:false,showPriceLabels:false,fontSize:10,
                    labelTextColor:typeof d.style.labelTextColor==="string"?d.style.labelTextColor:"#ffffff",labelBackgroundColor:"#19232d"}}
                  :d
              ),
              interval:migrateToFive?"5":state.interval,
              options:{
                ...state.options,
                layout:{...state.options?.layout,fontSize:11},
                timeScale:{...state.options?.timeScale,minBarSpacing:0.18},
                rightPriceScale:{...state.options?.rightPriceScale,autoScale:true},
                symbol:{...state.options?.symbol,precision:pricePrecision},
              },
              panes:(state.panes||[]).map(p=>({
                ...p,
                collapsed:p.id==="main"?false:p.collapsed,
                weight:Number.isFinite(p.weight)&&p.weight>=1?p.weight:3,
                scales:Object.fromEntries(Object.entries(p.scales||{}).map(([id,scale])=>[
                  id,{...scale,auto:id==="right"?true:scale.auto}
                ])),
              })),
              timeScale:state.timeScale?{
                ...state.timeScale,
                barSpacing:Math.max(4,Math.min(32,Number(state.timeScale.barSpacing)||6)),
              }:undefined,
            };
          }
        }
      }catch{/* Damaged local chart state must not break candlesticks. */}
      datafeed=new VibeMarketDatafeed(marketCoin,message=>{
        if(cancelled)return;
        setError(message);
        if(/invalid|unsupported|no recent chart candles/i.test(message))onUnavailable();
      },displayTicker,referencePrice);
      chart=new Chart({
        container:el,datafeed,symbol:displayTicker,interval:"5",
        theme:siteTheme().mode,
        // Less axis text width -> more usable candle area without cropping prices.
        layout:{fontSize:11},
        timeScale:{minBarSpacing:0.18},
        symbolSettings:{precision:pricePrecision},
        ...(restored?{savedData:restored}:{}),
        toolbar:{symbolSearch:false,compare:false},
        handleScroll:{mouseWheel:true,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:true},
        handleScale:{mouseWheel:true,pinch:true,axisPressedMouseMove:{time:true,price:true},axisDoubleClickReset:{time:true,price:true}},
      });
      chartRef.current=chart;
      const concisePositionStyle={compact:true,alwaysShowStats:false,showPriceLabels:false,fontSize:10,
        labelTextColor:"#ffffff",labelBackgroundColor:"#19232d"};
      // VibeChart exposes per-tool defaults; use its native compact option.
      chart.drawings.setTemplate("long_position",concisePositionStyle);
      chart.drawings.setTemplate("short_position",concisePositionStyle);
      const clearNativeDetailsOnOutside=(event:PointerEvent)=>{
        const selectedDrawing=chart?.drawings.selected;
        if(selectedDrawing?.type!=="long_position"&&selectedDrawing?.type!=="short_position")return;
        const target=event.target;
        if(!(target instanceof Element))return;
        // Native drawing gestures in the plot keep working. Actions outside
        // the drawing viewport dismiss descriptive labels immediately.
        if(el.contains(target)&&(target.closest(".vc-pane")||
          target.closest(".vc-floating-toolbar")||target.closest(".vc-dialog")))return;
        chart?.drawings.select(null);
        if(chart)chart.drawings.hovered=null;
        chart?.requestRender("full");
        setNativePositionDetailsOpen(false);
      };
      document.addEventListener("pointerdown",clearNativeDetailsOnOutside,true);
      disposers.push(()=>document.removeEventListener("pointerdown",clearNativeDetailsOnOutside,true));
      // A selected position drawing covers a large rectangle. On touch screens
      // tapping its body again must dismiss details, while an actual drag or
      // tapping an editable handle must remain an ordinary drawing gesture.
      let pendingHideTap:{id:number;x:number;y:number}|null=null;
      const nativeTapDown=(event:PointerEvent)=>{
        pendingHideTap=null;
        const selectedDrawing=chart?.drawings.selected;
        const target=event.target;
        if((selectedDrawing?.type!=="long_position"&&selectedDrawing?.type!=="short_position")||
          !(target instanceof Element)||event.button!==0)return;
        const pane=target.closest<HTMLElement>(".vc-pane");
        if(!pane||!el.contains(pane))return;
        const rect=pane.getBoundingClientRect();
        const hit=chart?.drawings.hitTest(event.clientX-rect.left,event.clientY-rect.top,pane.dataset.pane||"main");
        if(hit?.drawing===selectedDrawing&&hit.target?.type==="body")
          pendingHideTap={id:event.pointerId,x:event.clientX,y:event.clientY};
      };
      const nativeTapUp=(event:PointerEvent)=>{
        const pending=pendingHideTap;
        pendingHideTap=null;
        if(!pending||pending.id!==event.pointerId||
          Math.hypot(event.clientX-pending.x,event.clientY-pending.y)>9)return;
        chart?.drawings.select(null);
        if(chart)chart.drawings.hovered=null;
        chart?.requestRender("full");
        setNativePositionDetailsOpen(false);
      };
      const nativeTapCancel=()=>{pendingHideTap=null};
      el.addEventListener("pointerdown",nativeTapDown,true);
      document.addEventListener("pointerup",nativeTapUp,true);
      document.addEventListener("pointercancel",nativeTapCancel,true);
      disposers.push(()=>{
        el.removeEventListener("pointerdown",nativeTapDown,true);
        document.removeEventListener("pointerup",nativeTapUp,true);
        document.removeEventListener("pointercancel",nativeTapCancel,true);
      });
      disposers.push(chart.subscribe("drawingSelected",drawing=>{
        const isNative=!!drawing&&(drawing.type==="long_position"||drawing.type==="short_position");
        setNativePositionDetailsOpen(isNative);
        setNativeDrawingId(isNative?drawing!.id:null);
        setNativeDrawingRevision(v=>v+1);
        el.closest<HTMLElement>(".hidedex-vibe-host")
          ?.setAttribute("data-native-position-selected",String(isNative));
      }));
      // Keep the selected drawing's metrics in sync while its handles move.
      // Debounce state updates to one animation frame and persist edits via
      // the chart's existing saved drawing format (no custom serialization).
      let nativeDrawingFrame=0;
      const refreshNativeDrawing=()=>{
        if(nativeDrawingFrame||!chart?.drawings.selected)return;
        nativeDrawingFrame=requestAnimationFrame(()=>{
          nativeDrawingFrame=0;
          if(!cancelled&&chart?.drawings.selected)
            setNativeDrawingRevision(v=>v+1);
        });
      };
      disposers.push(chart.drawings.changed.subscribe(()=>{
        refreshNativeDrawing();
        schedule();
      }));
      disposers.push(chart.subscribe("visibleRangeChanged",refreshNativeDrawing));
      disposers.push(chart.subscribe("dataLoaded",refreshNativeDrawing));
      disposers.push(()=>{if(nativeDrawingFrame)cancelAnimationFrame(nativeDrawingFrame)});
      // The floating-toolbar shadow is hidden only while our native
      // Long/Short controls are visible. Other drawing tools retain VibeChart
      // standard controls, context menus and property dialogs.
      if(migrateToFive){
        try{localStorage.setItem(defaultKey,"1")}catch{}
      }
      // Keep the right price axis compact (54px on narrow phones), but
      // improve label contrast and font size without truncating precision.
      // The change affects VibeChart's actual pane layout, not CSS overlays.
      type CompactAxis={
        width:number;
        requiredWidth:()=>number;
        layer:{ctx:CanvasRenderingContext2D};
      };
      const compactedAxes=new WeakSet<object>();
      const compactPriceAxes=()=>{
        if(!chart)return;
        const rows=(chart as unknown as {_rows?:Array<{right?:CompactAxis}>})._rows||[];
        let patched=false;
        for(const row of rows){
          const axis=row.right;
          if(!axis||compactedAxes.has(axis))continue;
          const measure=axis.requiredWidth.bind(axis);
          axis.requiredWidth=()=>window.innerWidth<=640?Math.min(54,measure()):measure();
          const ctx=axis.layer.ctx;
          const drawText=ctx.fillText.bind(ctx);
          // Canvas' native maxWidth fits the complete number without an
          // expensive save/translate/scale/restore for every tick label.
          ctx.fillText=(text:string,x:number,y:number,maxWidth?:number)=>{
            // Only price-axis labels get slightly larger 12px semibold text.
            // Keep a native maxWidth rather than clipping any price digit.
            const previousFont=ctx.font;
            const sizedFont=previousFont.replace(/(\d+(?:\.\d+)?)px/,(_,size:string)=>Math.max(12,Number(size))+"px");
            ctx.font=/^normal\s/.test(sizedFont)?sizedFont.replace(/^normal\s/,"600 "):/^\s*(?:[1-9]00|bold)\s/.test(sizedFont)?sizedFont:"600 "+sizedFont;
            const available=window.innerWidth<=640?Math.max(30,axis.width-8):undefined;
            const limit=available===undefined?maxWidth:maxWidth===undefined?available:Math.min(available,maxWidth);
            if(limit===undefined)drawText(text,x,y);
            else drawText(text,x,y,limit);
            ctx.font=previousFont;
          };
          compactedAxes.add(axis);
          patched=true;
        }
        if(patched)chart.requestRender("layout");
      };
      compactPriceAxes();
      disposers.push(chart.subscribe("indicatorAdded",()=>requestAnimationFrame(compactPriceAxes)));
      disposers.push(chart.subscribe("indicatorRemoved",()=>requestAnimationFrame(compactPriceAxes)));
      // Restore VibeChart's native bottom range presets and their candle mapping.
      // No custom popup or per-click interception.
      // OHLC stays available to traders, but its long text is collapsed
      // on narrow mobile charts by default. The native live values are never
      // duplicated or replaced; we only show/hide their existing DOM node.
      const legendHost=el.closest<HTMLElement>(".hidedex-vibe-host");
      let ohlcExpanded=false;
      let volumeControlsOpen=false;
      const setVolumeControlsOpen=(open:boolean)=>{
        volumeControlsOpen=open;
        legendHost?.setAttribute("data-volume-controls-open",String(open));
        el.querySelector<HTMLElement>('.vc-legend-row[data-source="volume"] .vc-legend-title')
          ?.setAttribute("aria-expanded",String(open));
      };
      // The VibeChart histogram intentionally uses semi-transparent bars.
      // Its legend reuses the bar color; make only the live text opaque.
      const brightenVolumeText=(value:HTMLElement|null)=>{
        if(!value)return;
        const rgba=value.style.color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
        if(!rgba)return;
        const opaque="rgb("+rgba[1]+", "+rgba[2]+", "+rgba[3]+")";
        if(value.style.color!==opaque)value.style.color=opaque;
      };
      const decorateLegend=()=>{
        // The chart library replaces legend rows on new candle/crosshair data.
        // Reapply presentational state without changing chart data or redraws.
        const label=el.querySelector<HTMLElement>(".vc-legend-main .vc-legend-title");
        if(label){
          label.removeAttribute("role");
          label.removeAttribute("tabindex");
          label.removeAttribute("aria-label");
          label.removeAttribute("title");
          const row=label.closest<HTMLElement>(".vc-legend-main");
          if(row&&!row.querySelector(".hidedex-ohlc-toggle")){
            const toggle=document.createElement("button");
            toggle.type="button";
            toggle.className="hidedex-ohlc-toggle";
            toggle.textContent="OHLC";
            toggle.title="Show or hide candle Open, High, Low and Close prices";
            toggle.setAttribute("aria-label","Show candle Open, High, Low and Close prices");
            toggle.setAttribute("aria-expanded",String(ohlcExpanded));
            toggle.addEventListener("click",event=>{
              event.preventDefault();
              event.stopPropagation();
              ohlcExpanded=!ohlcExpanded;
              legendHost?.setAttribute("data-ohlc-expanded",String(ohlcExpanded));
              toggle.setAttribute("aria-expanded",String(ohlcExpanded));
              toggle.setAttribute("aria-label",(ohlcExpanded?"Hide":"Show")+" candle Open, High, Low and Close prices");
            });
            label.insertAdjacentElement("afterend",toggle);
          }
        }
        brightenVolumeText(el.querySelector<HTMLElement>('.vc-legend-row[data-source="volume"] .vc-legend-value'));
        for(const item of el.querySelectorAll<HTMLElement>(".vc-legend-main .vc-legend-item")){
          if(item.querySelector(".vc-legend-label")?.textContent?.trim()==="Vol"){
            brightenVolumeText(item.querySelector<HTMLElement>(".vc-legend-value"));
          }
        }
        const volumeLabel=el.querySelector<HTMLElement>('.vc-legend-row[data-source="volume"] .vc-legend-title');
        if(volumeLabel){
          volumeLabel.setAttribute("role","button");
          volumeLabel.setAttribute("tabindex","0");
          volumeLabel.setAttribute("aria-label","Volume controls: Hide, Settings and More");
          volumeLabel.setAttribute("aria-expanded",String(volumeControlsOpen));
          volumeLabel.setAttribute("title","Tap to show volume controls");
        }
      };
      // Keep VibeChart's original Settings / Hide / More actions and callbacks.
      // Only reveal its already-existing buttons when Volume is tapped.
      const volumeLabelSelector='.vc-legend-row[data-source="volume"] .vc-legend-title';
      const volumeToggleClick=(event:MouseEvent)=>{
        const target=event.target;
        if(!(target instanceof Element)||!target.closest(volumeLabelSelector))return;
        event.preventDefault();
        event.stopPropagation();
        setVolumeControlsOpen(!volumeControlsOpen);
      };
      const volumeToggleKey=(event:KeyboardEvent)=>{
        const target=event.target;
        if(!(target instanceof Element)||!target.closest(volumeLabelSelector))return;
        if(event.key==="Enter"||event.key===" "){
          event.preventDefault();
          setVolumeControlsOpen(!volumeControlsOpen);
        }
      };
      const volumeCloseOutside=(event:PointerEvent)=>{
        if(!volumeControlsOpen)return;
        const target=event.target;
        if(target instanceof Element&&legendHost?.contains(target)&&target.closest('.vc-legend-row[data-source="volume"]'))return;
        setVolumeControlsOpen(false);
      };
      const volumeCloseEscape=(event:KeyboardEvent)=>{
        if(event.key==="Escape"&&volumeControlsOpen)setVolumeControlsOpen(false);
      };
      el.addEventListener("click",volumeToggleClick);
      el.addEventListener("keydown",volumeToggleKey);
      document.addEventListener("pointerdown",volumeCloseOutside,true);
      document.addEventListener("keydown",volumeCloseEscape,true);
      const labelObserver=new MutationObserver(decorateLegend);
      labelObserver.observe(el,{childList:true,subtree:true});
      disposers.push(()=>{
        labelObserver.disconnect();
        el.removeEventListener("click",volumeToggleClick);
        el.removeEventListener("keydown",volumeToggleKey);
        document.removeEventListener("pointerdown",volumeCloseOutside,true);
        document.removeEventListener("keydown",volumeCloseEscape,true);
        legendHost?.removeAttribute("data-ohlc-expanded");
        legendHost?.removeAttribute("data-volume-controls-open");
      });
      legendHost?.setAttribute("data-ohlc-expanded","false");
      setVolumeControlsOpen(false);
      decorateLegend();
      // Native chart supports price-scale dragging with MOUSE only. On mobile
      // the axis receives PointerEvents but the library has no touch-axis
      // handler. Use its own priceScale.scaleAround() for TradingView-style
      // vertical pinch/drag scaling (without an obstructive extra button).
      let axisTouch:{pointerId:number;lastY:number;paneId:string;side:"left"|"right"}|null=null;
      const axisStart=(event:PointerEvent)=>{
        if(event.pointerType==="mouse"||!event.isPrimary)return;
        const element=event.target instanceof Element?event.target.closest<HTMLElement>(".vc-price-axis"):null;
        if(!element||!el.contains(element)||element.getBoundingClientRect().width<12)return;
        const row=element.closest<HTMLElement>(".vc-pane-row");
        const side=element.classList.contains("vc-price-axis-left")?"left":"right";
        axisTouch={pointerId:event.pointerId,lastY:event.clientY,paneId:row?.dataset.pane||"main",side};
        event.preventDefault();
        event.stopPropagation();
        try{element.setPointerCapture(event.pointerId)}catch{}
      };
      const axisMove=(event:PointerEvent)=>{
        if(!axisTouch||event.pointerId!==axisTouch.pointerId||!chart)return;
        event.preventDefault();
        event.stopPropagation();
        const dy=event.clientY-axisTouch.lastY;
        axisTouch.lastY=event.clientY;
        if(Math.abs(dy)<.01)return;
        try{
          const scale=chart.priceScale(axisTouch.paneId,axisTouch.side).raw;
          // Signed drag ratio matches VibeChart's desktop price axis.
          scale.scaleAround(scale.height/2,Math.exp(Math.max(-120,Math.min(120,dy))/150));
          chart.requestRender("full");
          requestAnimationFrame(paint);
        }catch{}
      };
      const axisEnd=(event:PointerEvent)=>{
        if(!axisTouch||axisTouch.pointerId!==event.pointerId)return;
        // Some mobile browsers coalesce very fast touchmove events. Apply the
        // final drag distance from pointerup so fast flicks also change scale.
        if(event.type==="pointerup"&&Math.abs(event.clientY-axisTouch.lastY)>0.5)axisMove(event);
        axisTouch=null;
        schedule();
      };
      el.addEventListener("pointerdown",axisStart,true);
      el.addEventListener("pointermove",axisMove,true);
      el.addEventListener("pointerup",axisEnd,true);
      el.addEventListener("pointercancel",axisEnd,true);
      disposers.push(()=>{
        el.removeEventListener("pointerdown",axisStart,true);
        el.removeEventListener("pointermove",axisMove,true);
        el.removeEventListener("pointerup",axisEnd,true);
        el.removeEventListener("pointercancel",axisEnd,true);
      });
      // Native VibeChart touch handling only pans horizontally; vertTouchDrag
      // is exposed in options but the library v0.1.1 ignores dy in touchmove.
      // Add vertical *price* panning for one-finger gestures on the plot only.
      // Keep native horizontal scrolling, pinch zoom, drawing gestures and
      // axis scaling untouched. Never remount the chart on gesture updates.
      type TouchPan={id:number;startX:number;startY:number;lastY:number;paneId:string;vertical:boolean;changed:boolean};
      let touchPan:TouchPan|null=null;
      const startPlotPan=(event:TouchEvent)=>{
        if(event.touches.length!==1){touchPan=null;return;}
        const t=event.touches[0];
        const target=event.target;
        const pane=target instanceof Element?target.closest<HTMLElement>(".vc-pane"):null;
        if(!pane||!el.contains(pane)){touchPan=null;return;}
        touchPan={id:t.identifier,startX:t.clientX,startY:t.clientY,lastY:t.clientY,paneId:pane.closest<HTMLElement>(".vc-pane-row")?.dataset.pane||pane.dataset.pane||"main",vertical:false,changed:false};
      };
      const movePlotPan=(event:TouchEvent)=>{
        if(!chart||!touchPan)return;
        if(event.touches.length!==1){touchPan=null;return;}
        const t=event.touches[0];
        if(t.identifier!==touchPan.id)return;
        const drag=(chart as unknown as {_drag?:{kind:string;paneId:string}|null})._drag;
        if(drag?.kind!=="scroll"||drag.paneId!==touchPan.paneId){
          touchPan.lastY=t.clientY;
          return;
        }
        const dy=t.clientY-touchPan.lastY;
        const travelY=Math.abs(t.clientY-touchPan.startY);
        const travelX=Math.abs(t.clientX-touchPan.startX);
        touchPan.lastY=t.clientY;
        if(!touchPan.vertical){
          if(travelY<7||travelY<travelX*1.15)return;
          touchPan.vertical=true;
        }
        if(Math.abs(dy)<0.1)return;
        try{
          const scale=chart.model.getPane(touchPan.paneId)?.mainScale;
          if(!scale)return;
          scale.scrollByPixels(dy);
          chart.requestRender("full");
          touchPan.changed=true;
          requestAnimationFrame(paint);
          event.preventDefault();
        }catch{/* Keep horizontal dragging working if the pane is removed. */}
      };
      const finishPlotPan=()=>{
        if(touchPan?.changed)schedule();
        touchPan=null;
      };
      el.addEventListener("touchstart",startPlotPan,{capture:true,passive:true});
      // Bubble after VibeChart's own handler has decided whether it is
      // panning or editing a drawing. Do not stop native event propagation.
      el.addEventListener("touchmove",movePlotPan,{passive:false});
      el.addEventListener("touchend",finishPlotPan,{passive:true});
      el.addEventListener("touchcancel",finishPlotPan,{passive:true});
      disposers.push(()=>{
        el.removeEventListener("touchstart",startPlotPan,true);
        el.removeEventListener("touchmove",movePlotPan);
        el.removeEventListener("touchend",finishPlotPan);
        el.removeEventListener("touchcancel",finishPlotPan);
      });
      // The app owns the palette. Repaint the canvas immediately when the global
      // appearance changes (including user-selected monochrome/light presets).
      const updateTheme=()=>{
        if(!cancelled && chart){
          try{syncChartTheme(chart,pricePrecision);for(const popup of popupNodes)updatePopupColors(popup);requestAnimationFrame(paint)}catch{/* Never block market data */ }
        }
      };
      updateTheme();
      const observer=new MutationObserver(updateTheme);
      observer.observe(document.documentElement,{attributes:true,attributeFilter:["class","style"]});
      observer.observe(document.body,{attributes:true,attributeFilter:["class","style"]});
      disposers.push(()=>observer.disconnect());
      // Coalesce updates to at most one position-label calculation/frame.
      // Empty panes never need this React overlay paint at all.
      let paintFrame=0;
      const repaint=()=>{
        if(cancelled||paintFrame||positionsRef.current.length===0)return;
        paintFrame=requestAnimationFrame(()=>{
          paintFrame=0;
          if(!cancelled)paint();
        });
      };
      disposers.push(()=>{if(paintFrame)cancelAnimationFrame(paintFrame)});
      for(const event of ["visibleRangeChanged","optionsChanged","indicatorAdded","indicatorRemoved","drawingCreated","drawingRemoved","symbolChanged","intervalChanged","chartTypeChanged"] as const){
        disposers.push(chart.subscribe(event,()=>{
          repaint();
          if(event==="intervalChanged"){
            // Every new timeframe starts by fitting the currently visible
            // candles, without changing manual control while browsing.
            try{chart!.priceScale("main","right").setAutoScale(true);setAutoScaleActive(true);chart!.requestRender("full")}catch{}
          }else if(event==="optionsChanged")syncAutoScale();
          // Do not schedule expensive full chart serialization on each
          // drag frame; pointerup/touchend/wheel save the final state.
          if(event!=="visibleRangeChanged")schedule();
        }));
      }
      disposers.push(chart.subscribe("dataLoaded",()=>{repaint();syncAutoScale()}));
      const finishInteraction=()=>{repaint();syncAutoScale();schedule()};
      for(const event of ["pointerup","touchend","wheel"])el.addEventListener(event,finishInteraction,{passive:true});
      disposers.push(()=>{for(const event of ["pointerup","touchend","wheel"])el.removeEventListener(event,finishInteraction)});
      // VibeChart already owns the actual canvas ResizeObserver.
      // Our observer only tracks optional order-line overlay positions.
      const resize=new ResizeObserver(repaint);
      resize.observe(el);disposers.push(()=>resize.disconnect());
      setReady(true);onReady();
      syncAutoScale();repaint();
    }catch(err){
      if(!cancelled){setError(err instanceof Error?err.message:"Chart cannot start");onUnavailable()}
    }
    return()=>{
      // Save before destroying; do not touch original trading chart state.
      persist();cancelled=true;
      if(timer)clearTimeout(timer);
      for(const off of disposers)try{off()}catch{}
      el.closest<HTMLElement>(".hidedex-vibe-host")
        ?.removeAttribute("data-native-position-selected");
      chartRef.current=null;
      datafeed?.destroy();
      try{chart?.destroy()}catch{}
    };
  },[marketCoin,slot,storageKey,paint,syncAutoScale,onUnavailable,onReady,displayTicker,pricePrecision]);
  const selectedNativeChart=chartRef.current;
  const selectedNativeDrawing=selectedNativeChart?.drawings.selected;
  const entryPnl=position?.metricAvailability?.pnl===false||!Number.isFinite(position?.unrealizedPnl)
    ?null:Number(position?.unrealizedPnl);
  return <div className={`hidedex-vibe-host relative min-w-0 overflow-hidden border border-brand-border bg-brand-bg ${selected?"ring-1 ring-brand-primary/40":""}`} onPointerDown={onSelect}>
    <div ref={mountRef} className="relative w-full min-w-0 overflow-hidden" style={{height}} aria-label={`Vibe chart ${slot+1} ${symbol}`}/>
    {nativePositionDetailsOpen&&nativeDrawingId&&selectedNativeChart&&
      selectedNativeDrawing?.id===nativeDrawingId&&
      <NativePositionDrawingPanel key={nativeDrawingId}
        chart={selectedNativeChart} drawing={selectedNativeDrawing}
        host={mountRef.current} revision={nativeDrawingRevision}
        onDismiss={hideNativePositionDetails}/>}

    {showScaleButton&&<button type="button" aria-label="Price and time scale controls" aria-expanded={scaleOpen}
      title="Price and time scale controls" className="hidedex-vibe-scale-trigger"
      onClick={()=>setScaleOpen(v=>!v)}>↕</button>}
    {!autoScaleActive&&!riskDraft&&<button type="button"
      aria-label="Restore automatic price scaling to visible candles"
      title="Auto fit price axis to visible candles"
      onPointerDown={event=>event.stopPropagation()}
      onClick={event=>{event.stopPropagation();scaleAction("auto")}}
      className="pointer-events-auto absolute bottom-[45px] right-[62px] z-[46] rounded-md border border-white/40 bg-[#17232b]/95 px-2 py-1.5 text-[11px] font-bold text-white shadow-md">
      Auto
    </button>}
    {showScaleButton&&scaleOpen&&<div className="hidedex-vibe-scale-panel" role="group" aria-label="Move and resize chart">
      <div className="scale-title">PRICE / HEIGHT</div>
      <div className="scale-row">
        <button type="button" title="Move price chart up" onClick={()=>scaleAction("up")}>↑</button>
        <button type="button" title="Move price chart down" onClick={()=>scaleAction("down")}>↓</button>
      </div>
      <div className="scale-row">
        <button type="button" title="Taller candles" onClick={()=>scaleAction("taller")}>H+</button>
        <button type="button" title="Shorter candles" onClick={()=>scaleAction("shorter")}>H−</button>
      </div>
      <div className="scale-title" style={{marginTop:6}}>TIME / WIDTH</div>
      <div className="scale-row">
        <button type="button" title="Wider candles" onClick={()=>scaleAction("wider")}>W+</button>
        <button type="button" title="Narrower candles" onClick={()=>scaleAction("narrower")}>W−</button>
      </div>
      <div className="scale-row">
        <button type="button" title="Older candles" onClick={()=>scaleAction("left")}>←</button>
        <button type="button" title="Newer candles" onClick={()=>scaleAction("right")}>→</button>
      </div>
      <div className="scale-row">
        <button type="button" title="Automatic price fit" onClick={()=>scaleAction("auto")}>Auto</button>
        <button type="button" title="Latest candle and auto price fit" onClick={()=>scaleAction("center")}>Center</button>
      </div>
      <div className="scale-row">
        <button type="button" title="Reset chart scales" style={{gridColumn:"1/-1"}} onClick={()=>scaleAction("reset")}>Reset axes</button>
      </div>
    </div>}
    {/* Exchange-style chart levels: line only at the real price; short,
        right-axis aligned tags; outside the visible scale, a compact arrow
        tag with NO fabricated full-width line. No Avg/Liq floating boxes. */}
    <div className="absolute inset-0 z-[25] pointer-events-none">
      {marks.filter(mark=>mark.kind!=="liq").map(mark=><div
        key={mark.key} data-position-edge={mark.offscreen??"inside"}
        data-testid={mark.kind==="entry"?"chart-entry-price-line":"chart-order-price-line"}
        className="absolute"
        style={{top:mark.y,left:mark.left,right:mark.right,borderTopWidth:mark.offscreen?0:1,
          borderTopColor:mark.color,borderTopStyle:mark.dashed?"dashed":"solid",
          opacity:mark.offscreen?0.68:0.96}}
        >
        {mark.kind==="entry"&&onLineAction
        ?<div className="pointer-events-auto absolute right-0 -top-[12px] flex h-6 max-w-full items-center shadow-sm"
          data-testid="chart-entry-price-control">
          <button type="button" title={"Manage position · "+mark.label+" · "+fmt(mark.price)}
            aria-label={"Manage "+symbol+" position; tap to set TP/SL or close"}
            onPointerDown={event=>entryPointerDown(event,mark)}
            onPointerMove={entryPointerMove}
            onPointerUp={entryPointerEnd}
            onPointerCancel={entryPointerEnd}
            onContextMenu={event=>event.preventDefault()}
            onDoubleClick={event=>{
              // Double tap/click fits the ACTUAL entry onto the price axis
              // without putting another button beside the compact badge.
              event.preventDefault();event.stopPropagation();
              if(mark.offscreen)onLineAction("fit",mark.key,mark.price);
            }}
            onClick={event=>{
              event.stopPropagation();
              if(suppressEntryClickRef.current){suppressEntryClickRef.current=false;return}
              onLineAction("entry",mark.key,mark.price);
            }}
            className="flex h-6 min-w-0 max-w-[185px] items-center overflow-hidden rounded-l border border-r-0 text-[10px] font-bold tabular-nums hover:brightness-110 sm:max-w-[240px]"
            style={{borderColor:mark.color,backgroundColor:position?.type==="SHORT"?"#3b1721":"#10392d",touchAction:"none",userSelect:"none"}}>
            <span className="shrink-0 whitespace-nowrap px-1 text-white">
              {position?.type==="SHORT"?"↓":"↑"} {fmt(Number(position?.size))}
            </span>
            <span className="min-w-0 whitespace-nowrap border-l border-white/25 px-1" style={{color:entryPnl===null?"#e2e8f0":entryPnl>=0?"#6ee7b7":"#fda4af"}}>
              {entryPnl===null?"P/L —":(entryPnl>=0?"+":"")+entryPnl.toFixed(2)+" USD"}
            </span>
          </button>
          <button type="button" aria-label={"Close only "+symbol+" position (confirmation required)"}
            title="Close selected position only — confirmation required"
            onPointerDown={event=>event.stopPropagation()}
            onClick={event=>{event.stopPropagation();onLineAction("close",mark.key,mark.price)}}
            className="flex h-6 w-5 shrink-0 items-center justify-center border border-white/30 bg-[#171c22] text-sm font-bold text-white hover:bg-rose-900/80">
            ×
          </button>

        </div>
        :onLineAction&&(mark.kind==="tp"||mark.kind==="sl"||mark.kind==="buy"||mark.kind==="sell")
        ?<button type="button" title={"Manage "+mark.label+" — confirm exchange changes"}
          onPointerDown={event=>beginLineDrag(event,mark)}
          onPointerMove={moveLineDrag}
          onPointerUp={endLineDrag}
          onPointerCancel={cancelLineDrag}
          onClick={event=>{
            event.stopPropagation();
            if(suppressLineClick.current){suppressLineClick.current=false;return}
            onLineAction(mark.kind,mark.key,mark.price);
          }}
          className="pointer-events-auto absolute right-0 -top-[11px] flex h-[22px] max-w-[135px] items-center overflow-hidden rounded border bg-brand-surface text-[10px] font-bold tabular-nums shadow-sm"
          style={{borderColor:mark.color,color:mark.color,
            touchAction:mark.kind==="tp"||mark.kind==="sl"?"none":"manipulation",
            cursor:mark.offscreen?"pointer":mark.kind==="tp"||mark.kind==="sl"?"ns-resize":"pointer"}}>
          <span className="min-w-0 truncate px-1">
            {mark.offscreen==="above"?"↑ ":mark.offscreen==="below"?"↓ ":""}{mark.kind==="tp"?"TP":mark.kind==="sl"?"SL":mark.kind==="buy"?"BUY":"SELL"}
          </span>
          <span className="shrink-0 border-l px-1" style={{borderColor:mark.color}}>{fmt(mark.price)}</span>
        </button>
        :null}
      </div>)}
      {riskDraft&&riskLayout&&riskDraft.positionId===position?.id&&
        <ChartRiskRewardOverlay draft={riskDraft} layout={riskLayout} positionSize={position?.size}
          onDrag={moveRiskHandle} onDragEnd={stopRiskPan} onFit={fitRiskReward}
          onReview={reviewRiskReward} onCancel={cancelRiskReward}/>}
      {dragPreview&&<div data-testid="chart-tpsl-drag-preview" className="absolute left-10 right-[60px] border-t border-dashed pointer-events-none"
        style={{top:dragPreview.y,borderTopColor:dragPreview.kind==="tp"?"#77c7af":"#ff9c9c"}}>
        <span className="absolute right-0 -top-4 rounded border border-brand-border bg-brand-card px-1.5 py-0.5 text-[10px] font-semibold text-brand-text">
          {dragPreview.kind.toUpperCase()} preview {fmt(dragPreview.price)} · Confirm to save
        </span>
      </div>}
    </div>
    {!ready&&!error&&<div role="status" className="absolute bottom-8 left-12 rounded bg-brand-card px-2 py-1 text-xs text-brand-sub pointer-events-none">Loading chart…</div>}
    {error&&<div role="alert" className="absolute bottom-8 left-12 right-2 rounded bg-brand-card border border-brand-loss px-2 py-1 text-[11px] text-brand-loss">{error}</div>}
  </div>;
}

export default function VibeTradeChart({
  marketCoin,symbol,lines,positions,onPrepareOrder,onRequestClose,onUnavailable,marketKind="perp",
}:Props){
  const [count,setCount]=useState<number>(()=>{
    try{const n=Number(localStorage.getItem(LAYOUT_KEY));return [1,2,3,4].includes(n)?n:1}catch{return 1}
  });
  const [focused,setFocused]=useState<number|null>(null);
  const [selected,setSelected]=useState(0);
  const [tradeMenuOpen,setTradeMenuOpen]=useState(false);
  const [resizing,setResizing]=useState(false);
  const resizeStart=useRef<{y:number;height:number}|null>(null);
  const [chartHeight,setChartHeight]=useState(()=>{
    try{
      const h=Number(localStorage.getItem(VIBE_HEIGHT_KEY));
      return Number.isFinite(h)&&h>=240&&h<=800?h:typeof window!=="undefined"&&window.innerWidth<640?280:380;
    }catch{return 380}
  });
  const position=useMemo(()=>marketKind==="perp"?matchedPosition(positions,marketCoin):null,[positions,marketCoin,marketKind]);
  const visibleLines=useMemo(()=>{
    return lines.filter(line=>validLine(line,position)).map(line=>{
      if(line.kind==="entry"&&position)return{...line,label:`${position.type} entry ${fmt(line.price)}`};
      return line;
    });
  },[lines,position]);
  const stableUnavailable=useCallback(()=>onUnavailable(),[onUnavailable]);
  const ready=useCallback(()=>{},[]);
  const clampHeight=(h:number)=>Math.max(240,Math.min(800,Math.round(h)));
  const beginResize=(event:React.PointerEvent<HTMLDivElement>)=>{
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeStart.current={y:event.clientY,height:chartHeight};
    setResizing(true);
  };
  const moveResize=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(!resizeStart.current)return;
    const newHeight=clampHeight(resizeStart.current.height+event.clientY-resizeStart.current.y);
    setChartHeight(newHeight);
  };
  const endResize=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(!resizeStart.current)return;
    resizeStart.current=null;
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
    setResizing(false);
    try{localStorage.setItem(VIBE_HEIGHT_KEY,String(chartHeight))}catch{}
  };
  const adjustHeight=(step:number)=>{
    setChartHeight(prev=>{
      const next=Math.max(240,Math.min(800,prev+step));
      try{localStorage.setItem(VIBE_HEIGHT_KEY,String(next))}catch{}
      return next;
    });
  };
  return <div data-chart-engine="vibe" className="w-full min-w-0 flex flex-col bg-brand-bg text-brand-text">
    <div className="flex flex-wrap items-center justify-between gap-1 border-b border-brand-border px-2 py-1 text-[11px] text-brand-sub">
      <div className="flex items-center gap-1">
        <label htmlFor="hidedex-vibe-layout">Charts</label>
        <select id="hidedex-vibe-layout" aria-label="Number of independent charts" className="rounded border border-brand-border bg-brand-surface text-brand-text text-xs px-1 py-1" value={count} onChange={e=>{
          const n=Number(e.currentTarget.value);setCount(n);setFocused(null);setSelected(0);
          try{localStorage.setItem(LAYOUT_KEY,String(n))}catch{}
        }}>
          {[1,2,3,4].map(n=><option value={n} key={n}>{n}</option>)}
        </select>
                </div>
      <div className="relative flex items-center gap-2">
        <span className="hidden sm:inline text-[10px] text-brand-muted">Separate drawings</span>
        <button type="button" aria-expanded={tradeMenuOpen} onClick={()=>setTradeMenuOpen(prev=>!prev)}
          title="Prepare an order in HideDex's existing order form" className="rounded border border-brand-border px-2 py-1 text-[11px] text-brand-text hover:bg-brand-overlay-normal">Trade ▾</button>
      </div>
    </div>
    {tradeMenuOpen&&<div className="flex flex-wrap items-center gap-2 border-b border-brand-border bg-brand-surface px-2 py-2 text-[11px]">
      <span className="mr-auto text-brand-muted">Prepares existing order form (no order is sent)</span>
      <button type="button" onClick={()=>{setTradeMenuOpen(false);onPrepareOrder("BUY")}}
        className="rounded border border-brand-profit/50 px-3 py-1.5 font-semibold text-brand-profit">{marketKind==="spot"?"Buy → Trade":"Long → Trade"}</button>
      <button type="button" onClick={()=>{setTradeMenuOpen(false);onPrepareOrder("SELL")}}
        className="rounded border border-brand-loss/50 px-3 py-1.5 font-semibold text-brand-loss">{marketKind==="spot"?"Sell → Trade":"Short → Trade"}</button>
    </div>}
    <div className={`grid gap-1 p-1 ${count>1?"grid-cols-1 md:grid-cols-2":"grid-cols-1"}`}>
      {Array.from({length:count},(_,slot)=>(focused===null||focused===slot)&&<div key={slot} className="min-w-0">
        {count>1&&<div className="flex h-6 items-center justify-between px-2 bg-brand-surface text-[10px] text-brand-sub">
          <button type="button" onClick={()=>setSelected(slot)} className={slot===selected?"text-brand-primary":"text-brand-sub"}>Chart {slot+1}</button>
          <button type="button" onClick={()=>{setSelected(slot);setFocused(focused===slot?null:slot)}} title={focused===slot?"Show all charts":"Focus chart"}>{focused===slot?"Show all":"⛶"}</button>
        </div>}
        <VibePane key={marketCoin+":"+slot} slot={slot} symbol={symbol} marketCoin={marketCoin} height={chartHeight}
          lines={visibleLines} selected={selected===slot} onSelect={()=>setSelected(slot)}
          onUnavailable={stableUnavailable} onReady={ready}/>
      </div>)}
    </div>
    {position&&<div className="flex flex-wrap items-center gap-2 px-2 py-1.5 border-t border-brand-border bg-brand-surface text-[11px]">
      <span className={position.type==="LONG"?"text-brand-profit":"text-brand-loss"}>{position.type}</span>
      <span className="text-brand-sub">{fmt(position.size)} {symbol} @ {position.metricAvailability?.entry===false?"—":fmt(position.entryPrice)}</span>
      {position.metricAvailability?.pnl!==false&&Number.isFinite(position.unrealizedPnl)&&<span className={position.unrealizedPnl>=0?"text-brand-profit":"text-brand-loss"}>PnL {position.unrealizedPnl>=0?"+":""}{fmt(position.unrealizedPnl)} USDC</span>}
      <button type="button" onClick={()=>onRequestClose(position)} className="ml-auto rounded border border-brand-loss/50 text-brand-loss px-2 py-1 font-bold" title="Review a partial or full close in the existing confirmation modal">Close…</button>
    </div>}
    <div role="separator" aria-label="Drag to resize chart height" aria-orientation="horizontal" tabIndex={0}
      className="hidedex-vibe-resize" title="Drag up/down to resize all chart panes"
      onPointerDown={beginResize} onPointerMove={moveResize} onPointerUp={endResize}
      onPointerCancel={endResize}
      onKeyDown={event=>{
        if(event.key==="ArrowUp"||event.key==="ArrowDown"){
          event.preventDefault();adjustHeight(event.key==="ArrowUp"?-20:20);
        }
      }}>
      <span className="text-[9px]">▲</span><span className="grip"/><span className="text-[9px]">▼</span>
      <span className="hidden sm:inline">{resizing?`${chartHeight}px`:"Drag height"}</span>
    </div>

  </div>;
}
