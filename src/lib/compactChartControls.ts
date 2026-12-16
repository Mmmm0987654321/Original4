/** Layout only: screen coordinates never become order prices. */
type Plot={plotLeft:number;plotTop:number;plotWidth:number;plotHeight:number};
type Rect={left:number;top:number;width:number;height:number};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(Math.max(min,max),v));
export function draftControlLayout(p:Plot,tpY:number,slY:number,fit:boolean){
  const pad=4,gap=4,h=30,barH=28;
  const right=p.plotLeft+p.plotWidth-pad,bottom=p.plotTop+p.plotHeight-pad;
  const barW=fit?84:56;
  const labelW=Math.min(158,Math.max(40,p.plotWidth-2*pad));
  const barLeft=p.plotLeft+pad;
  // Wide plots place controls in a different horizontal lane. Tiny charts
  // reserve a separate strip above the handles, never overlay their hit area.
  const separate=p.plotWidth>=barW+labelW+3*pad;
  const barTop=clamp(p.plotTop+40,p.plotTop+pad,separate?bottom-barH:bottom-barH-2*h-2*gap);
  const minTop=separate?p.plotTop+pad:barTop+barH+gap;
  const maxTop=Math.max(minTop,bottom-h);
  const firstIsTp=tpY<=slY;
  const a=clamp(Math.min(tpY,slY)-h/2,minTop,maxTop);
  const b=clamp(Math.max(tpY,slY)-h/2,minTop,maxTop);
  const second=Math.min(maxTop,Math.max(b,a+h+gap));
  const first=Math.max(minTop,Math.min(a,second-h-gap));
  return {toolbar:{left:barLeft,top:barTop,width:barW,height:barH},
    tp:{left:right-labelW,top:firstIsTp?first:second,width:labelW,height:h},
    sl:{left:right-labelW,top:firstIsTp?second:first,width:labelW,height:h}};
}
export function compactPositionMenu(plot:Rect,anchor:Rect|null){
  const width=Math.max(80,Math.min(164,plot.width-8)),height=60;
  const left=clamp(anchor?anchor.left+anchor.width-width:plot.left+plot.width-width-4,plot.left+4,plot.left+plot.width-width-4);
  const below=anchor?anchor.top+anchor.height+5:plot.top+40;
  const above=anchor?anchor.top-height-5:below;
  const top=clamp(below+height<=plot.top+plot.height-4?below:above,plot.top+4,plot.top+plot.height-height-4);
  return {left,top,width};
}
