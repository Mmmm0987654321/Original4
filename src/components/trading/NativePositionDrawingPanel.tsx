import React,{useState} from "react";
import {Settings,Lock,Unlock,Copy,Trash2,X} from "lucide-react";
import type {Chart} from "vibechart";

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

/** Drawing-only tools; these never change live positions or place exchange orders. */
export default function NativePositionDrawingPanel({chart,drawing,host,revision,onDismiss}:Props){
  const [removeArmed,setRemoveArmed]=useState(false);
  const valid=chart.drawings.selected===drawing&&
    (drawing.type==="long_position"||drawing.type==="short_position");
  if(!valid)return null;
  const hostBox=host?.closest<HTMLElement>(".hidedex-vibe-host")?.getBoundingClientRect();
  const pane=host?.querySelector<HTMLElement>(".vc-pane")?.getBoundingClientRect();
  if(!pane||!hostBox||pane.width<110||pane.height<110)return null;
  const width=Math.min(290,pane.width-8);
  const scale=chart.drawings.scaleFor(drawing.paneId);
  const points=drawing.points;
  const center=points.length>=2?(chart.model.timeScale.timeToX(points[0].time)+chart.model.timeScale.timeToX(points[1].time))/2:pane.width/2;
  const left=pane.left-hostBox.left+Math.max(4,Math.min(pane.width-width-4,(Number.isFinite(center)?center:pane.width/2)-width/2));
  const ys=scale?points.map(p=>scale.priceToY(p.price)).filter(Number.isFinite):[];
  const nearTop=ys.length?Math.min(...ys)-86:38;
  const below=ys.length?Math.max(...ys)+45:38;
  const toolbarY=nearTop>=34?nearTop:below+70<pane.height?below:34;
  // Toolbar alone, never a separate statistics panel. Prefer the space
  // immediately above the drawing; keep all buttons within the plot.
  const top=pane.top-hostBox.top+Math.max(34,Math.min(pane.height-70,toolbarY));
  const color=(key:"profitBackground"|"stopBackground"|"labelTextColor",fallback:string)=>hex(drawing.style[key],fallback);
  const update=(key:"profitBackground"|"stopBackground"|"labelTextColor",value:string)=>{
    if(drawing.locked||chart.drawings.selected!==drawing)return;
    chart.drawings.updateStyle(drawing,{[key]:value});
  };
  const control="flex h-7 min-w-7 flex-none items-center justify-center rounded border border-white/25 bg-[#25303a] px-1.5 text-xs font-bold text-white hover:bg-[#344252] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";
  return <div data-testid="native-position-detail-panel" data-revision={revision}
    title="Drawing estimate only; editing does not place exchange orders."
    className="pointer-events-auto absolute z-[52] min-w-0"
    style={{left,top,width}}
    onPointerDown={event=>event.stopPropagation()}
    onClick={event=>event.stopPropagation()}>
    <div className="overflow-hidden rounded-md border border-[#52616e] bg-[#121b26]/95 shadow-xl">
      <div className="flex min-w-0 flex-wrap items-center justify-center gap-1 px-1 py-1">
        <label title="Target color" className="relative flex h-7 w-7 flex-none items-center justify-center rounded border border-emerald-400/40"
          style={{backgroundColor:color("profitBackground","#089981")}}>
          <input type="color" aria-label="Change drawing target color"
            value={color("profitBackground","#089981")} disabled={drawing.locked}
            onChange={event=>update("profitBackground",event.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"/>
        </label>
        <label title="Stop color" className="relative flex h-7 w-7 flex-none items-center justify-center rounded border border-rose-400/40"
          style={{backgroundColor:color("stopBackground","#f23645")}}>
          <input type="color" aria-label="Change drawing stop color"
            value={color("stopBackground","#f23645")} disabled={drawing.locked}
            onChange={event=>update("stopBackground",event.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"/>
        </label>
        <label title="Drawing text color" className="relative flex h-7 w-7 flex-none items-center justify-center rounded border border-white/30 bg-[#25303a] text-sm font-bold"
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
    </div>
  </div>;
}
