import type {Chart} from "vibechart";
import {nativePositionMetrics} from "./nativePositionMetrics";
type Drawing=NonNullable<Chart["drawings"]["selected"]>;
type Context=Parameters<Drawing["render"]>[0];
type Label={kind:"target"|"entry"|"stop";lines:string[];y:number;outside:number;color:string};
export function layoutDrawingLabels(labels:ReadonlyArray<Label>,width:number,height:number,lineHeight:number){
  const margin=4,gap=3;
  const ordered=labels.filter(l=>Number.isFinite(l.y)&&l.y>=0&&l.y<=height).map(l=>({...l,h:l.lines.length*lineHeight+8}));
  const total=ordered.reduce((n,l)=>n+l.h,0)+Math.max(0,ordered.length-1)*gap;
  if(width<50||height<total+margin*2)return [];
  const result=ordered.map(l=>({...l,top:Math.max(margin,Math.min(height-margin-l.h,l.outside<0?l.y-l.h-4:l.outside>0?l.y+4:l.y-l.h/2))})).sort((a,b)=>a.y-b.y);
  for(let i=1;i<result.length;i++)result[i].top=Math.max(result[i].top,result[i-1].top+result[i-1].h+gap);
  if(result.length){
    const last=result[result.length-1];
    last.top=Math.min(last.top,height-margin-last.h);
    for(let i=result.length-2;i>=0;i--)result[i].top=Math.min(result[i].top,result[i+1].top-result[i].h-gap);
  }
  return result;
}
const format=(n:number,precision=2)=>n.toLocaleString("en-US",{maximumFractionDigits:precision});
const signed=(n:number,p=2)=>(n<0?"−":"+")+format(Math.abs(n),p);
const installed=new WeakSet<Drawing>();
/** Keep the native geometry, hit testing, handles, settings and undo. Replace
 * only selected Long/Short canvas statistics with plot-bounded level labels. */
