import assert from "node:assert/strict";
import React,{act} from "react";
import {createRoot} from "react-dom/client";
import {JSDOM} from "jsdom";
import ChartPositionHud,{type ChartLineAction} from "../src/components/trading/ChartPositionHud";
import ChartRiskRewardOverlay from "../src/components/trading/ChartRiskRewardOverlay";
import {installReliableLegendTouchActions,installIndicatorLegendControls,repairSavedIndicatorIds,installUniqueIndicatorIds} from "../src/lib/chartLegendTouchActions";
import {installChartDisclosureControls} from "../src/lib/chartDisclosureControls";
import {installVolumeLegendControls} from "../src/lib/chartVolumeLegendControls";
import {installPositionDrawingInteractionGuard} from "../src/lib/chartPositionDrawingGuard";
import {enableTouchPanAcrossPositionDrawings} from "../src/lib/chartRiskRewardTouchPan";
import {installSelectedPositionTapDismiss} from "../src/lib/chartSelectedPositionTapDismiss";
import type {Position} from "../src/types";
import {trimPriceAxisZeros,estimatedUsdVolume,readVolumeDenomination,displayVolume} from "../src/lib/chartDisplayPrefs";
import {initialWorkspaceHeight,FRESH_CHART_HEIGHT,savedCandleSpacing,FRESH_CANDLE_SPACING,readManualViewport} from "../src/lib/chartViewportPrefs";

const dom=new JSDOM("<!DOCTYPE html><html><body><div id='root'></div></body></html>",{
  url:"https://hidedex.test",pretendToBeVisual:true,
});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,Node:dom.window.Node,
  Element:dom.window.Element,HTMLElement:dom.window.HTMLElement,MouseEvent:dom.window.MouseEvent,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,"navigator",{configurable:true,value:dom.window.navigator});
