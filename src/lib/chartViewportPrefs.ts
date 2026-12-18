import type {Chart,SavedChart} from "vibechart";
import {followManualPriceRange,type ManualPriceRange} from "./chartManualPriceFollow";

export const FRESH_CHART_HEIGHT=325;
export const FRESH_CANDLE_SPACING=8;
export const FRESH_RIGHT_OFFSET=5;
const LEGACY_CHART_HEIGHT=240;

export function initialWorkspaceHeight(storage:Pick<Storage,"getItem"|"setItem">,heightKey:string,slotsKey:string):number{
  try{
    const saved=storage.getItem(heightKey);
    const value=saved===null?NaN:Number(saved);
    if(Number.isFinite(value)&&value>=LEGACY_CHART_HEIGHT&&value<=800)return value;
    const fallback=storage.getItem(slotsKey)===null?FRESH_CHART_HEIGHT:LEGACY_CHART_HEIGHT;
    // Persist the initial default before the workspace saves its slots. A
    // fresh browser must not become a legacy-height browser on next reload.
    try{storage.setItem(heightKey,String(fallback))}catch{}
    return fallback;
  }catch{return FRESH_CHART_HEIGHT}
}

export function savedCandleSpacing(value:unknown):number{
  // Let VibeChart enforce its own configured bounds rather than forcing
  // valid, user-selected zooms back into an arbitrary 4–32 px interval.
  return typeof value==="number"&&Number.isFinite(value)&&value>0?value:6;
}

type ManualViewport=ManualPriceRange&{interval:Chart["interval"];mode:ReturnType<Chart["priceScale"]>["raw"]["mode"]};
export type ViewportSavedChart=SavedChart&{hidedexManualViewport?:ManualViewport};
type PriorPriceScale=ManualPriceRange&{auto:boolean};

function validRange(range:ManualPriceRange|null|undefined):range is ManualPriceRange{
  return !!range&&Number.isFinite(range.min)&&Number.isFinite(range.max)&&
    range.max>range.min&&Number.isFinite(range.max-range.min);
}

export function readManualViewport(state:ViewportSavedChart):ManualViewport|undefined{
  const range=state.hidedexManualViewport;
  return validRange(range)&&range.interval===state.interval&&
    ["normal","logarithmic","percentage","indexedTo100"].includes(range.mode)&&
    (range.mode!=="logarithmic"||range.min>0)?range:undefined;
}

export function saveChartViewport(chart:Chart,temporaryScale?:PriorPriceScale|null,pending?:ManualViewport):ViewportSavedChart{
  const state:ViewportSavedChart=chart.save();
  try{
    const raw=chart.priceScale("main","right").raw;
    // Do not save a temporary risk/reward preview range as the user's zoom.
    const auto=temporaryScale?temporaryScale.auto:raw.isAutoScale;
    const range=temporaryScale??raw.priceRange();
    if(!auto&&validRange(range)){
      const manual={min:range.min,max:range.max,interval:state.interval,mode:raw.mode};
      state.hidedexManualViewport=readManualViewport({...state,hidedexManualViewport:manual});
    }else if(pending?.interval===state.interval){
      // The first candle request may arrive after the normal save debounce.
      state.hidedexManualViewport=pending;
    }
  }catch{/* Preserve the native state if the price scale is unavailable. */}
  return state;
}

export function restoreManualViewport(chart:Chart,range:ManualViewport):boolean{
  try{
    const raw=chart.priceScale("main","right").raw;
    if(chart.interval!==range.interval||raw.mode!==range.mode||!raw.isAutoScale)return false;
    const visible=chart.timeScale().getVisibleLogicalRange();
    const series=raw.providers.find(provider=>provider.isMainSeries&&provider.visible!==false);
    const latest=chart.model.bars.at(-1);
    if(!latest)return false;
    const candles=series?.priceRange(Math.floor(visible.from),Math.ceil(visible.to))??{min:latest.low,max:latest.high};
    const manual={min:raw.toInternal(range.min),max:raw.toInternal(range.max)};
    const low=raw.toInternal(candles.min),high=raw.toInternal(candles.max);
    if(!validRange(manual)||!Number.isFinite(low)||!Number.isFinite(high))return false;
    // A chart reopens at the latest data, which may have moved while closed.
    // Move only the center when necessary; never change the chosen zoom span.
    const next=followManualPriceRange(manual,{min:Math.min(low,high),max:Math.max(low,high)})??manual;
    const prices={min:raw.fromInternal(next.min),max:raw.fromInternal(next.max)};
    if(!validRange(prices))return false;
    raw.setPriceRange(prices,true);
    chart.requestRender("full");
    return true;
  }catch{return false}
}
