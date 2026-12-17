/**
 * A selected LONG/SHORT *planning drawing* can occupy most of a HYPE chart.
 * Hide its extended stats on a deliberate second tap, but never make the same
 * pointerup deselect a NEW drawing just created with a different tool.
 * This does not touch exchange positions, orders, TP or SL.
 */
export function installSelectedPositionTapDismiss(
  mount:HTMLElement,
  chart:{
    readonly activeTool:string|null;
    readonly drawings:{
      selected:{type:string}|null;
      creating:unknown;
      hitTest(x:number,y:number,paneId:string):
        {drawing:unknown;target:{type:string}|null}|null;
      select(drawing:null):void;
      hovered:unknown;
    };
    requestRender(reason:"full"):void;
  },
):()=>void{
  let pending:{
    id:number;x:number;y:number;drawing:NonNullable<typeof chart.drawings.selected>;
  }|null=null;
  const down=(event:PointerEvent)=>{
    pending=null;
    if(chart.activeTool||chart.drawings.creating||event.button!==0)return;
    const selected=chart.drawings.selected;
    if(selected?.type!=="long_position"&&selected?.type!=="short_position")return;
    const target=event.target;
    if(!(target instanceof Element))return;
    const pane=target.closest<HTMLElement>(".vc-pane");
    if(!pane||!mount.contains(pane))return;
    const rect=pane.getBoundingClientRect();
    try{
      const hit=chart.drawings.hitTest(
        event.clientX-rect.left,event.clientY-rect.top,pane.dataset.pane||"main");
      if(hit?.drawing!==selected||hit.target?.type!=="body")return;
      pending={id:event.pointerId,x:event.clientX,y:event.clientY,drawing:selected};
    }catch{/* A corrupt old drawing must never block new drawing gestures. */}
  };
  const up=(event:PointerEvent)=>{
    const tap=pending;
    pending=null;
    if(!tap||tap.id!==event.pointerId||
      Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>9)return;
    // CRITICAL: VibeChart can create a one-click line/position between DOWN and
    // UP. It automatically switches back to Cross and SELECTS the new object.
    // Checking activeTool only on pointerup would wrongly hide that new drawing.
    if(chart.activeTool||chart.drawings.creating||chart.drawings.selected!==tap.drawing)return;
    chart.drawings.select(null);
    chart.drawings.hovered=null;
    chart.requestRender("full");
  };
  const cancel=()=>{pending=null};
  mount.addEventListener("pointerdown",down,true);
  document.addEventListener("pointerup",up,true);
  document.addEventListener("pointercancel",cancel,true);
  return()=>{
    mount.removeEventListener("pointerdown",down,true);
    document.removeEventListener("pointerup",up,true);
    document.removeEventListener("pointercancel",cancel,true);
    pending=null;
  };
}