Object.defineProperty(globalThis,"localStorage",{configurable:true,value:dom.window.localStorage});
Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:dom.window.sessionStorage});
// Fresh height is persisted, even after the workspace records its slots.
const heightKey="viewport-test-height",slotsKey="viewport-test-slots";
assert.equal(initialWorkspaceHeight(localStorage,heightKey,slotsKey),FRESH_CHART_HEIGHT);
localStorage.setItem(slotsKey,"[]");
assert.equal(initialWorkspaceHeight(localStorage,heightKey,slotsKey),350);
localStorage.setItem(heightKey,"240");
assert.equal(initialWorkspaceHeight(localStorage,heightKey,slotsKey),240);
localStorage.setItem(heightKey,"410");
assert.equal(initialWorkspaceHeight(localStorage,heightKey,slotsKey),410);
localStorage.removeItem(heightKey);
assert.equal(initialWorkspaceHeight(localStorage,heightKey,slotsKey),240);
localStorage.removeItem(heightKey);localStorage.removeItem(slotsKey);
assert.equal(initialWorkspaceHeight(localStorage,heightKey,slotsKey),350);
localStorage.removeItem(heightKey);
assert.equal(FRESH_CANDLE_SPACING,7);
for(const spacing of [.18,2,6,12.75,45,50])assert.equal(savedCandleSpacing(spacing),spacing);
assert.equal(savedCandleSpacing(NaN),6);
assert.equal(savedCandleSpacing(0),6);
const viewportState={interval:"5",hidedexManualViewport:{interval:"5",mode:"normal",min:44000,max:46000}} as Parameters<typeof readManualViewport>[0];
assert.deepEqual(readManualViewport(viewportState),viewportState.hidedexManualViewport);
assert.equal(readManualViewport({...viewportState,interval:"15"}),undefined);
assert.equal(readManualViewport({...viewportState,hidedexManualViewport:{...viewportState.hidedexManualViewport!,min:NaN}}),undefined);
// Price rendering never loses non-zero digits or changes non-price labels.
for(const [input,expected] of [["46000.00","46000.0"],["45749.50","45749.5"],["0.00001230","0.0000123"],["0.00000001","0.00000001"],["-1.20","-1.2"],["1.00%","1.00%"],["00:03:36","00:03:36"]]){
  assert.equal(trimPriceAxisZeros(input),expected);
}
const candle={time:1,open:100,high:110,low:90,close:104,volume:2};
assert.equal(estimatedUsdVolume(candle),202);
assert.equal(estimatedUsdVolume({...candle,volume:0}),0);
assert.ok(Number.isNaN(estimatedUsdVolume({...candle,volume:undefined})));
assert.ok(Number.isNaN(estimatedUsdVolume({...candle,volume:-1})));
assert.equal(displayVolume(2020000,"usd","BTC"),"≈$2.02M");
assert.equal(displayVolume(56.31,"token","BTC"),"56.31 BTC");
assert.equal(readVolumeDenomination({getItem:()=>null}),"usd");
assert.equal(readVolumeDenomination({getItem:()=>"token"}),"token");
const position:Position={
  id:"demo-hype",symbol:"HYPE-PERP",type:"LONG",leverage:5,
  sourceCoin:"HYPE",size:0.13,entryPrice:78.629,markPrice:60.077,
  liqPrice:49.4358,margin:2.04,unrealizedPnl:-2.41,
  unrealizedPnlPercent:-118,status:"OPEN",rawSzi:"0.13",tpPrice:82,slPrice:55,
};
const root=createRoot(document.getElementById("root")!);
const saved:Array<[string,number|null,number|null]>=[];
let closed=0,setupCalls=0;
const render=async(action:ChartLineAction|null,enabled=true,active:Position=position)=>{
  await act(async()=>root.render(React.createElement(ChartPositionHud,{
    position:active,positionSymbol:"HYPE",orders:[],tradingReady:enabled,
    onReviewClose:()=>{closed++},onSetupRequired:()=>{setupCalls++},
    onSavePositionTpSl:async(p,tp,sl)=>{saved.push([p.id,tp,sl])},
    requestedLineAction:action,
  })));
};
const tap=async(value:string)=>{
  const button=[...document.querySelectorAll("button")].find(b=>
    b.textContent?.trim()===value || b.getAttribute("aria-label")===value);
  assert.ok(button,"Missing clickable button: "+value);
  await act(async()=>{button!.dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,cancelable:true}));});
};
const action=(kind:ChartLineAction["kind"],nonce:number):ChartLineAction=>({
  kind,lineId:"entry",price:78.629,nonce,
});
const modal=()=>document.querySelector('[aria-labelledby="tpsl-sheet-title"]');
await render(null);
assert.equal(modal(),null);
await render(action("entry",1));
assert.ok(document.querySelector('[data-testid="chart-position-action-menu"]'),"Chart menu visible.");
await tap("Set TP");
assert.ok(modal(),"Set TP MUST render shared editor without parent callback.");
assert.deepEqual([...modal()!.querySelectorAll('input[type="number"]')].map(n=>(n as HTMLInputElement).value),["82",""]);
await tap("Cancel");
assert.equal(modal(),null,"Cancel closes editor without signing an order.");
await render(action("entry",2));
await tap("Set SL");
assert.ok(modal(),"Set SL MUST render shared editor.");
assert.deepEqual([...modal()!.querySelectorAll('input[type="number"]')].map(n=>(n as HTMLInputElement).value),["","55"]);
await tap("Cancel");
await render(action("entry",3));
await tap("Close");
assert.equal(closed,1,"Close action remains separate.");
await render({...action("bracket",4),tp:90,sl:51});
assert.ok(modal(),"Long-press Review MUST render exact same editor.");
assert.deepEqual([...modal()!.querySelectorAll('input[type="number"]')].map(n=>(n as HTMLInputElement).value),["90","51"]);
assert.equal(saved.length,0,"Opening a draft MUST NOT trade.");
await tap("Confirm TP / SL");
assert.deepEqual(saved,[["demo-hype",90,51]],"Only confirmed and validated values reach the existing save callback.");
assert.equal(modal(),null,"Successful verified save closes shared editor.");

await render({...action("bracket",5),tp:90,sl:51},false);
assert.ok(modal(),"Even without wallet setup the form must be visible.");
await tap("Verify Trading");
assert.equal(setupCalls,1,"Trading setup requested instead of unauthorized submission.");
assert.equal(saved.length,1);
await render(null,true,{...position,sourceCoin:undefined});
await render(action("entry",6),true,{...position,sourceCoin:undefined});
await tap("Set TP");
assert.ok(modal(),"Legacy chart position without sourceCoin must still open a usable editor.");
await tap("Cancel");

