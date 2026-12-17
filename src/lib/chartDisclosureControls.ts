/**
 * One chart slot controls the visibility of its own native VibeChart buttons.
 * Do not create duplicate zoom or legend controls or modify their callbacks.
 * A tap inside the chart canvas/legend shows both groups; a tap outside that
 * chart (or Escape) hides both. CSS owns the actual visibility.
 */
export function installChartDisclosureControls(
  host:HTMLElement|null,
  chartMount:HTMLElement,
):()=>void{
  if(!host)return()=>{};
  let showing=false;
  const setShowing=(value:boolean)=>{
    if(showing===value)return;
    showing=value;
    host.setAttribute("data-chart-controls-visible",String(value));
  };
  host.setAttribute("data-chart-controls-visible","false");
  const onPointerDown=(event:PointerEvent)=>{
    const target=event.target;
    if(!(target instanceof Element))return;
    const inside=chartMount.contains(target)&&!!target.closest(".vc-chart-area");
    setShowing(inside);
  };
  const onKeyDown=(event:KeyboardEvent)=>{
    if(event.key==="Escape")setShowing(false);
  };
  document.addEventListener("pointerdown",onPointerDown,true);
  document.addEventListener("keydown",onKeyDown,true);
  return()=>{
    document.removeEventListener("pointerdown",onPointerDown,true);
    document.removeEventListener("keydown",onKeyDown,true);
    host.removeAttribute("data-chart-controls-visible");
  };
}
