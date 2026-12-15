import React,{useRef} from "react";

export type RiskRewardDraft={positionId:string;entry:number;tp:number;sl:number;side:"LONG"|"SHORT"};
export type RiskRewardLayout={left:number;width:number;entryY:number;tpY:number;slY:number};

/** This is a planning tool. Pointer gestures never submit any order. */
export default function ChartRiskRewardOverlay({draft,layout,onDrag,onReview,onCancel}:{
  draft:RiskRewardDraft;layout:RiskRewardLayout;
  onDrag:(kind:"tp"|"sl",clientY:number)=>void;
  onReview:()=>void;onCancel:()=>void;
}){
  const active=useRef<{id:number;kind:"tp"|"sl"}|null>(null);
  const f=(n:number)=>n.toLocaleString("en-US",{maximumFractionDigits:6});
  const risk=Math.abs(draft.entry-draft.sl);
  const ratio=risk>0?Math.abs(draft.tp-draft.entry)/risk:0;
  const zone=(y:number,positive:boolean)=><div
    data-testid={positive?"chart-profit-zone":"chart-loss-zone"}
    className="pointer-events-none absolute border-y"
    style={{left:layout.left,width:layout.width,
      top:Math.min(layout.entryY,y),height:Math.max(2,Math.abs(layout.entryY-y)),
      backgroundColor:positive?"rgba(16,185,129,.22)":"rgba(244,63,94,.22)",
      borderColor:positive?"rgba(16,185,129,.72)":"rgba(244,63,94,.72)"}}/>;
  const handle=(kind:"tp"|"sl",y:number)=><button type="button"
    data-testid={"risk-handle-"+kind}
    aria-label={"Drag "+(kind==="tp"?"Take Profit":"Stop Loss")+" level"}
    onPointerDown={e=>{
      e.preventDefault();e.stopPropagation();
      active.current={id:e.pointerId,kind};
      try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
    }}
    onPointerMove={e=>{
      if(active.current?.id!==e.pointerId||active.current.kind!==kind)return;
      e.preventDefault();e.stopPropagation();onDrag(kind,e.clientY);
    }}
    onPointerUp={e=>{
      if(active.current?.id!==e.pointerId)return;
      e.preventDefault();e.stopPropagation();onDrag(kind,e.clientY);
      active.current=null;
      try{e.currentTarget.releasePointerCapture(e.pointerId)}catch{}
    }}
    onPointerCancel={()=>{active.current=null}}
    className="pointer-events-auto absolute flex h-7 items-center justify-center rounded border px-2 text-[11px] font-bold text-white shadow-lg"
    style={{left:layout.left+Math.max(0,layout.width-140)/2,top:y-14,
      minWidth:Math.min(140,layout.width),backgroundColor:kind==="tp"?"#065f46":"#9f1239",
      borderColor:kind==="tp"?"#34d399":"#fb7185",touchAction:"none",userSelect:"none"}}>
    {kind.toUpperCase()} {f(draft[kind])} ↕
  </button>;
  return <div data-testid="chart-risk-reward-tool" role="group"
    aria-label="Draggable green profit and red stop-loss zones"
    className="pointer-events-none absolute inset-0 z-[34]">
    {zone(layout.tpY,true)}
    {zone(layout.slY,false)}
    <div className="pointer-events-none absolute border-t border-dashed border-white/70"
      style={{left:layout.left,top:layout.entryY,width:layout.width}}/>
    <div className="pointer-events-none absolute rounded border border-white/40 bg-[#111827]/95 px-1.5 py-0.5 text-[10px] font-bold text-white"
      style={{left:layout.left,top:layout.entryY-23,maxWidth:layout.width}}>
      {draft.side} Entry {f(draft.entry)} · R:R {ratio.toFixed(2)}
    </div>
    {handle("tp",layout.tpY)}
    {handle("sl",layout.slY)}
    <div className="pointer-events-auto absolute right-[64px] bottom-[53px] flex items-center gap-1 rounded border border-white/35 bg-[#161b23]/95 p-1.5 shadow-xl">
      <button type="button" onClick={onCancel}
        className="rounded border border-white/45 px-2 py-1.5 text-[11px] font-semibold text-white">Cancel</button>
      <button type="button" onClick={onReview}
        className="rounded bg-emerald-500 px-2 py-1.5 text-[11px] font-bold text-[#052018]">Review TP/SL</button>
    </div>
  </div>;
}