// Real React DOM pointer gestures: green/red planning tool should accept
// manual price-handle drags without touching the trading callback.
const holder=document.createElement("div");
document.body.appendChild(holder);
const riskRoot=createRoot(holder);
let previewMove:{kind:string;y:number}|null=null;
let reviewed=0,discarded=0;
await act(async()=>riskRoot.render(React.createElement(ChartRiskRewardOverlay,{
  draft:{positionId:position.id,entry:78.629,tp:82,sl:55,side:"LONG"},
  layout:{left:90,width:190,entryY:150,tpY:100,slY:250,plotLeft:0,plotTop:0,plotWidth:320,plotHeight:300},
  onDrag:(kind,y)=>{previewMove={kind,y}},
  onDragEnd:()=>{},
  onFit:()=>{},
  onReview:()=>{reviewed++},
  onCancel:()=>{discarded++},
})));
assert.ok(holder.querySelector('[data-testid="chart-profit-zone"]'));
assert.ok(holder.querySelector('[data-testid="chart-loss-zone"]'));
const tpHandle=holder.querySelector('[data-testid="risk-handle-tp"]')!;
const emitPointer=(name:string,y:number)=>{
  const event=new dom.window.Event(name,{bubbles:true,cancelable:true});
  Object.defineProperty(event,"pointerId",{value:7});
  Object.defineProperty(event,"clientY",{value:y});
  tpHandle.dispatchEvent(event);
};
await act(async()=>{
  emitPointer("pointerdown",110);
  emitPointer("pointermove",122);
  emitPointer("pointerup",122);
});
assert.deepEqual(previewMove,{kind:"tp",y:122},
  "Draggable TP handle must generate the user's draft price movement.");
assert.equal(saved.length,1,"Risk zone drag must never submit exchange orders.");
await tap("Review TP/SL before confirming");
await tap("Cancel TP/SL draft");
assert.equal(reviewed,1);
assert.equal(discarded,1);
await act(async()=>riskRoot.unmount());
holder.remove();
// Real DOM regression: mobile Settings and More remain tappable even if
// streaming candle data replaces their button between down and up.
const legendMount=document.createElement("div");
document.body.appendChild(legendMount);
const nativeCalls:Array<{action:string;x:number;y:number}>=[];
const renderLegend=()=>{
  legendMount.innerHTML='<div class="vc-legend-row vc-legend-main" data-source="main"><button class="vc-legend-btn" data-action="settings">Settings</button><button class="vc-legend-btn" data-action="moreMenu">More</button></div>';
  for(const btn of legendMount.querySelectorAll<HTMLButtonElement>(".vc-legend-btn"))
    btn.addEventListener("click",event=>{
      nativeCalls.push({action:btn.dataset.action??"",x:event.clientX,y:event.clientY});
    });
};
const pointer=(name:string,target:Element,pointerId:number,x:number,y:number)=>{
  const e=new dom.window.Event(name,{bubbles:true,cancelable:true});
  Object.assign(e,{pointerId,pointerType:"touch",clientX:x,clientY:y});
  target.dispatchEvent(e);
};
renderLegend();
const uninstallLegendTouch=installReliableLegendTouchActions(legendMount);
pointer("pointerdown",legendMount.querySelector('[data-action="settings"]')!,21,180,110);
renderLegend(); // Live update just before pointerup: original click listener is gone.
pointer("pointerup",legendMount,21,180,110);
assert.deepEqual(nativeCalls,[{action:"settings",x:180,y:110}],
  "Native Settings action survives an OHLC live redraw.");
// Native browser click after pointerup must not call the same action twice.
legendMount.querySelector('[data-action="settings"]')!.dispatchEvent(
  new dom.window.MouseEvent("click",{bubbles:true,clientX:180,clientY:110,detail:1}));
assert.equal(nativeCalls.length,1,"One touch triggers exactly one Settings action.");
pointer("pointerdown",legendMount.querySelector('[data-action="moreMenu"]')!,22,240,120);
renderLegend();
pointer("pointerup",legendMount,22,240,120);
assert.deepEqual(nativeCalls[1],{action:"moreMenu",x:240,y:120},
  "Native More menu receives real pointer coordinates after redraw.");
pointer("pointerdown",legendMount.querySelector('[data-action="settings"]')!,23,180,110);
pointer("pointerup",legendMount,23,260,190);
assert.equal(nativeCalls.length,2,"Scrolling away never opens Settings.");
uninstallLegendTouch();
legendMount.remove();

