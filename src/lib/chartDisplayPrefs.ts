import {formatVolume,ta,type Bar,type Chart} from "vibechart";

/** Display-only trimming. Never round, truncate a meaningful digit or change a price. */
export function trimPriceAxisZeros(text:string):string{
  if(!/^[+\-−]?\d[\d,]*\.\d+$/.test(text))return text;
  const trimmed=text.replace(/0+$/,"");
  return trimmed.endsWith(".")?trimmed+"0":trimmed;
}

export type VolumeDenomination="usd"|"token";
const VOLUME_KEY="hidedex:vibe:volume-denomination:v1";
const VOLUME_EVENT="hidedex:vibe:volume-denomination-changed";
export function readVolumeDenomination(storage?:Pick<Storage,"getItem">):VolumeDenomination{
  try{return storage?.getItem(VOLUME_KEY)==="token"?"token":"usd"}catch{return "usd"}
}

/** The public candle stream supplies base-asset quantity, not exact quote turnover. */
export function estimatedUsdVolume(bar:Bar):number{
  const v=bar.volume;
  if(typeof v!=="number"||!Number.isFinite(v)||v<0)return NaN;
  if(v===0)return 0;
  const prices=[bar.open,bar.high,bar.low,bar.close];
  if(!prices.every(p=>Number.isFinite(p)&&p>0))return NaN;
  const estimate=v*(bar.open/4+bar.high/4+bar.low/4+bar.close/4);
  return Number.isFinite(estimate)?estimate:NaN;
}

export function displayVolume(value:number,mode:VolumeDenomination,symbol:string):string{
  if(!Number.isFinite(value)||value<0)return "—";
  const amount=value>0&&value<0.000001?value.toExponential(2):formatVolume(value,value>0&&value<1?6:2);
  return mode==="usd"?"≈$"+amount:amount+(symbol?" "+symbol:"");
}

/**
 * Switch only the built-in Volume display (histogram, MA and both legend
 * values). The main market bars and every technical indicator retain their
 * original token volumes. VibeChart 0.1.1 exposes values, but keeps the MA
 * cache private; use its own exported SMA to keep the volume MA consistent.
 */
export function installVolumeDenomination(chart:Chart,symbol:string){
  const model=chart.model,volume=model.volume,main=model.mainSeries;
  const nativeDataChanged=volume.onDataChanged.bind(volume);
  const nativeVolumeLegend=volume.legendItems.bind(volume);
  const nativeMainLegend=main.legendItems.bind(main);
  const cache=volume as unknown as {_ma:Float64Array};
  let storage:Storage|undefined;
  try{storage=window.localStorage}catch{}
  let mode=readVolumeDenomination(storage);
  const controls=new Set<HTMLSelectElement>();
  const panels=new Map<HTMLElement,MutationObserver>();
  const validMode=(v:unknown):v is VolumeDenomination=>v==="usd"||v==="token";

  volume.onDataChanged=()=>{
    nativeDataChanged();
    if(mode!=="usd")return;
    const values=volume.values,bars=main.bars;
    for(let i=0;i<values.length;i++)values[i]=estimatedUsdVolume(bars[i]);
    if(model.options.volume.showMA)cache._ma=ta.sma(values,model.options.volume.maLength);
  };
  volume.legendItems=(index)=>{
    return nativeVolumeLegend(index).map((item,i)=>({
      ...item,value:displayVolume(i===0?volume.values[index]:cache._ma[index],mode,symbol),
    }));
  };
  main.legendItems=(index)=>{
    const i=Math.max(0,Math.min(main.bars.length-1,index));
    return nativeMainLegend(index).map(item=>item.label==="Vol"
      ?{...item,value:displayVolume(volume.values[i],mode,symbol)}:item);
  };
  const refresh=()=>{
    volume.onDataChanged();
    chart.requestRender("full");
    for(const select of controls){
      if(!select.isConnected){controls.delete(select);continue}
      select.value=mode;
    }
  };
  const applyMode=(next:VolumeDenomination)=>{
    if(mode===next)return;
    mode=next;
    refresh();
  };
  const receive=(event:Event)=>{
    const next=(event as CustomEvent).detail;
    if(validMode(next))applyMode(next);
  };
  const receiveStorage=(event:StorageEvent)=>{
    if(event.key===VOLUME_KEY||event.key===null)applyMode(event.newValue==="token"?"token":"usd");
  };
  const chooseMode=(next:VolumeDenomination)=>{
    applyMode(next);
    try{storage?.setItem(VOLUME_KEY,next)}catch{}
    document.dispatchEvent(new CustomEvent(VOLUME_EVENT,{detail:next}));
  };
  document.addEventListener(VOLUME_EVENT,receive);
  window.addEventListener("storage",receiveStorage);
  refresh();

  // Add the option to this chart's real native Volume settings panel, not
  // to a second overlapping settings menu. Reinsert on native dialog rebuild.
  const attachSettings=(panel:HTMLElement)=>{
    if(!panel.querySelector("#vc-settings-volume")||panels.has(panel))return;
    for(const [old,observer] of panels){
      if(!old.isConnected){observer.disconnect();panels.delete(old)}
    }
    for(const select of controls)if(!select.isConnected)controls.delete(select);
    const decorate=()=>{
      const anchor=panel.querySelector<HTMLElement>("#vc-settings-volume");
      if(!anchor||anchor.nextElementSibling?.classList.contains("hidedex-volume-unit-row"))return;
      const doc=panel.ownerDocument;
      const row=doc.createElement("div");row.className="vc-form-row hidedex-volume-unit-row";
      const label=doc.createElement("label");label.textContent="Volume unit";
      const control=doc.createElement("div");control.className="vc-control";
      const select=doc.createElement("select");select.className="vc-select";
      select.setAttribute("aria-label","Volume unit");
      select.title="USD is estimated from candle token volume × average OHLC price (USDC-denominated).";
      for(const [value,title] of [["usd","USD (estimated)"],["token","Token quantity"]]){
        const option=doc.createElement("option");option.value=value;option.textContent=title;select.append(option);
      }
      select.value=mode;
      select.addEventListener("change",()=>{if(validMode(select.value))chooseMode(select.value)});
      select.addEventListener("keydown",event=>event.stopPropagation());
      label.addEventListener("click",()=>select.focus());
      control.append(select);row.append(label,control);anchor.insertAdjacentElement("afterend",row);
      controls.add(select);
    };
    decorate();
    const observer=new MutationObserver(decorate);
    observer.observe(panel,{childList:true,subtree:true});
    panels.set(panel,observer);
  };
  return {
    attachSettings,
    get mode(){return mode},
    setMode:chooseMode,
    dispose(){
      document.removeEventListener(VOLUME_EVENT,receive);
      window.removeEventListener("storage",receiveStorage);
      for(const [panel,observer] of panels){
        observer.disconnect();panel.querySelector(".hidedex-volume-unit-row")?.remove();
      }
      controls.clear();panels.clear();
      volume.onDataChanged=nativeDataChanged;
      volume.legendItems=nativeVolumeLegend;
      main.legendItems=nativeMainLegend;
    },
  };
}

