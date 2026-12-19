import type {Chart} from "vibechart";

type Drawings=Chart["drawings"];
type Pointer=Parameters<Drawings["onPointerDown"]>[0];
type TouchBodyCandidate={
  identifier:number;
  startX:number;
  startY:number;
  paneId:string;
  drawing:NonNullable<ReturnType<Drawings["hitTest"]>>["drawing"];
  moved:boolean;
};

/**
 * Mobile-only fix for HYPE/SOL saved Risk-Reward drawings.
 * VibeChart hits the full shaded Long/Short rectangle as an editable body,
 * which ordinarily captures every touch drag and prevents chart scrolling.
 * An UNSELECTED plan yields a swipe to chart navigation; a tap selects it.
 * Once selected, every shaded-body area is draggable via VibeChart's native
 * drag state, as are its handles. Do not intercept an already selected plan. Active new drawing tools
 * continue to receive their native points (do not bypass placement).
 */
export function enableTouchPanAcrossPositionDrawings(
  mount:HTMLElement,
  chart:Pick<Chart,"drawings"|"activeTool">,
):()=>void{
  const manager=chart.drawings;
  const nativeDown=manager.onPointerDown;
  let candidate:TouchBodyCandidate|null=null;
  const start=(event:TouchEvent)=>{
    candidate=null;
    if(event.touches.length!==1||chart.activeTool||manager.creating)return;
    const target=event.target;
    if(!(target instanceof Element))return;
    const pane=target.closest<HTMLElement>(".vc-pane");
    if(!pane||!mount.contains(pane))return;
    const point=event.touches[0];
    const bounds=pane.getBoundingClientRect();
    const paneId=pane.dataset.pane||"main";
    try{
      const hit=manager.hitTest(point.clientX-bounds.left,point.clientY-bounds.top,paneId);
      if(hit?.target?.type!=="body"||
        (hit.drawing.type!=="long_position"&&hit.drawing.type!=="short_position"))return;
      // An explicitly selected plan belongs to the native drawing manager:
      // moving ANY shaded-body area must drag the entire editable plan.
      // Only an UNSELECTED plan yields its body to chart navigation.
      if(manager.selected===hit.drawing)return;
      candidate={identifier:point.identifier,startX:point.clientX,startY:point.clientY,
        paneId,drawing:hit.drawing,moved:false};
    }catch{/* Bad historical drawings must not prevent native chart navigation. */}
  };
  manager.onPointerDown=function(point:Pointer){
    const existing=candidate;
    if(existing&&!chart.activeTool&&!manager.creating&&
      point.paneId===existing.paneId&&
      Math.hypot(point.x-(existing.startX-rectForCandidate().left),
        point.y-(existing.startY-rectForCandidate().top))<5){
      // Let VibeChart enter its normal scroll gesture. Touchend below
      // distinguishes a tap from a pan, without blocking chart panning.
      return false;
    }
    return nativeDown.call(manager,point);
  };
  function rectForCandidate(){
    const pane=mount.querySelector<HTMLElement>('.vc-pane[data-pane="'+(candidate?.paneId||"main")+'"]')||
      mount.querySelector<HTMLElement>(".vc-pane");
    return pane?.getBoundingClientRect()||{left:0,top:0};
  }
  const move=(event:TouchEvent)=>{
    const current=candidate;
    if(!current)return;
    const point=Array.from(event.touches).find(t=>t.identifier===current.identifier);
    if(!point){candidate=null;return;}
    if(Math.hypot(point.clientX-current.startX,point.clientY-current.startY)>9)
      current.moved=true;
  };
  const end=(event:TouchEvent)=>{
    const current=candidate;
    if(!current)return;
    if(Array.from(event.touches).some(t=>t.identifier===current.identifier))return;
    candidate=null;
    const point=Array.from(event.changedTouches).find(t=>t.identifier===current.identifier);
    if(!point||current.moved||chart.activeTool||manager.creating)return;
    if(Math.hypot(point.clientX-current.startX,point.clientY-current.startY)>9)return;
    // A tap still opens the real VibeChart drawing editor, never an exchange
    // position order action. A pan does not select or move the drawing.
    try{manager.select(current.drawing)}catch{/* Malformed saved shape. */}
  };
  const cancel=()=>{candidate=null;};
  mount.addEventListener("touchstart",start,{capture:true,passive:true});
  mount.addEventListener("touchmove",move,{capture:true,passive:true});
  mount.addEventListener("touchend",end,false);
  mount.addEventListener("touchcancel",cancel,false);
  return()=>{
    mount.removeEventListener("touchstart",start,true);
    mount.removeEventListener("touchmove",move,true);
    mount.removeEventListener("touchend",end,false);
    mount.removeEventListener("touchcancel",cancel,false);
    candidate=null;
    manager.onPointerDown=nativeDown;
  };
}
