import type {Chart} from "vibechart";

type Drawings=Chart["drawings"];
type Drawing=NonNullable<Drawings["selected"]>;
type Context=Parameters<Drawing["handles"]>[0];
type Handle=ReturnType<Drawing["handles"]>[number];

// Larger *visual* anchors must be paired with a forgiving hit target.
// Limit this to actual editable drawing anchors; never change the drawings'
// prices, dates, movement rules, native editor, or trade/order behavior.
export const DRAWING_HANDLE_RADIUS=8;
export const DRAWING_HANDLE_HIT_RADIUS=14;
const MAX_HANDLES=24;

function editableHandles(drawing:Drawing,rc:Context):Handle[]{
  try{
    const handles=drawing.handles(rc);
    if(handles.length===0||handles.length>MAX_HANDLES)return [];
    return handles.filter(h=>
      Number.isInteger(h.index)&&h.index>=0&&
      Number.isFinite(h.x)&&Number.isFinite(h.y)&&
      h.x>=-DRAWING_HANDLE_HIT_RADIUS&&h.x<=rc.width+DRAWING_HANDLE_HIT_RADIUS&&
      h.y>=-DRAWING_HANDLE_HIT_RADIUS&&h.y<=rc.height+DRAWING_HANDLE_HIT_RADIUS);
  }catch{return []}
}

/** Install once per native Advanced chart. Includes loaded, newly placed,
 * duplicated and undo-restored shapes without changing their serialized data.
 * The existing body/line hit-testing and every native drag callback stay intact.
 */
export function installChartDrawingHandleTargets(chart:Chart):()=>void{
  const manager=chart.drawings;
  const originalHitTest=manager.hitTest;
  const originalOverlay=manager.renderOverlay;
  let measuring:CanvasRenderingContext2D|null=null;

  const nearest=(drawing:Drawing,x:number,y:number,paneId:string):number|null=>{
    if(drawing.paneId!==paneId||!drawing.visible||manager.hideAll)return null;
    try{
      if(!drawing.visibleFor(chart.model.resolutionSeconds()))return null;
      measuring??=document.createElement("canvas").getContext("2d");
      if(!measuring)return null;
      const size=manager.scaleContext(paneId);
      const rc=manager.renderContext(measuring,paneId,size.paneWidth,size.paneHeight,1,"12px sans-serif",drawing);
      if(!rc)return null;
      let index:number|null=null,closest=DRAWING_HANDLE_HIT_RADIUS*DRAWING_HANDLE_HIT_RADIUS;
      for(const h of editableHandles(drawing,rc)){
        const d2=(h.x-x)*(h.x-x)+(h.y-y)*(h.y-y);
        if(d2<=closest){closest=d2;index=h.index}
      }
      return index;
    }catch{return null}
  };

  const hitTest:Drawings["hitTest"]=(x,y,paneId)=>{
    const native=originalHitTest.call(manager,x,y,paneId);
    // Existing precise native point targets always win.
    if(native?.target?.type==="point")return native;
    // Selected drawing's handles take priority over its broad shaded body.
    const selected=manager.selected;
    if(selected){
      const index=nearest(selected,x,y,paneId);
      if(index!==null)return {drawing:selected,target:{type:"point",index}};
    }
    if(native){
      const index=nearest(native.drawing,x,y,paneId);
      return index===null?native:{drawing:native.drawing,target:{type:"point",index}};
    }
    // If no native hit, make nearby endpoints selectable without zooming.
    for(let i=manager.drawings.length-1;i>=0;i--){
      const drawing=manager.drawings[i];
      if(drawing===selected)continue;
      const index=nearest(drawing,x,y,paneId);
      if(index!==null)return {drawing,target:{type:"point",index}};
    }
    return null;
  };

  const renderOverlay:Drawings["renderOverlay"]=(ctx,paneId,width,height,dpr,font)=>{
    originalOverlay.call(manager,ctx,paneId,width,height,dpr,font);
    const drawing=manager.creating?.paneId===paneId?manager.creating:
      manager.selected?.paneId===paneId&&manager.selected.visible&&!manager.hideAll?manager.selected:
      manager.hovered?.paneId===paneId&&manager.hovered.visible&&!manager.hideAll?manager.hovered:null;
    if(!drawing)return;
    const rc=manager.renderContext(ctx,paneId,width,height,dpr,font,drawing,drawing===manager.creating);
    if(!rc)return;
    const handles=editableHandles(drawing,rc);
    if(!handles.length)return;
    ctx.save();
    try{
      ctx.setLineDash([]);
      ctx.lineWidth=2;
      ctx.fillStyle=rc.theme==="dark"?"#131722":"#ffffff";
      ctx.strokeStyle="#2962FF";
      if(drawing===manager.hovered&&drawing!==manager.selected)ctx.globalAlpha*=0.6;
      for(const h of handles){
        ctx.beginPath();
        ctx.arc(h.x,h.y,DRAWING_HANDLE_RADIUS,0,Math.PI*2);
        ctx.fill();
        ctx.stroke();
      }
    }finally{ctx.restore()}
  };

  manager.hitTest=hitTest;
  manager.renderOverlay=renderOverlay;
  chart.requestRender("full");
  return()=>{
    if(manager.hitTest===hitTest)manager.hitTest=originalHitTest;
    if(manager.renderOverlay===renderOverlay)manager.renderOverlay=originalOverlay;
    measuring=null;
  };
}