// Each native study must retain its own actions even after saved-state
// restore and the chart library's frequent live legend replacement.
const savedStudies=[
  {id:"src_1",priceScaleId:"right",inputs:{length:9},styles:{line:"blue"}},
  {id:"src_1",priceScaleId:"right",inputs:{length:26},styles:{line:"green"}},
  {id:"hidedex_indicator_1",priceScaleId:"right",inputs:{length:14},styles:{line:"red"}},
];
const repaired=repairSavedIndicatorIds(savedStudies);
assert.equal(new Set(repaired.map(s=>s.id)).size,3);
assert.equal(repaired[0],savedStudies[0],"Keep an already unique native source.");
assert.equal(savedStudies[1].id,"src_1","Never mutate stored chart objects.");
assert.deepEqual({...repaired[1],id:"src_1"},savedStudies[1],"Repair identity only; keep styles and inputs.");
assert.deepEqual(repairSavedIndicatorIds(repaired),repaired,"Identity migration is idempotent.");
const fakeStudies=repaired.map(s=>({id:s.id,priceScaleId:s.priceScaleId}));
const fakeChart={
  getIndicators:()=>fakeStudies,
  addIndicator:(_def:unknown,_inputs?:unknown,opts?:{id?:string})=>{
    const item={id:opts?.id??"src_1",priceScaleId:"right"};
    fakeStudies.push(item);return item;
  },
} as unknown as Parameters<typeof installUniqueIndicatorIds>[0];
const restoreAdd=installUniqueIndicatorIds(fakeChart);
fakeChart.addIndicator("EMA");fakeChart.addIndicator("EMA Cross");
assert.equal(new Set(fakeStudies.map(s=>s.id)).size,5,"New native IDs cannot collide with restored sources.");
restoreAdd();

const indicatorMount=document.createElement("div");
document.body.appendChild(indicatorMount);
const indicatorCalls:Array<{source:string;action:string;x:number;y:number}>=[];
const indicatorRows=["study_a","study_b","study_c"];
const renderStudies=()=>{
  indicatorMount.innerHTML=indicatorRows.map((source,i)=>
    '<div class="vc-legend-row" data-source="'+source+'"><span class="vc-legend-title">'+(i===2?"RSI":"EMA")+'</span>'+
    '<span class="vc-legend-values">123.45</span><span class="vc-legend-buttons">'+
    ["hide","settings","remove","moreMenu"].map(action=>'<button class="vc-legend-btn" data-action="'+action+'">'+action+'</button>').join("")+
    '</span></div>').join("");
  for(const btn of indicatorMount.querySelectorAll<HTMLButtonElement>(".vc-legend-btn"))
    btn.addEventListener("click",event=>indicatorCalls.push({source:btn.closest<HTMLElement>("[data-source]")!.dataset.source!,action:btn.dataset.action!,x:event.clientX,y:event.clientY}));
};
renderStudies();
const uninstallIndicatorControls=installIndicatorLegendControls(indicatorMount);
const studyRow=(source:string)=>indicatorMount.querySelector<HTMLElement>('[data-source="'+source+'"]')!;
const studyTitle=(source:string)=>studyRow(source).querySelector(".vc-legend-title")!;
const studyButton=(source:string,action:string)=>studyRow(source).querySelector('[data-action="'+action+'"]')!;
const isStudyOpen=(source:string)=>studyRow(source).hasAttribute("data-hidedex-indicator-open");
pointer("pointerdown",studyTitle("study_b"),30,100,80);
renderStudies();
pointer("pointerup",indicatorMount,30,100,80);
indicatorMount.dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,detail:1,clientX:100,clientY:80}));
assert.ok(isStudyOpen("study_b")&&!isStudyOpen("study_a"),"Open the exact selected study, even with the same title.");
for(const [index,action] of ["settings","hide","moreMenu","remove"].entries()){
  pointer("pointerdown",studyButton("study_b",action),31+index,200,110);
  renderStudies();
  pointer("pointerup",indicatorMount,31+index,200,110);
  await Promise.resolve(); // MutationObserver restores disclosure on the new row.
  assert.ok(isStudyOpen("study_b"));
  // The trailing click can land on body after the chart replaces a row or
  // portals a dialog, so the document-level bridge must consume it once.
  document.body.dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,detail:1,clientX:200,clientY:110}));
  assert.equal(indicatorCalls.length,index+1,"One release triggers exactly one native action.");
  assert.deepEqual(indicatorCalls[index],{source:"study_b",action,x:200,y:110});
}
pointer("pointerdown",studyTitle("study_c"),40,100,80);
pointer("pointerup",studyTitle("study_c"),40,100,80);
await new Promise(resolve=>setTimeout(resolve,60)); // No native click after redraw: fallback.
assert.ok(isStudyOpen("study_c")&&!isStudyOpen("study_b"),"Switch between pane studies.");
pointer("pointerdown",studyButton("study_c","remove"),41,100,80);
pointer("pointerup",document.body,41,160,80);
assert.equal(indicatorCalls.length,4,"Scrolling must not trigger a destructive action.");
document.body.dispatchEvent(new dom.window.Event("pointerdown",{bubbles:true}));
assert.ok(!isStudyOpen("study_c"),"Outside tap closes indicator controls.");
studyTitle("study_a").dispatchEvent(new dom.window.KeyboardEvent("keydown",{bubbles:true,key:"Enter"}));
assert.ok(isStudyOpen("study_a"),"Keyboard activation opens the native controls.");
document.dispatchEvent(new dom.window.KeyboardEvent("keydown",{bubbles:true,key:"Escape"}));
assert.ok(!isStudyOpen("study_a"),"Escape closes the controls.");
uninstallIndicatorControls();indicatorMount.remove();