export function installNativePositionLabels(drawing:Drawing){
  if((drawing.type!=="long_position"&&drawing.type!=="short_position")||installed.has(drawing))return;
  installed.add(drawing);
  const original=drawing.render.bind(drawing);
  drawing.render=(rc:Context)=>{
    const prior=drawing.style.alwaysShowStats;
    const priceLabels=drawing.style.showPriceLabels;
    try{
      drawing.style.alwaysShowStats=false;
      drawing.style.showPriceLabels=false;
      original({...rc,selected:false,hovered:false,creating:false});
    }finally{
      drawing.style.alwaysShowStats=prior;
      drawing.style.showPriceLabels=priceLabels;
    }
    if(!rc.selected&&!rc.creating)return;
    const precision=Math.max(0,Math.min(8,rc.priceFormat.precision??2));
    const move=Number(rc.mainSeries.minMove);
    const metrics=nativePositionMetrics(drawing,Number.isFinite(move)&&move>0?move:10**(-precision));
    if(!metrics)return;
    const [entry,target,stop]=drawing.points.map(p=>rc.toPixel(p));
    if(![entry.x,target.x,stop.x,entry.y,target.y,stop.y].every(Number.isFinite))return;
    if(Math.max(entry.x,target.x,stop.x)<0||Math.min(entry.x,target.x,stop.x)>rc.width)return;
    const money=(n:number)=>format(n,2)+" "+metrics.currency;
    const last=rc.mainSeries.bars[rc.mainSeries.bars.length-1]?.close;
    const pointValue=Number(drawing.style.pointValue)>0?Number(drawing.style.pointValue):1;
    const lotSize=Number(drawing.style.lotSize)>0?Number(drawing.style.lotSize):1;
    // A drawing is NOT a live exchange position. Never call market-price
    // difference "Open P&L"; reveal a scenario only after both inputs are set.
    const estimatedPnl=metrics.sizingConfirmed&&Number.isFinite(last)?
      (last-metrics.entry)*(metrics.side==="LONG"?1:-1)*metrics.qty*pointValue*lotSize:null;
    const solid=(v:unknown,fallback:string)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;

    // Drawing-only Target, Center and Stop labels. Never use live account data.
    // Amount is the estimated account value at a level, only when sizing is set.
    const distance=(value:number)=>format(Math.abs(value-metrics.entry),precision);
    const ticks=(value:number)=>format(value,0)+" ticks";
    const narrow=rc.width<210&&rc.height>=180;
    const splitCenter=rc.width<340&&rc.height>=140;
    const targetTitle="Target: "+distance(metrics.target)+" ("+signed(metrics.targetPct)+"%)";
    const stopTitle="Stop: "+distance(metrics.stop)+" ("+signed(metrics.stopPct)+"%)";
    const targetOutcome=metrics.sizingConfirmed
      ?"Amount: "+money(metrics.accountAtTarget)
      :"Price: "+format(metrics.target,precision);
    const stopOutcome=metrics.sizingConfirmed
      ?"Amount: "+money(metrics.accountAtStop)
      :"Price: "+format(metrics.stop,precision);
    const ratioText="Risk/Reward Ratio: "+format(metrics.ratio);
    const pnlText=estimatedPnl===null
      ?"Entry: "+format(metrics.entry,precision)
      :"Est. P/L: "+signed(estimatedPnl)+" "+metrics.currency;
    const qtyText="Qty: "+format(metrics.qty,6);
    const centerLines=metrics.sizingConfirmed
      ?splitCenter?[pnlText,qtyText,ratioText]:[pnlText+" · "+qtyText,ratioText]
      :["Entry: "+format(metrics.entry,precision),ratioText];
    const labels:Label[]=[
      {kind:"target",y:target.y,outside:target.y<entry.y?-1:1,
        color:solid(drawing.style.profitBackground,"#087f70"),
        lines:narrow?[targetTitle,ticks(metrics.targetTicks),targetOutcome]:
          [targetTitle,ticks(metrics.targetTicks)+" · "+targetOutcome]},
      {kind:"entry",y:entry.y,outside:0,color:"#087f70",lines:centerLines},
      {kind:"stop",y:stop.y,outside:stop.y<entry.y?-1:1,
        color:solid(drawing.style.stopBackground,"#c32c43"),
        lines:narrow?[stopTitle,ticks(metrics.stopTicks),stopOutcome]:
          [stopTitle,ticks(metrics.stopTicks)+" · "+stopOutcome]}
    ];
    const ctx=rc.ctx;
    ctx.save();
    try{
      ctx.setLineDash([]);ctx.globalAlpha=1;

      const visible=labels.filter(l=>l.y>=0&&l.y<=rc.height);
      const lineCount=visible.reduce((n,l)=>n+l.lines.length,0);
      const fitFont=lineCount
        ?Math.floor((rc.height-8-visible.length*8-Math.max(0,visible.length-1)*3)/lineCount)-3:13;
      const configuredFont=Number(drawing.style.fontSize);
      const preferredFont=Number.isFinite(configuredFont)&&configuredFont>=12
        ?Math.min(16,configuredFont):13;
      const font=Math.max(9,Math.min(preferredFont,fitFont,rc.width<210?12:rc.width<340?13:14));
      const lineHeight=font+3;
      ctx.font="600 "+font+"px "+rc.fontFamily;
      ctx.textAlign="center";ctx.textBaseline="middle";
      const center=(entry.x+target.x)/2;
      for(const l of layoutDrawingLabels(labels,rc.width,rc.height,lineHeight)){
        const words=l.lines.map(t=>rc.width<150
          ?t.replace("Risk/Reward Ratio:","R:R"):t);
        const horizontalPadding=10;
        const w=Math.min(rc.width-8,
          Math.max(84,Math.max(...words.map(t=>ctx.measureText(t).width))+horizontalPadding*2));
        const x=Math.max(4,Math.min(rc.width-w-4,center-w/2));
        ctx.globalAlpha=.96;ctx.fillStyle=l.color;
        ctx.fillRect(x,l.top,w,l.h);
        ctx.strokeStyle="rgba(255,255,255,.36)";ctx.lineWidth=1;
        ctx.strokeRect(x+.5,l.top+.5,w-1,l.h-1);
        ctx.globalAlpha=1;ctx.fillStyle="#ffffff";
        words.forEach((t,i)=>ctx.fillText(t,x+w/2,l.top+4+lineHeight*(i+.5),w-horizontalPadding*2));
      }
    }finally{ctx.restore()}
  };
}
