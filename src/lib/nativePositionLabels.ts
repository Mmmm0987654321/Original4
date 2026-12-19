import type {Chart} from "vibechart";
import {nativePositionMetrics} from "./nativePositionMetrics";
import {calculateDrawingPlan} from "./nativeDrawingPlan";
type Drawing=NonNullable<Chart["drawings"]["selected"]>;
type Context=Parameters<Drawing["render"]>[0];
type Label={kind:"target"|"entry"|"stop";lines:string[];y:number;outside:number;color:string};
export function layoutDrawingLabels(labels:ReadonlyArray<Label>,width:number,height:number,lineHeight:number){
  const margin=4,gap=3;
  const ordered=labels.filter(l=>Number.isFinite(l.y)&&l.y>=0&&l.y<=height).map(l=>({...l,h:l.lines.length*lineHeight+6}));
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
    // Draw only the outer target/stop borders in their zone colors.
    // The native entry line, zone fills, handle hit testing and geometry
    // remain unchanged. This is a canvas-only cosmetic overlay.
    if(drawing.points.length>=3){
      const [a,b,c]=drawing.points.map(p=>rc.toPixel(p));
      if([a.x,b.x,a.y,b.y,c.y].every(Number.isFinite)){
        const end=Math.max(b.x,a.x+1);
        rc.ctx.save();
        try{
          rc.ctx.setLineDash([]);
          rc.ctx.lineWidth=Math.max(1,Number(drawing.style.linesWidth)||1);
          for(const [y,color] of [[b.y,"rgba(8,153,129,.85)"],[c.y,"rgba(242,54,69,.85)"]] as const){
            rc.ctx.strokeStyle=color;
            rc.ctx.beginPath();
            rc.ctx.moveTo(a.x,y);
            rc.ctx.lineTo(end,y);
            rc.ctx.stroke();
          }
        }finally{rc.ctx.restore()}
      }
    }
    if(!rc.selected&&!rc.creating)return;
    const precision=Math.max(0,Math.min(8,rc.priceFormat.precision??2));
    const move=Number(rc.mainSeries.minMove);
    const tick=Number.isFinite(move)&&move>0?move:10**(-precision);
    const metrics=nativePositionMetrics(drawing,tick);
    if(!metrics)return;
    const [entry,target,stop]=drawing.points.map(p=>rc.toPixel(p));
    if(![entry.x,target.x,stop.x,entry.y,target.y,stop.y].every(Number.isFinite))return;
    if(Math.max(entry.x,target.x,stop.x)<0||Math.min(entry.x,target.x,stop.x)>rc.width)return;
    // Linear USD-quoted drawing previews use USDC as their display unit.
    // Other explicitly selected drawing currencies stay unchanged.
    const quoteCurrency=metrics.currency==="USD"?"USDC":metrics.currency;
    const money=(n:number)=>format(n,2)+" "+quoteCurrency;
    const last=rc.mainSeries.bars[rc.mainSeries.bars.length-1]?.close;
    const plan=calculateDrawingPlan(metrics,last,drawing.style);
    const solid=(v:unknown,fallback:string)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
    // Compact reference-style values: only one actual level price, percent,
    // P&L and quantity; no repeated distance/tick labels or "Plan" prefix.
    const targetHeading="TARGET · "+signed(Math.abs(metrics.targetPct))+"%";
    const stopHeading="STOP LOSS · "+signed(-Math.abs(metrics.stopPct))+"%";
    const targetPrice="Price: "+format(metrics.target,precision);
    const stopPrice="Price: "+format(metrics.stop,precision);
    const targetProfit="Profit: +"+money(plan.targetProfit);
    const stopLoss="Loss: −"+money(plan.stopLoss);
    const targetAmount="Amount: "+money(plan.targetAmount);
    const stopAmount="Amount: "+money(plan.stopAmount);
    const pnlText="P&L: "+(plan.pnl===null?"—":signed(plan.pnl)+" "+quoteCurrency);
    const qtyText="Qty: "+format(plan.qty,6);
    const ratioText="Risk/Reward: "+format(metrics.ratio);
    const centerColor=plan.pnl!==null&&plan.pnl<0?"#93334a":"#087f70";
    const labels:Label[]=[
      {kind:"target",y:target.y,outside:target.y<entry.y?-1:1,
        color:solid(drawing.style.profitBackground,"#087f70"),
        lines:[targetHeading,targetPrice,targetProfit,targetAmount]},
      {kind:"entry",y:entry.y,outside:0,color:centerColor,
        lines:["ENTRY · "+format(metrics.entry,precision),pnlText,qtyText,ratioText]},
      {kind:"stop",y:stop.y,outside:stop.y<entry.y?-1:1,
        color:solid(drawing.style.stopBackground,"#c32c43"),
        lines:[stopHeading,stopPrice,stopLoss,stopAmount]}
    ];
    const ctx=rc.ctx;
    ctx.save();
    try{
      ctx.setLineDash([]);ctx.globalAlpha=1;

      // Wrap on the separator instead of squeezing digits horizontally.
      const font=rc.width<200?10:11;
      const lineHeight=font+2;
      ctx.font="500 "+font+"px "+rc.fontFamily;
      ctx.textAlign="center";ctx.textBaseline="middle";
      const pad=7;
      const maxWidth=Math.max(42,Math.min(210,rc.width-8));
      const maxTextWidth=Math.max(28,maxWidth-pad*2);
      const wrapLine=(line:string):string[]=>{
        const parts=line.split(" · ");
        const wrapped:string[]=[];
        let current="";
        for(const part of parts){
          const candidate=current?current+" · "+part:part;
          if(current&&ctx.measureText(candidate).width>maxTextWidth){
            wrapped.push(current);
            current=part;
          }else current=candidate;
        }
        if(current)wrapped.push(current);
        return wrapped;
      };
      const wrapped=labels.map(l=>({...l,lines:l.lines.flatMap(wrapLine)}));
      const center=(entry.x+target.x)/2;
      for(const l of layoutDrawingLabels(wrapped,rc.width,rc.height,lineHeight)){
        const w=Math.min(maxWidth,Math.ceil(Math.max(40,...l.lines.map(t=>ctx.measureText(t).width))+pad*2));
        const x=Math.max(4,Math.min(rc.width-w-4,center-w/2));
        ctx.globalAlpha=.95;ctx.fillStyle=l.color;
        ctx.fillRect(x,l.top,w,l.h);
        ctx.strokeStyle="rgba(255,255,255,.28)";ctx.lineWidth=1;
        ctx.strokeRect(x+.5,l.top+.5,w-1,l.h-1);
        ctx.globalAlpha=1;ctx.fillStyle="#ffffff";
        l.lines.forEach((t,i)=>ctx.fillText(t,x+w/2,l.top+3+lineHeight*(i+.5),w-pad*2));
      }
    }finally{ctx.restore()}
  };
}
