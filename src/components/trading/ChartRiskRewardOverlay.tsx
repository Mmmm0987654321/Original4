import React,{useRef} from "react";

export type RiskRewardDraft={positionId:string;entry:number;tp:number;sl:number;side:"LONG"|"SHORT"};
export type RiskRewardLayout={
  left:number;width:number;entryY:number;tpY:number;slY:number;
  plotLeft:number;plotTop:number;plotWidth:number;plotHeight:number;
};

/** Visual planning only. Nothing here submits a trade: Review opens the existing
 * protected TP/SL confirmation workflow. Prices and bands use true chart coordinates. */
export default function ChartRiskRewardOverlay({draft,layout,onDrag,onFit,onReview,onCancel}:{
  draft:RiskRewardDraft;layout:RiskRewardLayout;
  onDrag:(kind:"tp"|"sl",clientY:number)=>void;
  onFit:()=>void;onReview:()=>void;onCancel:()=>void;
}){
  const active=useRef<{id:number;kind:"tp"|"sl"}|null>(null);
  const fmt=(n:number)=>n.toLocaleString("en-US",{maximumFractionDigits:6});
  const ratio=Math.abs(draft.entry-draft.sl)>0?
    Math.abs(draft.tp-draft.entry)/Math.abs(draft.entry-draft.sl):0;
  const plotBottom=layout.plotTop+layout.plotHeight;
  const clamp=(v:number,min:number,max:number)=>Math.min(Math.max(v,min),Math.max(min,max));
  const plotY=(v:number)=>clamp(v,layout.plotTop+1,plotBottom-1);
  const tpOffscreen=layout.tpY<layout.plotTop||layout.tpY>plotBottom;
  const slOffscreen=layout.slY<layout.plotTop||layout.slY>plotBottom;
  const entryOffscreen=layout.entryY<layout.plotTop||layout.entryY>plotBottom;
  const anyOffscreen=tpOffscreen||slOffscreen||entryOffscreen;
  const zone=(kind:"tp"|"sl",y:number)=><div
    data-testid={kind==="tp"?"chart-profit-zone":"chart-loss-zone"}
    className="pointer-events-none absolute border-y"
    style={{
      left:layout.left,width:layout.width,
      top:Math.min(plotY(layout.entryY),plotY(y)),
      height:Math.max(2,Math.abs(plotY(layout.entryY)-plotY(y))),
      backgroundColor:kind==="tp"?"rgba(16,185,129,.13)":"rgba(244,63,94,.13)",
      borderColor:kind==="tp"?"rgba(52,211,153,.7)":"rgba(251,113,133,.7)"
    }}/>;
  const handle=(kind:"tp"|"sl",actualY:number)=>{
    const offscreen=kind==="tp"?tpOffscreen:slOffscreen;
    const y=plotY(actualY);
    const top=clamp(y-16,layout.plotTop+2,plotBottom-36);
    const price=fmt(draft[kind]);
    return <button type="button"
      data-testid={"risk-handle-"+kind}
      aria-label={"Drag "+(kind==="tp"?"Take Profit":"Stop Loss")+" level "+price}
      title={(offscreen?"Level outside visible range. Fit levels first. ":"")+"Drag to adjust; review before placing any order."}
      onPointerDown={event=>{
        event.preventDefault();event.stopPropagation();
        active.current={id:event.pointerId,kind};
        try{event.currentTarget.setPointerCapture(event.pointerId)}catch{}
      }}
      onPointerMove={event=>{
        if(active.current?.id!==event.pointerId||active.current.kind!==kind)return;
        event.preventDefault();event.stopPropagation();
        onDrag(kind,event.clientY);
      }}
      onPointerUp={event=>{
        if(active.current?.id!==event.pointerId)return;
        event.preventDefault();event.stopPropagation();
        onDrag(kind,event.clientY);active.current=null;
        try{event.currentTarget.releasePointerCapture(event.pointerId)}catch{}
      }}
      onPointerCancel={()=>{active.current=null}}
      onKeyDown={event=>{
        if(event.key!=="ArrowUp"&&event.key!=="ArrowDown")return;
        event.preventDefault();
        const root=event.currentTarget.closest<HTMLElement>('[data-testid="chart-risk-reward-tool"]');
        if(root)onDrag(kind,root.getBoundingClientRect().top+y+(event.key==="ArrowUp"?-8:8));
      }}
      className="pointer-events-auto absolute z-[3] flex min-h-8 max-w-[180px] items-center justify-center gap-1 rounded-md border px-2 text-[10px] font-bold tabular-nums text-white shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
      style={{
        left:layout.left+Math.max(0,layout.width-Math.min(164,layout.width))/2,
        width:Math.min(164,layout.width),top,
        backgroundColor:kind==="tp"?"#064f40":"#7f1d32",
        borderColor:kind==="tp"?"#34d399":"#fb7185",
        touchAction:"none",userSelect:"none"
      }}>
      <span className="whitespace-nowrap">{kind.toUpperCase()} {price}</span>
      <span className="shrink-0 text-white/70" aria-hidden="true">{offscreen?"↕":"⋮"}</span>
    </button>;
  };
  const controlWidth=Math.max(160,Math.min(302,layout.plotWidth-12));
  return <div data-testid="chart-risk-reward-tool" role="group"
    aria-label="Take profit and stop loss planning preview"
    className="pointer-events-none absolute inset-0 z-[34]">
    {zone("tp",layout.tpY)}
    {zone("sl",layout.slY)}
    {!entryOffscreen&&<div className="pointer-events-none absolute border-t border-dashed border-white/70"
      style={{left:layout.left,top:layout.entryY,width:layout.width}}/>}
    {handle("tp",layout.tpY)}
    {handle("sl",layout.slY)}
    <div className="pointer-events-auto absolute z-[5] flex flex-wrap items-center gap-1.5 rounded-lg border border-white/30 bg-[#111923]/95 p-1.5 text-white shadow-lg"
      style={{left:layout.plotLeft+6,top:clamp(layout.plotTop+44,layout.plotTop+4,plotBottom-90),width:controlWidth,maxWidth:"calc(100% - 12px)"}}>
      <div className="min-w-0 flex-1 whitespace-nowrap text-[10px] font-semibold tabular-nums text-white">
        TP/SL draft <span className="text-white/65">· R:R {ratio.toFixed(2)}</span>
      </div>
      {anyOffscreen&&<button type="button" onClick={onFit}
        className="min-h-8 rounded border border-white/35 px-2 text-[10px] font-bold text-white">
        Fit levels
      </button>}
      <button type="button" onClick={onCancel}
        className="min-h-8 rounded border border-white/35 px-2 text-[10px] font-semibold text-white hover:bg-white/10">
        Cancel
      </button>
      <button type="button" onClick={onReview}
        className="min-h-8 rounded border border-emerald-300/60 bg-[#047857] px-2 text-[10px] font-bold text-white hover:bg-[#059669]">
        Review TP/SL
      </button>
    </div>
  </div>;
}
