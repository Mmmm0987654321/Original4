import React,{useMemo,useState} from "react";
import {Info,Settings,Lock,Unlock,Copy,Trash2,X} from "lucide-react";
import type {Chart} from "vibechart";
import {nativePositionMetrics} from "../../lib/nativePositionMetrics";

type Drawing=NonNullable<Chart["drawings"]["selected"]>;
type Props={
  chart:Chart;drawing:Drawing;host:HTMLElement|null;revision:number;
  onDismiss:()=>void;
};
const hex=(value:unknown,fallback:string)=>{
  if(typeof value!=="string")return fallback;
  if(/^#[0-9a-f]{6}$/i.test(value))return value;
  const parts=value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  return parts?"#"+parts.slice(1).map(v=>Math.max(0,Math.min(255,Number(v))).toString(16).padStart(2,"0")).join(""):fallback;
};
const num=(n:number,d=2)=>n.toLocaleString("en-US",{maximumFractionDigits:d,minimumFractionDigits:0});
const signed=(n:number,d=2)=>(n>=0?"+":"−")+num(Math.abs(n),d);

/** Drawing-only tools; these never change live positions or place exchange orders. */
export default function NativePositionDrawingPanel({chart,drawing,host,revision,onDismiss}:Props){
  const [details,setDetails]=useState(true);
  const [removeArmed,setRemoveArmed]=useState(false);
  const valid=chart.drawings.selected===drawing&&
    (drawing.type==="long_position"||drawing.type==="short_position");
  const precision=Math.min(8,Math.max(0,Number(chart.model.mainSeries.priceFormat.precision)||2));
  const nativeTick=Number(chart.model.mainSeries.minMove);
  const tick=Number.isFinite(nativeTick)&&nativeTick>0?nativeTick:Math.pow(10,-precision);
  const metrics=useMemo(()=>nativePositionMetrics(drawing,tick),[drawing,revision,tick]);
  if(!valid)return null;
  const hostBox=host?.closest<HTMLElement>(".hidedex-vibe-host")?.getBoundingClientRect();
  const pane=host?.querySelector<HTMLElement>(".vc-pane")?.getBoundingClientRect();
  if(!pane||!hostBox||pane.width<110||pane.height<110)return null;
  const left=Math.max(0,pane.left-hostBox.left+5);
  const top=Math.max(0,pane.top-hostBox.top+32);
  const width=Math.max(110,Math.min(340,pane.width-10));
  const availableHeight=Math.max(70,pane.height-42);
  const prec=Math.max(2,precision);
  const price=(v:number)=>num(v,prec);
  const cash=(v:number)=>num(v,2)+" "+metrics?.currency;
  const color=(key:"profitBackground"|"stopBackground",fallback:string)=>hex(drawing.style[key],fallback);
  const update=(key:"profitBackground"|"stopBackground"|"labelTextColor",value:string)=>{
    if(drawing.locked||chart.drawings.selected!==drawing)return;
    chart.drawings.updateStyle(drawing,{[key]:value});
  };
  const control="flex h-8 min-w-8 flex-none items-center justify-center rounded border border-white/25 bg-[#25303a] px-1.5 text-xs font-bold text-white hover:bg-[#344252] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";
  return <div data-testid="native-position-detail-panel" data-revision={revision}
    className="pointer-events-auto absolute z-[52] min-w-0"
    style={{left,top,width,maxHeight:availableHeight}}
    onPointerDown={event=>event.stopPropagation()}
    onClick={event=>event.stopPropagation()}>
    <div className="overflow-hidden rounded-md border border-[#52616e] bg-[#121b26]/95 shadow-xl">
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto px-1.5 py-1.5"
        style={{scrollbarWidth:"none"}}>
        <span className="mr-auto min-w-0 truncate pl-1 text-[11px] font-bold text-white">
          {metrics?.side==="SHORT"?"↓":"↑"} Risk/Reward
        </span>
        <button type="button" aria-label={details?"Hide drawing statistics":"Show drawing statistics"}
          title={details?"Collapse drawing details":"Show drawing details"}
          aria-expanded={details} onClick={()=>setDetails(v=>!v)} className={control}><Info size={15}/></button>
        <label title="Target color" className="relative flex h-8 w-8 flex-none items-center justify-center rounded border border-emerald-400/40"
          style={{backgroundColor:color("profitBackground","#089981")}}>
          <input type="color" aria-label="Change drawing target color"
            value={color("profitBackground","#089981")} disabled={drawing.locked}
            onChange={event=>update("profitBackground",event.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"/>
        </label>
        <label title="Stop color" className="relative flex h-8 w-8 flex-none items-center justify-center rounded border border-rose-400/40"
          style={{backgroundColor:color("stopBackground","#f23645")}}>
          <input type="color" aria-label="Change drawing stop color"
            value={color("stopBackground","#f23645")} disabled={drawing.locked}
            onChange={event=>update("stopBackground",event.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"/>
        </label>
        <label title="Drawing text color" className="relative flex h-8 w-8 flex-none items-center justify-center rounded border border-white/30 bg-[#25303a] text-sm font-bold"
          style={{color:color("labelTextColor","#ffffff")}}>
          T
          <input type="color" aria-label="Change drawing text color"
            value={color("labelTextColor","#ffffff")} disabled={drawing.locked}
            onChange={event=>update("labelTextColor",event.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"/>
        </label>
        <button type="button" className={control} aria-label="Open drawing settings" title="Settings"
          onClick={()=>chart.drawings.editRequested.fire(drawing)}><Settings size={15}/></button>
        <button type="button" className={control}
          aria-label={drawing.locked?"Unlock drawing":"Lock drawing"}
          title={drawing.locked?"Unlock drawing":"Lock drawing"}
          onClick={()=>chart.drawings.setLocked(drawing,!drawing.locked)}>
          {drawing.locked?<Lock size={15}/>:<Unlock size={15}/>}
        </button>
        <button type="button" className={control} aria-label="Duplicate drawing" title="Duplicate"
          onClick={()=>chart.drawings.clone(drawing)}><Copy size={15}/></button>
        {removeArmed?<button type="button" aria-label="Confirm delete drawing"
          className={control+" border-rose-400 bg-rose-900"} disabled={drawing.locked}
          onClick={()=>{chart.drawings.remove(drawing);onDismiss()}}>Delete?</button>
          :<button type="button" className={control} aria-label="Delete drawing" title="Delete drawing"
            disabled={drawing.locked} onClick={()=>setRemoveArmed(true)}><Trash2 size={15}/></button>}
        <button type="button" data-testid="native-position-hide-details"
          aria-label="Close drawing tools" title="Close tools" className={control} onClick={onDismiss}><X size={15}/></button>
      </div>
      {details&&metrics&&<div data-testid="native-position-calculated-stats"
        className="grid gap-1.5 border-t border-white/15 px-2 py-2 text-[12px] leading-[1.4] text-white"
        style={{maxHeight:Math.max(34,Math.min(availableHeight-46,180)),overflowY:"auto"}}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 rounded border border-emerald-500/40 bg-emerald-950/70 px-2 py-1.5">
          <span className="min-w-0 break-words font-semibold">Target {price(metrics.target)} · {signed(metrics.targetPct)}%</span>
          <span className="shrink-0 font-semibold text-emerald-200">+{cash(metrics.reward)}</span>
          <span className="col-span-2 text-white/75">{num(metrics.targetTicks,0)} ticks · Est. amount (gross)</span>
        </div>
        <div className="grid grid-cols-2 gap-x-2 rounded border border-white/20 bg-[#25303a] px-2 py-1.5">
          <span>Entry {price(metrics.entry)}</span>
          <span className="text-right">R:R {num(metrics.ratio)}</span>
          <span>Qty {num(metrics.qty,8)}</span>
          <span className="text-right">Risk {cash(metrics.riskAmount)}</span>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 rounded border border-rose-500/40 bg-rose-950/65 px-2 py-1.5">
          <span className="min-w-0 break-words font-semibold">Stop {price(metrics.stop)} · {signed(metrics.stopPct)}%</span>
          <span className="shrink-0 font-semibold text-rose-200">−{cash(metrics.riskAmount)}</span>
          <span className="col-span-2 text-white/75">{num(metrics.stopTicks,0)} ticks · Est. amount (gross)</span>
        </div>
        <div className="grid grid-cols-2 gap-1 text-[10px] text-white/70">
          <span>Account at target: {cash(metrics.accountAtTarget)}</span>
          <span>Account at stop: {cash(metrics.accountAtStop)}</span>
        </div>
        <div className="text-[10px] leading-3 text-white/60">Drawing estimate only · not an open trade · excludes fees, funding and slippage.</div>
      </div>}
      {details&&!metrics&&<p className="px-2 py-2 text-[11px] text-white/75">
        Complete or adjust Target/Stop levels to view estimated drawing statistics.
      </p>}
    </div>
  </div>;
}