// Volume native legend regression: touch works after live row replacement,
// one gesture cannot double-toggle, and every button keeps its native handler.
const volumeHost=document.createElement("div");
volumeHost.className="hidedex-vibe-host";
volumeHost.innerHTML='<div class="chart"><div class="vc-pane" data-pane="main"><div class="vc-legend"></div></div></div>';
document.body.append(volumeHost);
const volumeMount=volumeHost.querySelector<HTMLElement>(".chart")!;
let volumeVisible=true;
let volumeRefreshes=0;
const volumeNativeCalls:string[]=[];
const renderVolume=()=>{
  const legend=volumeMount.querySelector<HTMLElement>(".vc-legend")!;
  legend.innerHTML='<div class="vc-legend-row vc-legend-main" data-source="main"></div>'+
    (volumeVisible?'<div class="vc-legend-row" data-source="volume">'+
    '<span class="vc-legend-title">Volume</span><span class="vc-legend-values">≈$120K</span>'+
    '<span class="vc-legend-buttons">'+
    ["hide","settings","remove","moreMenu"].map(action=>
      '<button class="vc-legend-btn" data-action="'+action+'">'+action+'</button>').join("")+
    '</span></div>':"");
  for(const btn of legend.querySelectorAll<HTMLButtonElement>(".vc-legend-btn")){
    btn.addEventListener("click",event=>{
      event.stopPropagation();
      volumeNativeCalls.push(btn.dataset.action!);
      if(btn.dataset.action==="hide"||btn.dataset.action==="remove"){
        volumeVisible=false;renderVolume();
      }
    });
  }
};
const volumeFakeChart={
  model:{options:{volume:{get visible(){return volumeVisible}}}},
  applyOptions:(options:{volume?:{visible?:boolean}})=>{
    if(options.volume?.visible){volumeVisible=true;volumeRefreshes++;renderVolume()}
  },
} as unknown as Parameters<typeof installVolumeLegendControls>[2];
renderVolume();
const uninstallVolume=installVolumeLegendControls(volumeHost,volumeMount,volumeFakeChart);
const volumeTitle=()=>volumeMount.querySelector<HTMLElement>('[data-source="volume"] .vc-legend-title')!;
const volumeAction=(name:string)=>volumeMount.querySelector<HTMLButtonElement>('[data-source="volume"] [data-action="'+name+'"]')!;
const volumeOpen=()=>volumeHost.dataset.volumeControlsOpen==="true";
pointer("pointerdown",volumeTitle(),61,75,92);
renderVolume(); // A live candle redraw removes the original pressed DOM node.
pointer("pointerup",document.body,61,75,92);
assert.ok(volumeOpen(),"A single finger tap must open the Volume action bar after redraw.");
document.body.dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,cancelable:true,detail:1,clientX:75,clientY:92}));
assert.ok(volumeOpen(),"The trailing native click must not close the menu twice.");
// Desktop native click also retains the real chart's own handlers.
for(const action of ["settings","moreMenu"]){
  volumeAction(action).dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,detail:1,clientX:180,clientY:100}));
}
assert.deepEqual(volumeNativeCalls,["settings","moreMenu"],"Use actual chart settings and More callbacks.");
// Touch-native action survives a replaced DOM and a click landing on a
// portal backdrop, with EXACTLY one Settings invocation.
pointer("pointerdown",volumeAction("settings"),66,210,117);
renderVolume();
pointer("pointerup",document.body,66,210,117);
document.body.dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,cancelable:true,detail:1,clientX:210,clientY:117}));
assert.deepEqual(volumeNativeCalls,["settings","moreMenu","settings"],
  "Touch Settings must invoke its native callback once after redraw.");
