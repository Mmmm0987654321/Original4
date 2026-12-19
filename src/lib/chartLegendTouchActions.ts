import type {Chart} from "vibechart";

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
  // Volume buttons have their own robust, redraw-safe release handler.
  // Keep the existing main candle OHLC handlers entirely unchanged.
  const selector='.vc-legend-row[data-source="main"] .vc-legend-btn:is([data-action="settings"],[data-action="moreMenu"])';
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


const indicatorRowSelector='.vc-legend-row[data-source]:not([data-source="main"]):not([data-source="volume"])';
const reservedSources=["main","volume"];
const freshIndicatorId=(used:Set<string>,sequence:{value:number})=>{
  let id:string;
  do{id="hidedex_indicator_"+(++sequence.value);}while(used.has(id));
  used.add(id);
  return id;
};

/** Old saved charts may contain duplicate native source IDs. Keep the first
 * occurrence and all settings; only assign a fresh ID to ambiguous rows. */
export function repairSavedIndicatorIds<T extends {id:string;priceScaleId?:string}>(indicators:T[]|undefined):T[] {
  if(!Array.isArray(indicators))return [];
  const used=new Set([...reservedSources,...indicators.flatMap(item=>[item.id,item.priceScaleId??""])]);
  const seen=new Set(reservedSources);
  const sequence={value:0};
  return indicators.map(item=>{
    if(item.id&&!seen.has(item.id)){
      seen.add(item.id);
      return item;
    }
    const id=freshIndicatorId(used,sequence);
    seen.add(id);
    return {...item,id};
  });
}

/** Native VibeChart restores explicit IDs without advancing its src_N counter.
 * Use the public addIndicator ID option for new studies so their settings
 * never address a different restored study. No change to inputs or styles. */
export function installUniqueIndicatorIds(chart:Pick<Chart,"addIndicator"|"getIndicators">):()=>void {
  const original=chart.addIndicator;
  const sequence={value:0};
  const add:Chart["addIndicator"]=(def,inputs,options)=>{
    const used=new Set(reservedSources);
    for(const indicator of chart.getIndicators()){
      used.add(indicator.id);
      used.add(indicator.priceScaleId);
    }
    const id=options?.id&&!used.has(options.id)?options.id:freshIndicatorId(used,sequence);
    return original.call(chart,def,inputs,{...options,id});
  };
  chart.addIndicator=add;
  return()=>{if(chart.addIndicator===add)chart.addIndicator=original;};
}

/** Reveal and operate the *native* buttons of an individual indicator row.
 * The native legend replaces its HTML as prices change, so keep disclosure
 * state by unique source ID and resolve the current native target on release. */
