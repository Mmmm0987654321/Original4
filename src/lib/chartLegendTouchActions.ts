/**
 * Native VibeChart legend buttons are recreated whenever live OHLC data changes.
 * During a mobile touch their original click target can disappear before
 * pointerup, so synthesize ONE coordinate-correct click on the latest native
 * button. We deliberately do not replace the library's Settings/More actions.
 */
export function installReliableLegendTouchActions(host:HTMLElement):()=>void {
  type LegendAction="settings"|"moreMenu";
  let pending:{pointerId:number;source:string;action:LegendAction;x:number;y:number}|null=null;
  let skipNative:{x:number;y:number;at:number}|null=null;
  const selector='.vc-legend-row .vc-legend-btn[data-action="settings"],.vc-legend-row .vc-legend-btn[data-action="moreMenu"]';
  const down=(event:PointerEvent)=>{
    pending=null;
    if(event.pointerType!=="touch"&&event.pointerType!=="pen")return;
    const target=event.target;
    if(!(target instanceof Element))return;
    const button=target.closest<HTMLButtonElement>(selector);
    if(!button||!host.contains(button))return;
    const source=button.closest<HTMLElement>(".vc-legend-row[data-source]")?.dataset.source;
    const action=button.dataset.action;
    if(!source||(action!=="settings"&&action!=="moreMenu"))return;
    pending={pointerId:event.pointerId,source,action,x:event.clientX,y:event.clientY};
  };
  const up=(event:PointerEvent)=>{
    const original=pending;
    if(!original||event.pointerId!==original.pointerId)return;
    pending=null;
    if(Math.hypot(event.clientX-original.x,event.clientY-original.y)>16)return;
    // Use the new DOM node if price updates replaced the pressed button.
    const row=Array.from(host.querySelectorAll<HTMLElement>(".vc-legend-row[data-source]"))
      .find(node=>node.dataset.source===original.source);
    const button=Array.from(row?.querySelectorAll<HTMLButtonElement>(".vc-legend-btn[data-action]")??[])
      .find(node=>node.dataset.action===original.action);
    if(!button)return;
    skipNative={x:event.clientX,y:event.clientY,at:Date.now()};
    // Keep real pointer coordinates: VibeChart uses the event's X/Y to
    // position the native source menu, so HTMLElement.click() would put it at 0.
    button.dispatchEvent(new MouseEvent("click",{
      bubbles:true,cancelable:true,clientX:event.clientX,clientY:event.clientY,
    }));
  };
  const cancel=(event:PointerEvent)=>{if(event.pointerId===pending?.pointerId)pending=null;};
  const click=(event:MouseEvent)=>{
    const previous=skipNative;
    if(!previous||event.detail===0)return; // our synthesized click uses detail 0
    if(Date.now()-previous.at>700){skipNative=null;return;}
    if(Math.hypot(event.clientX-previous.x,event.clientY-previous.y)>22)return;
    if(!(event.target instanceof Element)||!host.contains(event.target))return;
    skipNative=null;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  };
  host.addEventListener("pointerdown",down,true);
  document.addEventListener("pointerup",up,true);
  document.addEventListener("pointercancel",cancel,true);
  host.addEventListener("click",click,true);
  return()=>{
    host.removeEventListener("pointerdown",down,true);
    document.removeEventListener("pointerup",up,true);
    document.removeEventListener("pointercancel",cancel,true);
    host.removeEventListener("click",click,true);
    pending=null;
    skipNative=null;
  };
}