pointer("pointerdown",volumeAction("moreMenu"),67,245,120);
renderVolume();
pointer("pointerup",document.body,67,245,120);
await new Promise(resolve=>setTimeout(resolve,55));
document.body.dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,cancelable:true,detail:1,clientX:245,clientY:120}));
assert.deepEqual(volumeNativeCalls,["settings","moreMenu","settings","moreMenu"],
  "Touch More must survive a missing click without duplicate activation.");
pointer("pointerdown",volumeAction("settings"),62,190,110);
assert.ok(volumeOpen(),"Native action buttons do not dismiss the Volume row on pointerdown.");
document.body.dispatchEvent(new dom.window.Event("pointerdown",{bubbles:true}));
assert.ok(!volumeOpen(),"Outside tap closes selected Volume actions.");
volumeTitle().dispatchEvent(new dom.window.KeyboardEvent("keydown",{bubbles:true,key:"Enter"}));
assert.ok(volumeOpen(),"Keyboard Enter opens the same native Volume controls.");
document.dispatchEvent(new dom.window.KeyboardEvent("keydown",{bubbles:true,key:"Escape"}));
assert.ok(!volumeOpen(),"Escape closes selected Volume controls.");
volumeTitle().dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,detail:1,clientX:100,clientY:80}));
assert.ok(volumeOpen(),"Mouse click also opens Volume despite native bubbling.");
volumeAction("hide").dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,detail:1,clientX:220,clientY:95}));
await Promise.resolve();
const restore=volumeMount.querySelector<HTMLButtonElement>(".hidedex-volume-restore");
assert.ok(restore,"After native Hide/Remove the user must have a way to Show Volume.");
restore!.dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,detail:1,clientX:220,clientY:95}));
await Promise.resolve();
assert.equal(volumeRefreshes,1);
assert.ok(volumeTitle().isConnected,"Restore uses the chart's original Volume source.");
uninstallVolume();volumeHost.remove();
// User interaction regression: no permanent Eye/Settings/More or zoom chrome.
// A chart/OHLC tap reveals them, outside tap or Escape conceals them.
const disclosureHost=document.createElement("div");
disclosureHost.className="hidedex-vibe-host";
disclosureHost.innerHTML='<div class="chart-mount"><div class="vc-chart-area"><div class="vc-pane"><button class="hidedex-ohlc-toggle">OHLC</button><div class="vc-nav-buttons"><button class="vc-nav-btn">Zoom in</button></div></div></div><div class="vc-top-toolbar">Outside chart canvas</div></div>';
document.body.appendChild(disclosureHost);
const disclosureMount=disclosureHost.querySelector<HTMLElement>(".chart-mount")!;
const uninstallDisclosure=installChartDisclosureControls(disclosureHost,disclosureMount);
const visible=()=>disclosureHost.getAttribute("data-chart-controls-visible");
assert.equal(visible(),"false","No auto-open action bars on first render.");
const dispatchDown=(target:Element)=>{
  target.dispatchEvent(new dom.window.Event("pointerdown",{bubbles:true,cancelable:true}));
};
dispatchDown(disclosureHost.querySelector(".vc-pane")!);
assert.equal(visible(),"true","Plot tap reveals native legend and navigation actions.");
dispatchDown(disclosureHost.querySelector(".vc-nav-btn")!);
assert.equal(visible(),"true","Using zoom controls keeps the chart actions visible.");
dispatchDown(disclosureHost.querySelector(".vc-top-toolbar")!);
assert.equal(visible(),"false","Tapping outside the plot conceals both action groups.");
dispatchDown(disclosureHost.querySelector(".hidedex-ohlc-toggle")!);
assert.equal(visible(),"true","OHLC tap reveals the action controls.");
document.dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
assert.equal(visible(),"false","Escape hides transient action bars.");
dispatchDown(disclosureHost.querySelector(".vc-pane")!);
dispatchDown(document.body);
assert.equal(visible(),"false","Tap outside chart hides the action buttons.");
uninstallDisclosure();
assert.equal(disclosureHost.hasAttribute("data-chart-controls-visible"),false);
disclosureHost.remove();
// Position + drawing integration: a live position has an interactive badge
// above the plot. Entering any drawing tool must switch its hit testing off;
// completing a one-shot tool must restore the real position controls.
const positionedHost=document.createElement("div");
positionedHost.className="hidedex-vibe-host";
positionedHost.innerHTML='<div class="vc-pane">HYPE chart</div><div data-chart-position-mark="true"><button data-testid="chart-entry-price-control">↑0.13 P/L</button></div>';
document.body.appendChild(positionedHost);
let tool:string|null=null;
const toolListeners=new Set<()=>void>();
let navigationReturns=0;
const chartWithPosition={
  get activeTool(){return tool},
  drawings:{creating:null as unknown},
  subscribe:(event:string,fn:()=>void)=>{
    assert.equal(event,"toolChanged");
    toolListeners.add(fn);
    return()=>{toolListeners.delete(fn)};
  },
};
const endPositionGuard=installPositionDrawingInteractionGuard(positionedHost,chartWithPosition,()=>navigationReturns++);
const syncTool=()=>{for(const fn of toolListeners)fn()};
assert.equal(positionedHost.dataset.chartToolActive,"false",
  "With an open position and no tool, management badges must stay enabled.");
