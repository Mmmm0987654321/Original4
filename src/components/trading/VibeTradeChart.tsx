/**
 * Optional VibeChart engine for HideDex's existing trading terminal.
 * Pure chart and UI: all order execution stays in the original order form
 * and ClosePositionModal, never inside the chart instance.
 */
import React,{useCallback,useEffect,useMemo,useRef,useState} from "react";
import {Chart,type SavedChart} from "vibechart";
import {installVolumeDenomination,trimPriceAxisZeros} from "../../lib/chartDisplayPrefs";
import {FRESH_CANDLE_SPACING,FRESH_RIGHT_OFFSET,savedCandleSpacing,readManualViewport,saveChartViewport,restoreManualViewport,type ViewportSavedChart} from "../../lib/chartViewportPrefs";
import type {ChartPriceLine} from "../../lib/chartLines";
import type {Position} from "../../types";
import type {ChartLineAction} from "./ChartPositionHud";
import ChartRiskRewardOverlay,{type RiskRewardDraft,type RiskRewardLayout} from "./ChartRiskRewardOverlay";
import {installNativePositionLabels} from "../../lib/nativePositionLabels";
import {installChartDrawingHandleTargets} from "../../lib/chartDrawingHandleTargets";
import {priceToTargetValue} from "../../lib/chartTriggerTargets";
import {validateChartTrigger} from "../../lib/chartTradingSafety";
import {installNativePositionSizingTracking} from "../../lib/nativePositionSizing";
import {VibeMarketDatafeed} from "../../lib/vibeMarketDatafeed";
import {ensureSingleUseDrawingMode} from "../../lib/chartDrawingToolMode";
import {lastPriceEdgePlacement} from "../../lib/chartLastPriceEdge";
import {installPositionDrawingInteractionGuard} from "../../lib/chartPositionDrawingGuard";
import {enableTouchPanAcrossPositionDrawings} from "../../lib/chartRiskRewardTouchPan";
import {installSelectedPositionTapDismiss} from "../../lib/chartSelectedPositionTapDismiss";
import {installReliableLegendTouchActions,installIndicatorLegendControls,repairSavedIndicatorIds,installUniqueIndicatorIds} from "../../lib/chartLegendTouchActions";
import {installChartDisclosureControls} from "../../lib/chartDisclosureControls";
import {installVolumeLegendControls} from "../../lib/chartVolumeLegendControls";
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
    // Keep the native price-axis last-value badge green/red. Make ONLY the
    // in-pane current-price guide neutral/dotted so it cannot be mistaken for
    // a green Take Profit trigger.
    symbol:{precision,priceLine:{visible:true,width:1,style:1,color:theme.mode==="light"?"#94a3b8":"#667586"}},
    volume:{upColor:"rgba(8,153,129,0.34)",downColor:"rgba(242,54,69,0.34)",overlay:true,scaleMargins:{top:0.83,bottom:0}},
  });
  // Force the native canvas to repaint after a browser/theme palette change.
  chart.requestRender("layout");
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
/** Show an SL-only visual draft from ENTRY even before it crosses MARK.
 * Exchange validation remains unchanged and invalid drafts cannot submit. */