export function installIndicatorLegendControls(host:HTMLElement):()=>void {
  type Action="title"|"hide"|"settings"|"remove"|"moreMenu";
  type Target={source:string;action:Action};
  const doc=host.ownerDocument;
  const win=doc.defaultView;
  if(!win)return()=>{};
  let open:string|null=null;
  let pending:(Target&{pointerId:number;x:number;y:number})|null=null;
  let released:(Target&{x:number;y:number;at:number;handled:boolean})|null=null;
  let fallback:number|undefined;
  const rows=()=>Array.from(host.querySelectorAll<HTMLElement>(indicatorRowSelector));
  const uniqueRow=(source:string)=>{
    const matches=rows().filter(row=>row.dataset.source===source);
    // Never guess which indicator to edit if a corrupt layout is ambiguous.
    return matches.length===1?matches[0]:null;
  };
  const targetOf=(target:EventTarget|null):Target|null=>{
    if(!(target instanceof win.Element))return null;
    const row=target.closest<HTMLElement>(indicatorRowSelector);
    const source=row?.dataset.source;
    if(!row||!source||!host.contains(row)||uniqueRow(source)!==row)return null;
    const button=target.closest<HTMLElement>(".vc-legend-btn[data-action]");
    const action=button?.dataset.action;
    if(action==="hide"||action==="settings"||action==="remove"||action==="moreMenu")return {source,action};
    if(target.closest(".vc-legend-title"))return {source,action:"title"};
    return null;
  };
  const decorate=()=>{
    if(open&&!uniqueRow(open))open=null;
    for(const row of rows()){
      const selected=row.dataset.source===open;
      row.toggleAttribute("data-hidedex-indicator-open",selected);
      const title=row.querySelector<HTMLElement>(".vc-legend-title");
      if(!title)continue;
      title.setAttribute("role","button");
      title.setAttribute("tabindex","0");
      title.setAttribute("aria-expanded",String(selected));
      title.setAttribute("aria-label",(title.textContent?.trim()||"Indicator")+" controls");
    }
  };
  const setOpen=(source:string|null)=>{
    if(open===source)return;
    open=source;
    decorate();
  };
  const activate=(target:Target,x:number,y:number)=>{
    const row=uniqueRow(target.source);
    if(!row)return false;
    if(target.action==="title"){
      setOpen(open===target.source?null:target.source);
      return true;
    }
    const button=Array.from(row.querySelectorAll<HTMLButtonElement>(".vc-legend-btn[data-action]"))
      .find(node=>node.dataset.action===target.action);
    if(!button)return false;
    // A real native handler opens the original editor, hides, or removes the
    // exact study. Coordinates are also needed for the native More menu.
    button.dispatchEvent(new win.MouseEvent("click",{bubbles:true,cancelable:true,clientX:x,clientY:y}));
    return true;
  };
  const clearRelease=()=>{
    if(fallback!==undefined)win.clearTimeout(fallback);
    fallback=undefined;
    released=null;
  };
  const finishRelease=()=>{
    if(!released||released.handled)return;
    if(fallback!==undefined)win.clearTimeout(fallback);
    fallback=undefined;
    released.handled=true;
    activate(released,released.x,released.y);
  };
  const outside=(event:PointerEvent)=>{
    // Never suppress an unrelated second interaction.
    clearRelease();
    if(!open)return;
    const target=event.target;
    if(target instanceof win.Element&&target.closest(indicatorRowSelector)===uniqueRow(open))return;
    setOpen(null);
  };
  const down=(event:PointerEvent)=>{
    pending=null;
    if(event.button!==undefined&&event.button!==0)return;
    const target=targetOf(event.target);
    if(!target)return;
    pending={...target,pointerId:event.pointerId,x:event.clientX,y:event.clientY};
    // Do not start a candle/drawing drag from an indicator button or label.
    event.stopPropagation();
  };
  const up=(event:PointerEvent)=>{
    const press=pending;
    if(!press||event.pointerId!==press.pointerId)return;
    pending=null;
    if(Math.hypot(event.clientX-press.x,event.clientY-press.y)>16)return;
    // Let the trusted browser click finish first. Opening a portaled modal
    // during pointerup can make the same gesture hit the new backdrop.
    // The fallback is for touches whose original DOM node vanished.
    released={...press,x:event.clientX,y:event.clientY,at:Date.now(),handled:false};
    fallback=win.setTimeout(finishRelease,40);
  };
  const cancel=(event:PointerEvent)=>{if(event.pointerId===pending?.pointerId)pending=null;};
  const releaseClick=(event:MouseEvent)=>{
    const previous=released;
    if(!previous||event.detail===0||Date.now()-previous.at>700||
      Math.hypot(event.clientX-previous.x,event.clientY-previous.y)>22)return;
    // Capture on document: price redraw or a newly portaled menu may put the
    // browser's trailing click outside the chart mount.
    event.preventDefault();event.stopImmediatePropagation();
    finishRelease();
    clearRelease();
  };
  const click=(event:MouseEvent)=>{
    const target=targetOf(event.target);
    if(target?.action==="title"){
      event.preventDefault();event.stopPropagation();
      activate(target,event.clientX,event.clientY);
    }
  };
  const key=(event:KeyboardEvent)=>{
    if(event.key==="Escape"){setOpen(null);return;}
    if(event.key!=="Enter"&&event.key!==" ")return;
    const target=targetOf(event.target);
    if(target?.action!=="title")return;
    event.preventDefault();event.stopPropagation();
    if(!event.repeat)activate(target,0,0);
  };
  const observer=new win.MutationObserver(decorate);
  observer.observe(host,{childList:true,subtree:true});
  decorate();
  doc.addEventListener("pointerdown",outside,true);
  host.addEventListener("pointerdown",down,true);
  doc.addEventListener("pointerup",up,true);
  doc.addEventListener("pointercancel",cancel,true);
  doc.addEventListener("click",releaseClick,true);
  host.addEventListener("click",click,true);
  doc.addEventListener("keydown",key,true);
  return()=>{
    observer.disconnect();
    doc.removeEventListener("pointerdown",outside,true);
    host.removeEventListener("pointerdown",down,true);
    doc.removeEventListener("pointerup",up,true);
    doc.removeEventListener("pointercancel",cancel,true);
    doc.removeEventListener("click",releaseClick,true);
    host.removeEventListener("click",click,true);
    doc.removeEventListener("keydown",key,true);
    for(const row of rows()){
      row.removeAttribute("data-hidedex-indicator-open");
      const title=row.querySelector(".vc-legend-title");
      title?.removeAttribute("role");title?.removeAttribute("tabindex");
      title?.removeAttribute("aria-expanded");title?.removeAttribute("aria-label");
    }
    pending=null;clearRelease();open=null;
  };
}