tool="long_position";syncTool();
assert.equal(positionedHost.dataset.chartToolActive,"true",
  "Selecting Long/Short must send touches past the live position badge.");
tool=null;syncTool(); // Native VibeChart's single-use drawing completion
assert.equal(positionedHost.dataset.chartToolActive,"false");
assert.equal(navigationReturns,1,"When drawing is complete, restore the real position controls.");
tool="short_position";syncTool();
tool=null;syncTool(); // Outside tap cancels without opening an exchange action
assert.equal(navigationReturns,2);
endPositionGuard();
assert.equal(positionedHost.hasAttribute("data-chart-tool-active"),false);
assert.equal(toolListeners.size,0,"No stale touch / chart subscriptions after teardown.");
positionedHost.remove();
// A previously saved HYPE long_position can cover the plot. It must not
// absorb the user's next horizontal swipe, unlike a genuine handle drag.
const plot=document.createElement("div");
plot.innerHTML='<div class="vc-pane" data-pane="main" style="width:320px;height:260px"></div>';
document.body.appendChild(plot);
const pane=plot.querySelector<HTMLElement>(".vc-pane")!;
pane.getBoundingClientRect=()=>({left:10,top:20,width:320,height:260,right:330,bottom:280,x:10,y:20,toJSON:()=>({})});
let activeTool:string|null=null,dragTouches=0,selectedDrawing:any=null;
const savedHypePlan={type:"long_position",id:"saved-hype",points:[{time:1,price:65}]};
const touchManager:any={
  creating:null,
  hitTest:(x:number,y:number)=>({drawing:savedHypePlan,target:{type:"body"}}),
  onPointerDown:()=>{dragTouches++;return true;},
  select:(shape:unknown)=>{selectedDrawing=shape},
};
const chartAdapter:any={drawings:touchManager,get activeTool(){return activeTool}};
const originalDown=touchManager.onPointerDown;
const offTouchPan=enableTouchPanAcrossPositionDrawings(plot,chartAdapter);
const touchEvent=(name:string,x:number,y:number)=>{
  const event=new dom.window.Event(name,{bubbles:true,cancelable:true});
  const contact={identifier:19,clientX:x,clientY:y};
  Object.defineProperty(event,"touches",{value:name==="touchend"?[]:[contact]});
  Object.defineProperty(event,"changedTouches",{value:[contact]});
  pane.dispatchEvent(event);
};
touchEvent("touchstart",80,105);
assert.equal(touchManager.onPointerDown({x:70,y:85,paneId:"main"}),false,
  "HYPE saved Risk/Reward body must not steal the native chart pan.");
touchEvent("touchmove",135,112);
touchEvent("touchend",135,112);
assert.equal(selectedDrawing,null,"A swipe must not select or move a saved HYPE drawing.");
assert.equal(dragTouches,0,"Body hit is bypassed only for touch panning.");
touchEvent("touchstart",80,105);
assert.equal(touchManager.onPointerDown({x:70,y:85,paneId:"main"}),false);
touchEvent("touchend",80,105);
assert.equal(selectedDrawing,savedHypePlan,"A stationary tap still selects the saved drawing.");
selectedDrawing=null;
activeTool="short_position";
touchEvent("touchstart",80,105);
assert.equal(touchManager.onPointerDown({x:70,y:85,paneId:"main"}),true,
  "A NEW Short drawing must receive its native tool touch.");
