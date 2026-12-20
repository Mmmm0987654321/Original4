/** Layout only: screen coordinates never become order prices. */
type Plot={plotLeft:number;plotTop:number;plotWidth:number;plotHeight:number};
type Rect={left:number;top:number;width:number;height:number};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(Math.max(min,max),v));
export function draftControlLayout(p:Plot & {left?:number;width?:number;entryY?:number},tpY:number,slY:number){
  const pad=4,gap=4,h=30,barH=22,barW=44;
  const left=p.plotLeft+pad,right=p.plotLeft+p.plotWidth-pad;
  const top=p.plotTop+pad,bottom=p.plotTop+p.plotHeight-pad;
  const anchored=typeof p.left==="number"&&Number.isFinite(p.left)&&
    typeof p.width==="number"&&Number.isFinite(p.width)&&p.width>=40;
  const labelW=anchored
    ?Math.min(p.width!,Math.max(40,p.plotWidth-2*pad))
    :Math.min(158,Math.max(40,p.plotWidth-2*pad));
  const labelLeft=anchored?clamp(p.left!,left,right-labelW):right-labelW;
  const maxTop=Math.max(top,bottom-h);
  const firstIsTp=tpY<=slY;
  const a=clamp(Math.min(tpY,slY)-h/2,top,maxTop);
  const b=clamp(Math.max(tpY,slY)-h/2,top,maxTop);
  let second=Math.min(maxTop,Math.max(b,a+h+gap));
  let first=Math.max(top,Math.min(a,second-h-gap));
  const preferred=p.plotTop+(p.plotHeight-barH)/2;
  const centerX=clamp(p.plotLeft+(p.plotWidth-barW)/2,left,right-barW);
  // On a real position's risk draft, keep ×/✓ immediately to the LEFT of
  // the green/red zones. They are in a separate lane, so never obstruct the
  // draggable target/stop labels. Fallback layouts retain legacy behavior.
  const actionLeft=labelLeft-gap-barW;
  if(anchored&&actionLeft>=p.plotLeft){
    const y=clamp((p.entryY??(p.plotTop+p.plotHeight/2))-barH/2,top,Math.max(top,bottom-barH));
    return {toolbar:{left:actionLeft,top:y,width:barW,height:barH},
      tp:{left:labelLeft,top:firstIsTp?first:second,width:labelW,height:h},
      sl:{left:labelLeft,top:firstIsTp?second:first,width:labelW,height:h}};
  }
  // Prefer a central two-button toolbar between the actual level labels.
  // If levels converge, use a free vertical band or a separate side lane.
  const spaces=[[first+h+gap,second-gap],[top,first-gap],[second+h+gap,bottom]];
  const available=spaces.filter(([lo,hi])=>hi-lo>=barH)
    .map(([lo,hi],index)=>({y:clamp(preferred,lo,hi-barH),index}));
  let barLeft=centerX,barTop:number;
  if(available.length){
    const best=available.find(v=>v.index===0&&spaces[0][1]-spaces[0][0]>=barH)
      ??available.sort((u,v)=>Math.abs(u.y-preferred)-Math.abs(v.y-preferred))[0];
    barTop=best.y;
  }else if(labelLeft-left>=barW+gap){
    barLeft=clamp(centerX,left,labelLeft-gap-barW);
    barTop=clamp(preferred,top,bottom-barH);
  }else{
    // Very narrow plots: preserve both handles and reserve a middle strip.
    barTop=clamp(preferred,top+h+gap,bottom-h-gap-barH);
    first=Math.min(first,barTop-h-gap);
    second=Math.max(second,barTop+barH+gap);
  }
  return {toolbar:{left:barLeft,top:barTop,width:barW,height:barH},
    tp:{left:labelLeft,top:firstIsTp?first:second,width:labelW,height:h},
    sl:{left:labelLeft,top:firstIsTp?second:first,width:labelW,height:h}};
}
export function compactPositionMenu(plot:Rect,anchor:Rect|null){
  const width=Math.max(80,Math.min(164,plot.width-8)),height=60;
  const left=clamp(anchor?anchor.left+anchor.width-width:plot.left+plot.width-width-4,plot.left+4,plot.left+plot.width-width-4);
  const below=anchor?anchor.top+anchor.height+5:plot.top+40;
  const above=anchor?anchor.top-height-5:below;
  const top=clamp(below+height<=plot.top+plot.height-4?below:above,plot.top+4,plot.top+plot.height-height-4);
  return {left,top,width};
}