function slVisualOnly(position:Position|null|undefined,kind:"tp"|"sl",price:number):boolean{
  if(kind!=="sl"||!position||position.status==="CLOSED"||!(Number(position.size)>0)||
     position.metricAvailability?.entry===false||!Number.isFinite(price)||price<=0)return false;
  const entry=Number(position.entryPrice);
  return Number.isFinite(entry)&&entry>0&&
    (position.type==="LONG"?price<entry:price>entry);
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
  const riskPanTimer=useRef<ReturnType<typeof setInterval>|null>(null);
  const riskPanAt=useRef<{kind:"tp"|"sl";y:number}|null>(null);
  const stopRiskPan=()=>{
    riskPanAt.current=null;
    if(riskPanTimer.current!==null){clearInterval(riskPanTimer.current);riskPanTimer.current=null}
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
      // A TP/SL preview must not erase a deliberately manual candle scale.
      if(previous.auto)raw.setAutoScale(true);
      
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
  const dragOriginRef=useRef<{pointerId:number;startY:number;kind:"tp"|"sl";id:string;moved:boolean}|null>(null);
  const dragCurrentRef=useRef<{kind:"tp"|"sl";id:string;price:number;y:number}|null>(null);
  const [dragPreview,setDragPreview]=useState<{kind:"tp"|"sl";id:string;price:number;y:number;visualOnly?:boolean}|null>(null);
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
    dragOriginRef.current={pointerId:event.pointerId,startY:event.clientY,kind:mark.kind,id:mark.key,moved:false};
    dragCurrentRef.current=null;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveLineDrag=(event:React.PointerEvent<HTMLButtonElement>)=>{
    const start=dragOriginRef.current;
    if(!start||event.pointerId!==start.pointerId)return;
    event.stopPropagation();
    if(!start.moved&&Math.abs(event.clientY-start.startY)<5)return;
    start.moved=true;
    const chart=chartRef.current;
    const host=mountRef.current;
    const pane=host?.querySelector<HTMLElement>(".vc-pane");
    if(!chart||!host||!pane)return;
    const paneRect=pane.getBoundingClientRect();
    if(paneRect.height<=40)return;
    const y=Math.max(8,Math.min(paneRect.height-8,event.clientY-paneRect.top));
    try{
      const price=chart.priceScale("main","right").raw.yToPrice(y);
      // Confirmed-order dragging MUST enforce the same direction guard as
      // quick-create buttons and the final exchange order confirmation.
      // Clear the previous valid point when the finger crosses the boundary.
      if(!positionRef.current||validateChartTrigger(positionRef.current,start.kind,price)){
        // Draw the red SL zone while dragging towards the loss side of ENTRY,
        // even if MARK has not been crossed. Never retain an invalid order draft.
        dragCurrentRef.current=null;
        setDragPreview(slVisualOnly(positionRef.current,start.kind,price)
          ?{kind:start.kind,id:start.id,price,
            y:paneRect.top-host.getBoundingClientRect().top+y,visualOnly:true}
          :null);
        return;
      }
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
    if(start.moved){
      // An invalid drag must not turn into a synthetic click that opens an
      // editor with a previously confirmed (or wrong-side) trigger price.
      suppressLineClick.current=true;
      if(draft&&onLineAction&&positionRef.current&&
         !validateChartTrigger(positionRef.current,draft.kind,draft.price))
        onLineAction(draft.kind,draft.id,draft.price,true);
    }
  };
  const cancelLineDrag=(event:React.PointerEvent<HTMLButtonElement>)=>{
    event.stopPropagation();
    dragOriginRef.current=null;
    dragCurrentRef.current=null;
    setDragPreview(null);
  };
  // Position-line TP/SL: left-side compact handles, not a floating action bar.
  // The gesture is a draft only. Releasing it opens the pre-existing protected
  // price editor; it never sends a live order from a pointer event.
  const quickDragRef=useRef<{id:string;kind:"tp"|"sl";pointerId:number;startY:number;moved:boolean}|null>(null);
  const quickValueRef=useRef<{kind:"tp"|"sl";id:string;price:number}|null>(null);
  const suppressQuickClickRef=useRef(false);
  const beginQuickProtection=(event:React.PointerEvent<HTMLButtonElement>,kind:"tp"|"sl",line:DrawLine)=>{
    event.stopPropagation();
    if(event.pointerType==="mouse"&&event.button!==0)return;
    suppressQuickClickRef.current=false;
    quickValueRef.current=null;
    quickDragRef.current={id:line.key,kind,pointerId:event.pointerId,startY:event.clientY,moved:false};
    try{event.currentTarget.setPointerCapture(event.pointerId)}catch{}
  };
  const moveQuickProtection=(event:React.PointerEvent<HTMLButtonElement>)=>{
    const start=quickDragRef.current;
    if(!start||start.pointerId!==event.pointerId)return;
    event.stopPropagation();
    if(!start.moved&&Math.abs(event.clientY-start.startY)<5)return;
    start.moved=true;
    const chart=chartRef.current,host=mountRef.current,p=positionRef.current;
    const pane=host?.querySelector<HTMLElement>(".vc-pane");
    if(!chart||!host||!pane||!p)return;
    const r=pane.getBoundingClientRect();
    if(r.height<=40)return;
    const y=Math.max(6,Math.min(r.height-6,event.clientY-r.top));
    try{
      const price=chart.priceScale("main","right").raw.yToPrice(y);
      // The same entry + mark constraints apply before and after TP/SL has
      // been confirmed; neither handler may preview an inverted protection.
      if(validateChartTrigger(p,start.kind,price)){
        // Visual-only SL can begin at ENTRY; confirmation still requires
        // validateChartTrigger, so crossing MARK cannot send an invalid order.
        quickValueRef.current=null;
        setDragPreview(slVisualOnly(p,start.kind,price)
          ?{kind:start.kind,id:start.id,price:Number(price.toPrecision(9)),
            y:r.top-host.getBoundingClientRect().top+y,visualOnly:true}
          :null);
        return;
      }
      const adjusted=Number(price.toPrecision(9));
      quickValueRef.current={id:start.id,kind:start.kind,price:adjusted};
      setDragPreview({kind:start.kind,id:start.id,price:adjusted,
        y:r.top-host.getBoundingClientRect().top+y});
    }catch{/* Invalid viewport or price never changes order state. */}
  };
  const endQuickProtection=(event:React.PointerEvent<HTMLButtonElement>)=>{
    const start=quickDragRef.current;
    if(!start||start.pointerId!==event.pointerId)return;
    event.stopPropagation();
    quickDragRef.current=null;
    try{if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId)}catch{}
    const value=quickValueRef.current;
    quickValueRef.current=null;
    setDragPreview(null);
    if(start.moved){
      suppressQuickClickRef.current=true;
      if(value&&positionRef.current&&
         !validateChartTrigger(positionRef.current,value.kind,value.price))
        onLineAction?.(value.kind,value.id,value.price,true);
    }
  };
  const cancelQuickProtection=(event:React.PointerEvent<HTMLButtonElement>)=>{
    event.stopPropagation();quickDragRef.current=null;quickValueRef.current=null;setDragPreview(null);
  };
  const tapQuickProtection=(event:React.MouseEvent<HTMLButtonElement>,kind:"tp"|"sl",line:DrawLine)=>{
    event.stopPropagation();
    if(suppressQuickClickRef.current){suppressQuickClickRef.current=false;return;}
    // No drag: the same verified editor lets the user type an exact TP/SL price.
    onLineAction?.(kind,line.key,line.price);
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
    // Real positions repaint their interactive React badges every price tick.
    // While the native canvas is placing a drawing, defer those overlay DOM
    // updates so touch capture and the drawing points cannot be interrupted.
    if(chart.activeTool||chart.drawings.creating)return;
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
        const width=Math.max(100,Math.min(148,plotWidth*.33));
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
      if(action==="up"){raw.scrollByPixels(-34);}
      else if(action==="down"){raw.scrollByPixels(34);}
      else if(action==="taller"){raw.scaleAround(mid,.84);}
      else if(action==="shorter"){raw.scaleAround(mid,1.19);}
      else if(action==="wider")time.zoomIn();
      else if(action==="narrower")time.zoomOut();
      else if(action==="left"||action==="right"){
        const range=time.getVisibleLogicalRange();
        if(range){const shift=action==="left"?-8:8;time.setVisibleLogicalRange(range.from+shift,range.to+shift)}
      }else if(action==="auto"){price.setAutoScale(true);}
      else if(action==="center"){time.scrollToRealtime();price.setAutoScale(true);}
      else if(action==="reset"){chart.resetView();}
      chart.requestRender("full");
      requestAnimationFrame(paint);
      try{localStorage.setItem(storageKey,JSON.stringify(saveChartViewport(chart,riskScaleBefore.current)))}catch{}
    }catch{/* UI controls must never interfere with order state. */}
  },[paint,storageKey]);
  useEffect(()=>{
    const el=mountRef.current;
    if(!el)return;
    let cancelled=false,chart:Chart|null=null;
    let datafeed:VibeMarketDatafeed|null=null;
    let timer:ReturnType<typeof setTimeout>|null=null;
    const disposers:Array<()=>void>=[];
    // Only the toolbar's *actual* symbol control can open HideDex's
    // per-chart market chooser. The name inside the price plot is read-only.
    const chartHost=el.closest<HTMLElement>(".hidedex-vibe-host");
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
    // Menu-open highlighting is UI feedback only. Native vc-active is reserved
    // for a drawing tool the user has actually selected.
    let openGroupButton:HTMLButtonElement|null=null;
    let portaledToolFlyout:HTMLElement|null=null;
    const showGroupPreview=(button:HTMLButtonElement|null)=>{
      openGroupButton?.classList.remove("hidedex-tool-group-open");
      openGroupButton=button;
      openGroupButton?.classList.add("hidedex-tool-group-open");
    };
    const removeStaleGroupPreview=new MutationObserver(()=>{
      if(portaledToolFlyout&&!portaledToolFlyout.isConnected){
        portaledToolFlyout=null;
        showGroupPreview(null);
      }
    });
    removeStaleGroupPreview.observe(document.body,{childList:true});
    disposers.push(()=>{
      removeStaleGroupPreview.disconnect();
      showGroupPreview(null);
    });
    // One visible button for every native tool group. Keep the hidden
    // arrow's native submenu handlers, including the magnet mode menu.
    const openDrawingGroupOnClick=(event:MouseEvent)=>{
      const target=event.target;
      if(!(target instanceof Element))return;
      const group=target.closest<HTMLElement>(".vc-left-toolbar .vc-tool-group");
      const toolButton=group?.querySelector<HTMLButtonElement>(":scope > .vc-tool-btn");
      if(!toolButton||!el.contains(toolButton))return;
      const arrow=group?.querySelector<HTMLElement>(":scope > .vc-tool-arrow-zone");
      // Standalone favorites, zoom, lock, etc. keep their normal clicks.
      if(!arrow||target.closest(".vc-tool-arrow-zone"))return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if(arrow.hasAttribute("title")||toolButton.classList.contains("vc-cursor-btn")){
        showGroupPreview(toolButton);
        // Crosshair starts as the native default, not as an explicit selection.
        if(toolButton.classList.contains("vc-cursor-btn"))chartHost?.setAttribute("data-cursor-interacted","true");
        arrow.dispatchEvent(new MouseEvent("mouseenter"));
      }else{
        // Magnet's native menu opens on click, not mouseenter; all three
        // choices (weak, strong, off) remain accessible with one button.
        arrow.click();
      }
    };
    el.addEventListener("click",openDrawingGroupOnClick,true);
    disposers.push(()=>el.removeEventListener("click",openDrawingGroupOnClick,true));
    // Cancel an explicitly selected drawing tool when the user taps somewhere
    // other than its toolbar group, the canvas, or its native options flyout.
    // Do not intercept taps inside the canvas: those place the actual drawing.
    const dismissToolbarOnOutside=(event:PointerEvent)=>{
      const target=event.target;
      if(!(target instanceof Element))return;
      const localTool=el.contains(target)&&target.closest(".vc-pane,.vc-tool-group,.vc-tool-flyout,.vc-floating-toolbar");
      const portalTool=target.closest(".hidedex-vibe-tool-flyout");
      if(portalTool){
        // Selecting a menu item replaces the preview with VibeChart's real active state.
        showGroupPreview(null);
        return;
      }
      if(localTool){
        if(target.closest(".vc-pane"))showGroupPreview(null);
        return;
      }
      showGroupPreview(null);
      chartHost?.removeAttribute("data-cursor-interacted");
      if(chart?.activeTool)chart.setTool(null);
    };
    document.addEventListener("pointerdown",dismissToolbarOnOutside,true);
    disposers.push(()=>{
      document.removeEventListener("pointerdown",dismissToolbarOnOutside,true);
      chartHost?.removeAttribute("data-cursor-interacted");
    });
    const clearGroupPreviewOnEscape=(event:KeyboardEvent)=>{
      if(event.key==="Escape")showGroupPreview(null);
    };
    document.addEventListener("keydown",clearGroupPreviewOnEscape,true);
    disposers.push(()=>document.removeEventListener("keydown",clearGroupPreviewOnEscape,true));
    el.addEventListener("click",handleSymbolClick,true);
    el.addEventListener("keydown",handleSymbolKey,true);
    disposers.push(()=>{
      el.removeEventListener("click",handleSymbolClick,true);
      el.removeEventListener("keydown",handleSymbolKey,true);
    });
    const popupNodes=new Set<HTMLElement>();
    const popupOwners=new WeakMap<HTMLElement,Element|null>();
    let lastPopupTrigger:Element|null=null;
    let lastPopupTriggerAt=0;
    let suppressReopen:Element|null=null;
    let suppressReopenAt=0;
    const ownedActivePopups=()=>Array.from(popupNodes).filter(n=>n.isConnected);
    const closeNativeMenus=()=>{
      // Upstream menu/flyout owners listen for Escape on document. A raw
      // .remove() leaves native open-menu state stale and breaks later opens.
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
    };
    const nativeDialogClose=(node:HTMLElement)=>{
      node.querySelector<HTMLButtonElement>(".vc-dialog-close")?.click();
    };
    const popupOutsidePointerDown=(event:PointerEvent)=>{
      const target=event.target;
      if(!(target instanceof Element))return;
      const popups=ownedActivePopups();
      if(!popups.length)return;
      if(popups.some(n=>n.classList.contains("vc-dialog-backdrop")?
        !!n.querySelector(".vc-dialog")?.contains(target):n.contains(target)))return;
      const opener=target.closest(".vc-left-toolbar .vc-tool-btn,.vc-top-toolbar .vc-btn");
      if(opener&&popups.some(n=>popupOwners.get(n)===opener)){
        suppressReopen=opener;suppressReopenAt=Date.now();
      }
      if(popups.some(n=>n.matches(".vc-menu,.vc-tool-flyout")))closeNativeMenus();
      for(const node of popups)if(node.classList.contains("vc-dialog-backdrop"))nativeDialogClose(node);
    };
    const popupClickCapture=(event:MouseEvent)=>{
      const target=event.target;
      if(!(target instanceof Element))return;
      if(suppressReopen){
        const same=suppressReopen.contains(target)&&Date.now()-suppressReopenAt<900;
        suppressReopen=null;
        if(same){event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();return;}
      }
      const opener=target.closest(".vc-left-toolbar .vc-tool-btn,.vc-top-toolbar .vc-btn,.vc-legend-btn");
      if(opener&&el.contains(opener)){lastPopupTrigger=opener;lastPopupTriggerAt=Date.now();}
    };
    // Close the native indicator picker only after VibeChart fires
    // indicatorAdded. The previous DOM/microtask count often fired before
    // the actual native add, leaving the dialog stuck on Android.
    const closeIndicatorPickerAfterAdd=()=>{
      requestAnimationFrame(()=>{
        if(cancelled)return;
        for(const popup of ownedActivePopups()){
          if(popup.classList.contains("vc-dialog-backdrop")&&popup.querySelector(".vc-ind-dialog")){
            nativeDialogClose(popup);
          }
        }
      });
    };
    document.addEventListener("pointerdown",popupOutsidePointerDown,true);
    document.addEventListener("click",popupClickCapture,true);
    disposers.push(()=>{
      document.removeEventListener("pointerdown",popupOutsidePointerDown,true);
      document.removeEventListener("click",popupClickCapture,true);
    });
    let volumeDisplay:ReturnType<typeof installVolumeDenomination>|undefined;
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
      const isFlyout=node.classList.contains("vc-tool-flyout");
      if(!isDialog&&!isMenu&&!isFlyout)return;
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
      if(isDialog){
        node.classList.add("hidedex-vibe-dialog-backdrop");
        volumeDisplay?.attachSettings(node);
      }
      else if(isFlyout){
        // The native flyout is normally clipped by the chart's overflow:hidden.
        // Portal only its presentation; native rows and handlers stay intact.
        node.classList.add("hidedex-vibe-tool-flyout");
        portaledToolFlyout=node;
        const width=Math.min(Math.max(rect.width,220),innerWidth-16);
        const height=Math.min(rect.height,innerHeight*.72,520);
        node.style.left=Math.max(8,Math.min(rect.left,innerWidth-width-8))+"px";
        node.style.top=Math.max(8,Math.min(rect.top,innerHeight-height-8))+"px";
        node.style.width=width+"px";
      }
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
      popupOwners.set(node,Date.now()-lastPopupTriggerAt<1000?lastPopupTrigger:null);
      popupNodes.add(node);
      document.body.appendChild(node);
    };
    const popupWatcher=new MutationObserver(records=>{
      for(const record of records)for(const added of Array.from(record.addedNodes)){
        if(!(added instanceof HTMLElement))continue;
        if(added.matches(".vc-dialog-backdrop,.vc-menu,.vc-tool-flyout"))portalPopup(added);
        added.querySelectorAll<HTMLElement>(".vc-dialog-backdrop,.vc-menu,.vc-tool-flyout").forEach(portalPopup);
      }
    });
    popupWatcher.observe(el,{subtree:true,childList:true});
    disposers.push(()=>{
      popupWatcher.disconnect();
      // Library may already have removed some of these on dialog close.
      for(const popup of popupNodes)popup.remove();
      popupNodes.clear();
    });
    let pendingManualViewport:ReturnType<typeof readManualViewport>;
    const persist=()=>{
      if(!chart||cancelled)return;
      try{
        const value=JSON.stringify(saveChartViewport(chart,riskScaleBefore.current,pendingManualViewport));
        if(value.length<1_000_000)localStorage.setItem(storageKey,value);
      }catch{/* Some browsers block localStorage. */}
    };
    const schedule=()=>{
      if(timer)clearTimeout(timer);
      timer=setTimeout(persist,350);
    };
    try{
      // VibeChart cannot serialize a manual price range itself. Keep its
      // initial auto-scale safe, then restore a separately validated range
      // once matching candles load. Never disable auto-scale without data.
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
          const state=JSON.parse(saved) as ViewportSavedChart;
          if(state.version===1&&(state.symbol===displayTicker||state.symbol===marketCoin)&&Array.isArray(state.drawings)&&state.drawings.length<1000){
            pendingManualViewport=readManualViewport(state);
            restored={
              ...state,
              symbol:displayTicker,
              indicators:repairSavedIndicatorIds(state.indicators),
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
                barSpacing:savedCandleSpacing(state.timeScale.barSpacing),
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
        timeScale:{minBarSpacing:0.18,...(!restored?{barSpacing:FRESH_CANDLE_SPACING,rightOffset:FRESH_RIGHT_OFFSET}:{})},
        symbolSettings:{precision:pricePrecision},
        ...(restored?{savedData:restored}:{}),
        toolbar:{symbolSearch:false,compare:false},
        handleScroll:{mouseWheel:true,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:false},
        handleScale:{mouseWheel:true,pinch:true,axisPressedMouseMove:{time:true,price:true},axisDoubleClickReset:{time:true,price:true}},
      });
      chartRef.current=chart;
      // Enlarge visible handles AND clickable anchors on every editable drawing.
      // Prices, drag semantics, wallet positions and orders remain native.
      disposers.push(installChartDrawingHandleTargets(chart));
      volumeDisplay=installVolumeDenomination(chart,displayTicker);
      disposers.push(volumeDisplay.dispose);
      // Keep each restored/new native indicator independently addressable.
      disposers.push(installUniqueIndicatorIds(chart));
      disposers.push(installIndicatorLegendControls(el));
      // Start one-shot, but an explicit tap on the native Pencil button may
      // enable repeat mode. Never immediately undo the user's choice.
      ensureSingleUseDrawingMode(chart.drawings);
      disposers.push(chart.subscribe("toolChanged",()=>showGroupPreview(null)));
      const updateDrawingUtilityState=()=>{
        const buttons=el.querySelectorAll<HTMLButtonElement>(".vc-left-toolbar-inner > .vc-tool-btn");
        if(!chart||buttons.length<8)return;
        for(const [button,pressed,label] of [
          [buttons[buttons.length-5],chart.drawings.stayInDrawingMode,"Stay in drawing mode"],
          [buttons[buttons.length-4],chart.drawings.lockAll,"Lock all drawings"],
          [buttons[buttons.length-3],chart.drawings.hideAll,"Hide all drawings"],
        ] as const){
          button.setAttribute("aria-pressed",String(pressed));
          button.setAttribute("aria-label",label+(pressed?" (on)":" (off)"));
          button.title=label+(pressed?" (on)":" (off)");
        }
      };
      const scheduleDrawingUtilityState=()=>{requestAnimationFrame(updateDrawingUtilityState);};
      el.addEventListener("click",scheduleDrawingUtilityState,true);
      disposers.push(()=>el.removeEventListener("click",scheduleDrawingUtilityState,true));
      disposers.push(chart.drawings.changed.subscribe(scheduleDrawingUtilityState));
      scheduleDrawingUtilityState();
      // Position badges capture pointers for real TP/SL/Close actions. A
      // drawing tool must instead own the plot, even on markets with a LIVE
      // position. Immediately pass gestures through the badges while drawing;
      // restore normal position controls as soon as the tool finishes/cancels.
      disposers.push(installPositionDrawingInteractionGuard(chartHost,chart,()=>{
        requestAnimationFrame(paint);
      }));
      // Important on HYPE (not just SOL): old saved Long/Short scenario
      // rectangles can span most of the pane. Their body hit-test steals
      // mobile panning even when NO drawing tool is active. Keep handle drags
      // and single-tap edit, but let finger movement pan the candles.
      disposers.push(enableTouchPanAcrossPositionDrawings(el,chart));
      // The chart library rebuilds its live legend during price updates.
      // A mobile tap can lose its native click when the button is replaced
      // between pointerdown and pointerup; delegate only Settings/More touch taps
      // to the CURRENT native button without inventing new chart actions.
      disposers.push(installReliableLegendTouchActions(el));
      const concisePositionStyle={compact:true,alwaysShowStats:false,showPriceLabels:false,fontSize:10,
        labelTextColor:"#ffffff",labelBackgroundColor:"#19232d",
        // Native defaults fabricate a $1,000 account and 25% risk. Hide all
        // monetary scenarios until the user explicitly sets BOTH Inputs.
        accountSize:0,risk:0,hidedexAccountEntered:false,hidedexRiskEntered:false};
      // VibeChart exposes per-tool defaults; use its native compact option.
      chart.drawings.setTemplate("long_position",concisePositionStyle);
      chart.drawings.setTemplate("short_position",concisePositionStyle);
      disposers.push(installNativePositionSizingTracking(chart.drawings,()=>chart?.requestRender("full")));
      // A position drawing is only a scenario, never proof of an OPEN position.
      // Real orders and position overlays are exclusively sourced from wallet data.
      // A selected drawing's native toolbar contains the working Settings,
      // Delete, Lock, Colour and More buttons. Keep it in a stable spot when
      // prices/visible range change, instead of jumping above/below the target.
      // Desktop grip drag is still supported as an explicit user override.
      const toolbarGripDown=(event:MouseEvent)=>{
        if(event.button!==0)return;
        const target=event.target;
        if(!(target instanceof Element)||!target.closest(".vc-floating-toolbar .vc-ft-grip"))return;
        const bar=target.closest<HTMLElement>(".vc-floating-toolbar");
        if(!bar||!el.contains(bar))return;
        const left=bar.offsetLeft,top=bar.offsetTop;
        bar.style.left=left+"px";
        bar.style.top=top+"px";
        bar.classList.add("hidedex-floating-user-drag");
      };
      el.addEventListener("mousedown",toolbarGripDown,true);
      disposers.push(()=>el.removeEventListener("mousedown",toolbarGripDown,true));
      disposers.push(chart.drawings.selectionChanged.subscribe(()=>{
        const bar=el.querySelector<HTMLElement>(".vc-floating-toolbar");
        bar?.classList.remove("hidedex-floating-user-drag");
      }));
      const refreshNativeLabels=()=>{if(chart)for(const d of chart.drawings.drawings)installNativePositionLabels(d)};
      refreshNativeLabels();
      disposers.push(chart.subscribe("drawingCreated",drawing=>installNativePositionLabels(drawing)));
      disposers.push(chart.drawings.changed.subscribe(refreshNativeLabels));
      const clearNativeDetailsOnOutside=(event:PointerEvent)=>{
        const selectedDrawing=chart?.drawings.selected;
        if(selectedDrawing?.type!=="long_position"&&selectedDrawing?.type!=="short_position")return;
        const target=event.target;
        if(!(target instanceof Element))return;
        // Native drawing gestures in the plot keep working. Actions outside
        // the drawing viewport dismiss descriptive labels immediately.
        if(target.closest(".vc-dialog-backdrop,.vc-dialog,.hidedex-vibe-menu,.vc-floating-toolbar,.vc-popover,.vc-dropdown,.vc-color-popup"))return;
        if(el.contains(target)&&(target.closest(".vc-pane")||
          target.closest(".vc-floating-toolbar")))return;
        chart?.drawings.select(null);
        if(chart)chart.drawings.hovered=null;
        chart?.requestRender("full");
          };
      document.addEventListener("pointerdown",clearNativeDetailsOnOutside,true);
      disposers.push(()=>document.removeEventListener("pointerdown",clearNativeDetailsOnOutside,true));
      // A single-touch native Long/Short drawing can be created between
      // pointerdown and pointerup. Never deselect the newly created drawing
      // with the old selected-position hide handler (HYPE-only regression).
      disposers.push(installSelectedPositionTapDismiss(el,chart));
      // Native toolbar owns selection, edit, delete and visibility. Persist
      // the library's own drawing changes without a parallel React toolbar.
      disposers.push(chart.drawings.changed.subscribe(schedule));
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
        pane?:{id:string};
        scale?:{mode:string};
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
            // Only the actual main right-hand price axis: leave oscillators,
            // percentage scales, countdowns, and precise candle data untouched.
            const label=axis.pane?.id==="main"&&(axis.scale?.mode==="normal"||axis.scale?.mode==="logarithmic")
              ?trimPriceAxisZeros(text):text;
            if(limit===undefined)drawText(label,x,y);
            else drawText(label,x,y,limit);
            ctx.font=previousFont;
          };
          compactedAxes.add(axis);
          patched=true;
        }
        if(patched)chart.requestRender("layout");
      };
      compactPriceAxes();
      disposers.push(chart.subscribe("indicatorAdded",()=>requestAnimationFrame(compactPriceAxes)));
      disposers.push(chart.subscribe("indicatorAdded",closeIndicatorPickerAfterAdd));
      disposers.push(chart.subscribe("indicatorRemoved",()=>requestAnimationFrame(compactPriceAxes)));
      // Restore VibeChart's native bottom range presets and their candle mapping.
      // No custom popup or per-click interception.
      // OHLC stays available to traders, but its long text is collapsed
      // on narrow mobile charts by default. The native live values are never
      // duplicated or replaced; we only show/hide their existing DOM node.
      const legendHost=el.closest<HTMLElement>(".hidedex-vibe-host");
      // On touch/desktop, reveal the actual native legend and zoom controls only
      // after user interaction inside the chart. Outside tap/Escape hides them.
      disposers.push(installChartDisclosureControls(legendHost,el));
      let ohlcExpanded=false;
      const setOhlcExpanded=(open:boolean)=>{
        if(ohlcExpanded===open)return;
        ohlcExpanded=open;
        legendHost?.setAttribute("data-ohlc-expanded",String(open));
        const toggle=el.querySelector<HTMLButtonElement>(".hidedex-ohlc-toggle");
        toggle?.setAttribute("aria-expanded",String(open));
        toggle?.setAttribute("aria-label",(open?"Hide":"Show")+" candle Open, High, Low and Close prices");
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
              setOhlcExpanded(!ohlcExpanded);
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
      };
      // Capture one reliable tap before native redraws or stopPropagation.
      // The helper only reveals real Volume actions and restores hidden volume.
      if(legendHost)disposers.push(installVolumeLegendControls(legendHost,el,chart));
      const ohlcCloseOutside=(event:PointerEvent)=>{
        if(!ohlcExpanded)return;
        const target=event.target;
        // Tapping the toggle must still toggle; tapping OHLC values may select text.
        if(target instanceof Element&&legendHost?.contains(target)&&
          target.closest(".hidedex-ohlc-toggle,.vc-legend-main .vc-legend-values"))return;
        setOhlcExpanded(false);
      };
      const ohlcCloseEscape=(event:KeyboardEvent)=>{
        if(event.key==="Escape")setOhlcExpanded(false);
      };
      document.addEventListener("pointerdown",ohlcCloseOutside,true);
      document.addEventListener("keydown",ohlcCloseEscape,true);
      const labelObserver=new MutationObserver(decorateLegend);
      labelObserver.observe(el,{childList:true,subtree:true});
      disposers.push(()=>{
        labelObserver.disconnect();
        document.removeEventListener("pointerdown",ohlcCloseOutside,true);
        document.removeEventListener("keydown",ohlcCloseEscape,true);
        legendHost?.removeAttribute("data-ohlc-expanded");
      });
      legendHost?.setAttribute("data-ohlc-expanded","false");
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
      // VibeChart's mobile touch pan handles only X; when the right-hand price
      // scale is manually zoomed, permit a deliberate vertical drag in the plot.
      // Native horizontal drag/pinch/drawings retain their own handlers.
      let plotTouch:{
        identifier:number;paneId:string;startX:number;startY:number;
        lastY:number;direction:"pending"|"vertical"|"horizontal";
      }|null=null;
      const plotTouchStart=(event:TouchEvent)=>{
        plotTouch=null;
        if(!chart||event.touches.length!==1||chart.activeTool||
          chart.drawings.creating)return;
        const pane=event.target instanceof Element?event.target.closest<HTMLElement>(".vc-pane"):null;
        if(!pane||!el.contains(pane))return;
        const paneId=pane.dataset.pane||"main";
        const scale=chart.priceScale(paneId,"right").raw;
        if(scale.isAutoScale||!scale.priceRange())return;
        const point=event.touches[0];
        // Blank plot space can pan vertically even while a drawing remains
        // selected. A touch ON that selected drawing instead belongs to its
        // native body/handle drag, never the price-scale pan.
        if(chart.drawings.selected){
          const bounds=pane.getBoundingClientRect();
          try{
            const hit=chart.drawings.hitTest(point.clientX-bounds.left,point.clientY-bounds.top,paneId);
            if(hit?.drawing===chart.drawings.selected)return;
          }catch{return}
        }
        plotTouch={identifier:point.identifier,paneId,startX:point.clientX,
          startY:point.clientY,lastY:point.clientY,direction:"pending"};
      };
      const plotTouchMove=(event:TouchEvent)=>{
        const gesture=plotTouch;
        if(!gesture||!chart||event.touches.length!==1)return;
        const point=event.touches[0];
        if(point.identifier!==gesture.identifier)return;
        const dy=point.clientY-gesture.lastY;
        gesture.lastY=point.clientY;
        if(gesture.direction==="pending"){
          const totalX=point.clientX-gesture.startX;
          const totalY=point.clientY-gesture.startY;
          if(Math.max(Math.abs(totalX),Math.abs(totalY))<7)return;
          gesture.direction=Math.abs(totalY)>Math.abs(totalX)*1.15?"vertical":"horizontal";
        }
        if(gesture.direction!=="vertical")return;
        event.preventDefault();
        event.stopPropagation(); // Do not also scroll the TIME axis for a vertical drag.
        if(dy===0)return;
        try{
          const scale=chart.priceScale(gesture.paneId,"right").raw;
          if(!scale.isAutoScale){
            scale.scrollByPixels(dy);
            chart.requestRender("full");
            requestAnimationFrame(paint);
          }
        }catch{/* A touch gesture cannot affect trading state. */}
      };
      const plotTouchEnd=(event:TouchEvent)=>{
        if(!plotTouch)return;
        if(Array.from(event.touches).some(point=>point.identifier===plotTouch?.identifier))return;
        plotTouch=null;
        schedule();
      };
      el.addEventListener("touchstart",plotTouchStart,{capture:true,passive:true});
      el.addEventListener("touchmove",plotTouchMove,{capture:true,passive:false});
      el.addEventListener("touchend",plotTouchEnd,true);
      el.addEventListener("touchcancel",plotTouchEnd,true);
      disposers.push(()=>{
        el.removeEventListener("touchstart",plotTouchStart,true);
        el.removeEventListener("touchmove",plotTouchMove,true);
        el.removeEventListener("touchend",plotTouchEnd,true);
        el.removeEventListener("touchcancel",plotTouchEnd,true);
      });
      // The native last-close price label vanishes if manual/auto scaling for
      // historical candles places it ABOVE or BELOW the visible axis.
      // Pin an offscreen directional LAST tag to that same right price axis,
      // without modifying the actual chart series or exchange price.
      let lastPriceBadge:HTMLDivElement|null=null;
      let lastPriceAxis:HTMLElement|null=null;
      let lastPriceFrame=0;
      const updateLastPriceEdge=()=>{
        if(cancelled||!chart)return;
        const axis=el.querySelector<HTMLElement>('.vc-pane-row[data-pane="main"] .vc-price-axis-right');
        if(!axis||axis.clientHeight<36){
          lastPriceBadge?.remove();
          lastPriceBadge=null;lastPriceAxis=null;
          return;
        }
        if(lastPriceAxis!==axis){
          lastPriceBadge?.remove();
          lastPriceAxis=axis;
          lastPriceBadge=document.createElement("div");
          lastPriceBadge.className="hidedex-last-price-edge";
          lastPriceBadge.dataset.testid="chart-last-price-edge";
          lastPriceBadge.setAttribute("aria-label","Latest candle close outside visible price range");
          axis.appendChild(lastPriceBadge);
        }
        const latest=chart.model.mainSeries.lastBar()?.close;
        const y=latest==null?NaN:chart.priceScale("main","right").priceToCoordinate(latest);
        const at=lastPriceEdgePlacement(latest??NaN,y,axis.clientHeight);
        const badge=lastPriceBadge;
        if(!badge)return;
        badge.hidden=!at;
        if(!at)return;
        badge.style.top=at.top+"px";
        badge.dataset.direction=at.edge;
        const value=trimPriceAxisZeros(Number(latest).toLocaleString("en-US",{
          minimumFractionDigits:pricePrecision,maximumFractionDigits:pricePrecision,
        }));
        const label=(at.edge==="above"?"↑ ":"↓ ")+"LAST "+value;
        if(badge.textContent!==label)badge.textContent=label;
        badge.title="Latest candle close "+value+"; not a position, mark price or selected historical candle";
      };
      const scheduleLastPriceEdge=()=>{
        if(lastPriceFrame||cancelled)return;
        lastPriceFrame=requestAnimationFrame(()=>{
          lastPriceFrame=0;
          updateLastPriceEdge();
        });
      };
      disposers.push(chart.model.invalidated.subscribe(scheduleLastPriceEdge));
      disposers.push(chart.subscribe("dataLoaded",scheduleLastPriceEdge));
      disposers.push(chart.subscribe("visibleRangeChanged",scheduleLastPriceEdge));
      disposers.push(()=>{
        if(lastPriceFrame)cancelAnimationFrame(lastPriceFrame);
        lastPriceBadge?.remove();
        lastPriceBadge=null;lastPriceAxis=null;
      });
      scheduleLastPriceEdge();
      // The user's manually positioned Y viewport stays fixed while browsing
      // historical candles. Only explicit axis/plot drags change its center;
      // changing the X range never silently recenters the price scale.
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
      const onPageShow=()=>updateTheme();
      const onVisibility=()=>{if(!document.hidden)updateTheme()};
      window.addEventListener("pageshow",onPageShow);
      document.addEventListener("visibilitychange",onVisibility);
      disposers.push(()=>{
        observer.disconnect();
        window.removeEventListener("pageshow",onPageShow);
        document.removeEventListener("visibilitychange",onVisibility);
      });
      // Coalesce updates to at most one position-label calculation/frame.
      // Empty panes never need this React overlay paint at all.
      let paintFrame=0;
      const repaint=()=>{
        if(cancelled||paintFrame||positionsRef.current.length===0||
          chart?.activeTool||chart?.drawings.creating)return;
        paintFrame=requestAnimationFrame(()=>{
          paintFrame=0;
          if(!cancelled)paint();
        });
      };
      disposers.push(()=>{if(paintFrame)cancelAnimationFrame(paintFrame)});
      for(const event of ["visibleRangeChanged","optionsChanged","indicatorAdded","indicatorRemoved","drawingCreated","drawingRemoved","symbolChanged","intervalChanged","chartTypeChanged"] as const){
        disposers.push(chart.subscribe(event,()=>{
          repaint();
          // Do not schedule expensive full chart serialization on each
          // drag frame; pointerup/touchend/wheel save the final state.
          if(event!=="visibleRangeChanged")schedule();
        }));
      }
      let firstViewportLoad=true;
      disposers.push(chart.subscribe("dataLoaded",({bars})=>{
        if(firstViewportLoad&&bars>0&&chart){
          firstViewportLoad=false;
          const pending=pendingManualViewport;
          pendingManualViewport=undefined;
          if(pending)restoreManualViewport(chart,pending);
          schedule();
        }
        repaint();
      }));
      // If the user acts before the first data request completes, never
      // overwrite that interaction with a delayed saved-range restore.
      const cancelPendingViewport=()=>{pendingManualViewport=undefined};
      for(const event of ["pointerdown","wheel","keydown"])el.addEventListener(event,cancelPendingViewport,true);
      disposers.push(()=>{for(const event of ["pointerdown","wheel","keydown"])el.removeEventListener(event,cancelPendingViewport,true)});
      const finishInteraction=()=>{repaint();schedule()};
      for(const event of ["pointerup","touchend","wheel"])el.addEventListener(event,finishInteraction,{passive:true});
      disposers.push(()=>{for(const event of ["pointerup","touchend","wheel"])el.removeEventListener(event,finishInteraction)});
      // VibeChart already owns the actual canvas ResizeObserver.
      // Our observer only tracks optional order-line overlay positions.
      const resize=new ResizeObserver(repaint);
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
  },[marketCoin,slot,storageKey,paint,onUnavailable,onReady,displayTicker,pricePrecision]);
  const entryPnl=position?.metricAvailability?.pnl===false||!Number.isFinite(position?.unrealizedPnl)
    ?null:Number(position?.unrealizedPnl);
  // Same gross-price P/L equation and availability rules as the protected
  // TP/SL editor. It is an estimate, not a guaranteed realized profit.
  const previewPnl=dragPreview&&position&&position.status!=="CLOSED"
    ?priceToTargetValue(position,"pnl",dragPreview.price):null;
  const previewPnlText=dragPreview?.visualOnly?"SL preview only":previewPnl===null?"P/L —":
    "est. "+(previewPnl>=0?"+":"")+previewPnl.toFixed(2)+" USDC";
  return <div className={`hidedex-vibe-host relative min-w-0 overflow-hidden border border-brand-border bg-brand-bg ${selected?"ring-1 ring-brand-primary/40":""}`} onPointerDown={onSelect}>
    <div ref={mountRef} className="relative w-full min-w-0 overflow-hidden" style={{height}} aria-label={`Vibe chart ${slot+1} ${symbol}`}/>
    {showScaleButton&&<button type="button" aria-label="Price and time scale controls" aria-expanded={scaleOpen}
      title="Price and time scale controls" className="hidedex-vibe-scale-trigger"
      onClick={()=>setScaleOpen(v=>!v)}>↕</button>}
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
        data-chart-position-mark="true"
        data-testid={mark.kind==="entry"?"chart-entry-price-line":"chart-order-price-line"}
        className="absolute"
        style={{top:mark.y,left:mark.left,right:mark.right,borderTopWidth:mark.offscreen?0:1,
          borderTopColor:mark.kind==="entry"?"#4B92FF":mark.color,borderTopStyle:mark.dashed?"dashed":"solid",
          opacity:mark.offscreen?0.68:0.96}}
        >
        {mark.kind==="entry"&&onLineAction
        ?riskDraft?null:<div className="pointer-events-auto absolute right-0 -top-[12px] flex h-6 max-w-none items-center gap-[4px] shadow-sm"
          data-testid="chart-entry-price-control">
          {/* Two small controls sit to the LEFT of the real entry badge.
              Hide each once its confirmed line exists; tap edits in the
              existing modal, dragging previews a price before review. */}
          {position&&position.status!=="CLOSED"&&Number(position.size)>0&&
            (["tp","sl"] as const).filter(kind=>!lines.some(item=>item.kind===kind)&&
              !(Number(kind==="tp"?position.tpPrice:position.slPrice)>0)).map(kind=>
            <button key={kind} type="button"
              data-testid={"chart-position-quick-"+kind}
              aria-label={"Set "+(kind==="tp"?"Take Profit":"Stop Loss")+" for "+symbol+"; tap or drag to choose price"}
              title={(kind==="tp"?"Take Profit":"Stop Loss")+" · Tap to enter or drag to price (confirmation required)"}
              className={"hidedex-position-quick hidedex-position-quick-"+kind+" flex h-6 w-[27px] shrink-0 items-center justify-center rounded border text-[10px] font-bold"}
              style={{touchAction:"none",userSelect:"none"}}
              onPointerDown={event=>beginQuickProtection(event,kind,mark)}
              onPointerMove={moveQuickProtection}
              onPointerUp={endQuickProtection}
              onPointerCancel={cancelQuickProtection}
              onClick={event=>tapQuickProtection(event,kind,mark)}>
              {kind.toUpperCase()}
            </button>)}
          <div className="ml-[3px] grid h-6 w-[188px] max-w-[calc(100vw-115px)] min-w-0 shrink-0 grid-cols-[minmax(0,1fr)_20px] items-stretch">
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
            className="hidedex-position-entry-badge grid h-6 min-w-0 grid-cols-[28px_52px_minmax(0,1fr)] items-center overflow-hidden rounded-l border border-r-0 text-[10px] font-bold tabular-nums hover:brightness-110"
            data-side={position?.type==="SHORT"?"short":"long"}
            style={{touchAction:"none",userSelect:"none"}}>
            <span className="shrink-0 text-center">{position?.type==="SHORT"?"↓":"↑"}</span>
            <span className="hidedex-position-entry-qty min-w-0 truncate whitespace-nowrap border-l border-white/25 px-1 text-left"
              title={fmt(Number(position?.size))}>{fmt(Number(position?.size))}</span>
            <span className="hidedex-position-entry-pnl min-w-0 truncate whitespace-nowrap border-l px-1 text-right"
              title={entryPnl===null?"P/L unavailable":(entryPnl>=0?"+":"")+entryPnl.toFixed(2)+" USD"}
              data-pnl-state={entryPnl===null?"unknown":entryPnl>=0?"profit":"loss"}>
              {entryPnl===null?"P/L —":(entryPnl>=0?"+":"")+entryPnl.toFixed(2)+" USD"}
            </span>
          </button>
          <button type="button" aria-label={"Close only "+symbol+" position (confirmation required)"}
            title="Close selected position only — confirmation required"
            onPointerDown={event=>event.stopPropagation()}
            onClick={event=>{event.stopPropagation();onLineAction("close",mark.key,mark.price)}}
            className="hidedex-position-entry-close flex h-6 w-5 shrink-0 items-center justify-center border text-sm font-bold">
            ×
          </button>
          </div>
        </div>
        :onLineAction&&(mark.kind==="tp"||mark.kind==="sl"||mark.kind==="buy"||mark.kind==="sell")
        ?<div className={"pointer-events-auto absolute right-0 -top-[12px] flex h-6 w-[188px] max-w-[calc(100vw-115px)] min-w-0 items-stretch overflow-hidden rounded border text-[10px] font-bold tabular-nums shadow-sm "+((mark.kind==="tp"||mark.kind==="sl")?"hidedex-protection-level hidedex-protection-"+mark.kind:"bg-brand-surface")}
          style={{borderColor:mark.color,
            opacity:dragPreview?.id===mark.key?.9:1}}>
          <button type="button" title={"Manage "+mark.label+" — confirm exchange changes"}
            aria-label={"Edit "+(mark.kind==="tp"?"TP":mark.kind==="sl"?"SL":mark.label)+" at "+fmt(mark.price)}
            onPointerDown={event=>beginLineDrag(event,mark)}
            onPointerMove={moveLineDrag}
            onPointerUp={endLineDrag}
            onPointerCancel={cancelLineDrag}
            onClick={event=>{
              event.stopPropagation();
              if(suppressLineClick.current){suppressLineClick.current=false;return}
              onLineAction(mark.kind,mark.key,mark.price);
            }}
            className="grid h-full min-w-0 flex-1 grid-cols-[28px_52px_minmax(0,1fr)] items-center overflow-hidden text-left"
            style={{touchAction:mark.kind==="tp"||mark.kind==="sl"?"none":"manipulation",
              cursor:mark.offscreen?"pointer":mark.kind==="tp"||mark.kind==="sl"?"ns-resize":"pointer",
              color:mark.kind==="tp"||mark.kind==="sl"?"#ffffff":mark.color}}>
            <span className="shrink-0 text-center">
              {mark.offscreen==="above"?"↑":mark.offscreen==="below"?"↓":mark.kind==="tp"?"TP":mark.kind==="sl"?"SL":mark.kind==="buy"?"B":"S"}
            </span>
            {(mark.kind==="tp"||mark.kind==="sl")&&position&&Number.isFinite(position.entryPrice)&&position.entryPrice>0&&Number(position.size)>0
              ?<>
                <span className="min-w-0 truncate whitespace-nowrap border-l border-white/25 px-1 text-left"
                  title={fmt(Number(position.size))}>{fmt(Number(position.size))}</span>
                <span className="min-w-0 truncate whitespace-nowrap border-l border-white/25 px-1 text-right"
                  title="Estimated gross P/L excludes fees and funding">
                  {((position.type==="LONG"?1:-1)*(mark.price-position.entryPrice)*Number(position.size))>=0?"+":""}
                  {((position.type==="LONG"?1:-1)*(mark.price-position.entryPrice)*Number(position.size)).toFixed(2)} USD
                </span>
              </>
              :<span className="col-span-2 min-w-0 truncate border-l border-white/25 px-1">{fmt(mark.price)}</span>}
          </button>
          {(mark.kind==="tp"||mark.kind==="sl")&&
            <button type="button"
              aria-label={"Review cancel "+(mark.kind==="tp"?"TP":"SL")+" order"}
              title="Review cancellation of this protection only"
              onPointerDown={event=>event.stopPropagation()}
              onClick={event=>{event.preventDefault();event.stopPropagation();onLineAction("cancel-protection",mark.key,mark.price);}}
              className="flex h-full w-5 shrink-0 items-center justify-center border-l border-white/25 bg-black/15 text-[14px] text-white">×</button>}
        </div>
        :null}
      </div>)}
      {riskDraft&&riskLayout&&riskDraft.positionId===position?.id&&
        <ChartRiskRewardOverlay draft={riskDraft} layout={riskLayout} positionSize={position?.size}
          onDrag={moveRiskHandle} onDragEnd={stopRiskPan} onFit={fitRiskReward}
          onReview={reviewRiskReward} onCancel={cancelRiskReward}/>}
      {dragPreview&&<div data-testid="chart-tpsl-drag-preview" className="pointer-events-none absolute inset-0"
        aria-label={dragPreview.kind==="tp"?"Take Profit price preview":"Stop Loss price preview"}>
        {/* Preview zone shares exactly the compact position-badge footprint,
            and extends vertically only between real Entry and dragged price. */}
        {marks.filter(mark=>mark.kind==="entry"&&!mark.offscreen).slice(0,1).map(mark=>
          <div key={mark.key} className="absolute pointer-events-none"
            style={{top:Math.min(mark.y,dragPreview.y),height:Math.max(1,Math.abs(mark.y-dragPreview.y)),
              right:mark.right,width:"min(188px,calc(100% - 5px))",
              backgroundColor:dragPreview.kind==="tp"?"rgba(16,185,129,.19)":"rgba(244,63,94,.19)"}}/>)}
        <div className="absolute border-t border-dashed" style={{top:dragPreview.y,
          right:marks.find(mark=>mark.kind==="entry")?.right??60,
          width:"min(188px,calc(100% - 5px))",
          borderTopColor:dragPreview.kind==="tp"?"#34d399":"#fb7185"}}>
          <span title="Estimated gross P/L excludes fees, funding and slippage"
            className="absolute right-0 -top-[12px] flex h-6 w-full items-center justify-between gap-1 overflow-hidden rounded border px-1.5 text-[10px] font-semibold tabular-nums text-white shadow-sm"
            style={{backgroundColor:dragPreview.kind==="tp"?"#0c5543":"#732533",
              borderColor:dragPreview.kind==="tp"?"#34d399":"#fb7185"}}>
            <span className="shrink-0">{fmt(dragPreview.price)}</span>
            <span className="min-w-0 truncate text-right">{previewPnlText}</span>
          </span>
        </div>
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
          onUnavailable={stableUnavailable} onReady={ready} position={position}/>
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
