import type {Chart} from "vibechart";

/**
 * Disclose the EXISTING native Volume legend actions, never duplicate their
 * callbacks. VibeChart replaces legend rows on live ticks, which may consume
 * the browser's trailing click before a bubble listener can see it.
 */
export function installVolumeLegendControls(
  host:HTMLElement,
  chartMount:HTMLElement,
  chart:Pick<Chart,"applyOptions"|"model">,
):()=>void{
  const doc=chartMount.ownerDocument;
  const win=doc.defaultView;
  if(!win)return()=>{};
  const rowSelector='.vc-legend-row[data-source="volume"]';
  const titleSelector=rowSelector+' .vc-legend-title';
  const row=()=>chartMount.querySelector<HTMLElement>(rowSelector);
  const titleOf=(target:EventTarget|null)=>{
    if(!(target instanceof win.Element))return null;
    const title=target.closest<HTMLElement>(titleSelector);
    return title&&chartMount.contains(title)?title:null;
  };
  let opened=false;
  type VolumeAction="title"|"hide"|"settings"|"remove"|"moreMenu";
  let pressed:{id:number;x:number;y:number;action:VolumeAction}|null=null;
  let trailing:{x:number;y:number;at:number;action:VolumeAction;handled:boolean}|null=null;
  let fallback:number|undefined;
  const actionOf=(target:EventTarget|null):VolumeAction|null=>{
    if(!(target instanceof win.Element))return null;
    const source=target.closest<HTMLElement>(rowSelector);
    if(!source||!chartMount.contains(source))return null;
    const button=target.closest<HTMLElement>(".vc-legend-btn[data-action]");
    const act=button?.dataset.action;
    if(act==="hide"||act==="settings"||act==="remove"||act==="moreMenu")return act;
    return target.closest(".vc-legend-title")?"title":null;
  };
  let restoreButton:HTMLButtonElement|null=null;
  const decorate=()=>{
    const current=row();
    if(!current)opened=false;
    const value=String(opened);
    if(host.getAttribute("data-volume-controls-open")!==value){
      host.setAttribute("data-volume-controls-open",value);
    }
    const title=current?.querySelector<HTMLElement>(".vc-legend-title");
    if(title){
      title.setAttribute("role","button");
      title.setAttribute("tabindex","0");
      title.setAttribute("aria-expanded",value);
      title.setAttribute("aria-label","Volume indicator controls");
      title.setAttribute("title","Tap to show Volume controls");
    }
    // Native Hide/Remove removes the Volume legend entirely. Keep a compact
    // single-action restore chip rather than stranding the user with no Show.
    const hidden=!chart.model.options.volume.visible;
    const legend=chartMount.querySelector<HTMLElement>('.vc-pane[data-pane="main"] > .vc-legend')
      ??chartMount.querySelector<HTMLElement>(".vc-legend");
    if(hidden&&legend){
      if(!restoreButton||!legend.contains(restoreButton)){
        restoreButton=doc.createElement("button");
        restoreButton.type="button";
        restoreButton.className="hidedex-volume-restore";
        restoreButton.textContent="Volume hidden · Show";
        restoreButton.setAttribute("aria-label","Show volume histogram");
        restoreButton.addEventListener("click",event=>{
          event.preventDefault();event.stopPropagation();
          chart.applyOptions({volume:{visible:true}});
          decorate();
        });
        legend.append(restoreButton);
      }
    }else if(restoreButton){
      restoreButton.remove();
      restoreButton=null;
    }
  };
  const setOpened=(next:boolean)=>{
    if(opened===next)return;
    opened=next;
    decorate();
  };
  const clearTrailing=()=>{
    if(fallback!==undefined){win.clearTimeout(fallback);fallback=undefined;}
    trailing=null;
  };
  const performAction=(action:VolumeAction,x:number,y:number)=>{
    if(action==="title"){setOpened(!opened);return;}
    const current=row();
    const button=Array.from(current?.querySelectorAll<HTMLButtonElement>(".vc-legend-btn[data-action]")??[])
      .find(item=>item.dataset.action===action);
    if(!button)return;
    // Invoke only the native VibeChart button; real pointer coordinates keep
    // its original More menu positioned next to the chart.
    button.dispatchEvent(new win.MouseEvent("click",{
      bubbles:true,cancelable:true,clientX:x,clientY:y,
    }));
  };
  const fallbackRelease=()=>{
    fallback=undefined;
    if(!trailing||trailing.handled)return;
    trailing.handled=true;
    performAction(trailing.action,trailing.x,trailing.y);
  };
  const outside=(event:PointerEvent)=>{
    // A new gesture cancels any old press; the chart-mount capture listener
    // will record the new Volume action if this gesture starts on its row.
    pressed=null;
    clearTrailing();
    if(!opened)return;
    const target=event.target;
    if(target instanceof win.Element&&(
      target.closest(rowSelector)===row()||
      !!target.closest(".hidedex-vibe-menu,.hidedex-vibe-dialog-backdrop,.vc-dialog-backdrop")
    ))return;
    setOpened(false);
  };
  const down=(event:PointerEvent)=>{
    pressed=null;
    if(event.button!==undefined&&event.button!==0)return;
    const action=actionOf(event.target);
    if(!action)return;
    pressed={id:event.pointerId,x:event.clientX,y:event.clientY,action};
    // Keep chart drag tools out of Volume title and native button gestures.
    event.stopPropagation();
  };
  const up=(event:PointerEvent)=>{
    const start=pressed;
    if(!start||start.id!==event.pointerId)return;
    pressed=null;
    if(Math.hypot(event.clientX-start.x,event.clientY-start.y)>16)return;
    if(start.action==="title"){
      // A title has no portaled action, so show immediately on release.
      setOpened(!opened);
      trailing={x:event.clientX,y:event.clientY,at:Date.now(),action:"title",handled:true};
    }else{
      // A Settings/More click can portal a modal. Wait until the native
      // browser click (or a short fallback if live redraw erased its target).
      // The same trailing click must never close that newly opened modal.
      trailing={x:event.clientX,y:event.clientY,at:Date.now(),action:start.action,handled:false};
      fallback=win.setTimeout(fallbackRelease,40);
    }
  };
  const cancel=(event:PointerEvent)=>{
    if(event.pointerId===pressed?.id)pressed=null;
  };
  const click=(event:MouseEvent)=>{
    const prior=trailing;
    if(prior&&Date.now()-prior.at<700&&event.detail!==0&&
      Math.hypot(event.clientX-prior.x,event.clientY-prior.y)<=22){
      // Consume the one real trailing click, wherever a redraw placed it.
      event.preventDefault();event.stopImmediatePropagation();
      if(!prior.handled){
        prior.handled=true;
        performAction(prior.action,prior.x,prior.y);
      }
      clearTrailing();
      return;
    }
    if(!titleOf(event.target))return;
    // Capture before native legend handlers can stop propagation.
    event.preventDefault();event.stopImmediatePropagation();
    setOpened(!opened);
  };
  const key=(event:KeyboardEvent)=>{
    if(event.key==="Escape"){setOpened(false);return;}
    if((event.key!=="Enter"&&event.key!==" ")||event.repeat||!titleOf(event.target))return;
    event.preventDefault();event.stopPropagation();
    setOpened(!opened);
  };
  const observer=new win.MutationObserver(decorate);
  observer.observe(chartMount,{childList:true,subtree:true});
  decorate();
  doc.addEventListener("pointerdown",outside,true);
  chartMount.addEventListener("pointerdown",down,true);
  doc.addEventListener("pointerup",up,true);
  doc.addEventListener("pointercancel",cancel,true);
  doc.addEventListener("click",click,true);
  doc.addEventListener("keydown",key,true);
  return()=>{
    observer.disconnect();
    doc.removeEventListener("pointerdown",outside,true);
    chartMount.removeEventListener("pointerdown",down,true);
    doc.removeEventListener("pointerup",up,true);
    doc.removeEventListener("pointercancel",cancel,true);
    doc.removeEventListener("click",click,true);
    doc.removeEventListener("keydown",key,true);
    restoreButton?.remove();restoreButton=null;
    row()?.querySelector<HTMLElement>(".vc-legend-title")?.removeAttribute("aria-expanded");
    host.removeAttribute("data-volume-controls-open");
    pressed=null;clearTrailing();opened=false;
  };
}