assert.equal(dragTouches,1);
activeTool=null;
// Once the same plan has been explicitly selected, native body drag wins over
// chart panning even when the finger starts away from a corner handle.
touchManager.selected=savedHypePlan;
selectedDrawing=savedHypePlan;
touchEvent("touchstart",80,105);
assert.equal(touchManager.onPointerDown({x:70,y:85,paneId:"main"}),true,
  "Selected Long/Short must be draggable from any shaded-body area.");
assert.equal(dragTouches,2,"Use the native body drag once selected.");
touchEvent("touchmove",135,112);
touchEvent("touchend",135,112);
assert.equal(selectedDrawing,savedHypePlan,"Body dragging must not deselect the plan.");
offTouchPan();
assert.equal(touchManager.onPointerDown,originalDown,"Restore native pointer handling when pane closes.");
plot.remove();

// HYPE-specific regression: a previously selected native Risk/Reward planning
// drawing must not cause the NEXT Horizontal/Long/Short tool to disappear on
// pointerup. This exact race occurs because the new tool is one-shot, so
// activeTool becomes null BEFORE pointerup.
const dismissHost=document.createElement("div");
dismissHost.innerHTML='<div class="vc-pane" data-pane="main"></div>';
document.body.appendChild(dismissHost);
const dismissPane=dismissHost.querySelector<HTMLElement>(".vc-pane")!;
dismissPane.getBoundingClientRect=()=>({left:10,top:20,width:320,height:260,right:330,bottom:280,x:10,y:20,toJSON:()=>({})});
const oldPlan={type:"long_position",id:"old-hype"};
const newPlan={type:"short_position",id:"fresh-hype"};
const newHorizontal={type:"horizontal_line",id:"new-horizontal"};
let selectedPlan:typeof oldPlan|typeof newPlan|typeof newHorizontal|null=oldPlan;
let drawingTool:string|null=null;
let creatingPlan:unknown=null,selectedClears=0,rendered=0;
const dismissManager={
  get selected(){return selectedPlan},
  get creating(){return creatingPlan},
  hitTest:()=>({drawing:oldPlan,target:{type:"body"}}),
  select:(value:null)=>{selectedClears++;selectedPlan=value},
  hovered:null as unknown,
};
const stopSelectedDismiss=installSelectedPositionTapDismiss(dismissHost,{
  get activeTool(){return drawingTool},
  drawings:dismissManager,
  requestRender:()=>{rendered++},
});
const dispatchPointer=(eventName:string,x=85,y=125,pointerId=47)=>{
  const event=new dom.window.Event(eventName,{bubbles:true,cancelable:true});
  Object.assign(event,{pointerId,button:0,clientX:x,clientY:y});
  (eventName==="pointerdown"?dismissPane:document).dispatchEvent(event);
};
drawingTool="horizontal_line";
dispatchPointer("pointerdown");
selectedPlan=newHorizontal;drawingTool=null; // native one-click tool finished
dispatchPointer("pointerup");
assert.equal(selectedPlan,newHorizontal,"HYPE new horizontal line stays selected.");
assert.equal(selectedClears,0,"Old HYPE selection never erases a fresh drawing.");
selectedPlan=oldPlan;drawingTool=null;
dispatchPointer("pointerdown");
selectedPlan=newPlan; // selection changes before release; never hide the new one
dispatchPointer("pointerup");
assert.equal(selectedPlan,newPlan,"New Long/Short remains selected after native completion.");
assert.equal(selectedClears,0);
selectedPlan=oldPlan;drawingTool=null;
dispatchPointer("pointerdown");dispatchPointer("pointerup");
assert.equal(selectedPlan,null,"Deliberate second tap deselects the SAME old drawing.");
assert.equal(selectedClears,1);assert.equal(rendered,1);
selectedPlan=oldPlan;
dispatchPointer("pointerdown");
dispatchPointer("pointerup",135,160);
assert.equal(selectedClears,1,"A drag never hides selected drawing.");
selectedPlan=oldPlan;drawingTool="long_position";
dispatchPointer("pointerdown");
dispatchPointer("pointerup");
assert.equal(selectedClears,1,"Active tool must not trigger selected-drawing tap hide.");
stopSelectedDismiss();
dismissHost.remove();
await act(async()=>root.unmount());
dom.window.close();
console.log("DOM click regression PASS: both chart menu buttons and long press render the real shared TP/SL modal; it verifies prices and never saves without trading authorization.");
