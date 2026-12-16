import assert from "node:assert/strict";
import React,{act} from "react";
import {createRoot} from "react-dom/client";
import {JSDOM} from "jsdom";
import ChartPositionHud,{type ChartLineAction} from "../src/components/trading/ChartPositionHud";
import ChartRiskRewardOverlay from "../src/components/trading/ChartRiskRewardOverlay";
import type {Position} from "../src/types";

// This DOM-level regression catches buttons that appear on screenshots but
// silently fail to open their real price-entry and close-confirmation flows.
// All exchange actions are mocked; no orders are submitted.
const dom=new JSDOM("<!DOCTYPE html><html><body><div id='root'></div></body></html>",{
  url:"https://hidedex.test",pretendToBeVisual:true,
});
Object.assign(globalThis,{
  window:dom.window,document:dom.window.document,Node:dom.window.Node,
  Element:dom.window.Element,HTMLElement:dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT:true,
});
Object.defineProperty(globalThis,"navigator",{
  configurable:true,value:dom.window.navigator,
});
const position:Position={
  id:"demo-hype",symbol:"HYPE-PERP",sourceCoin:"HYPE",type:"LONG",
  leverage:5,size:0.13,entryPrice:78.629,markPrice:60.077,liqPrice:49.4358,
  margin:2.04,unrealizedPnl:-2.41,unrealizedPnlPercent:-118,
  status:"OPEN",rawSzi:"0.13",tpPrice:82,slPrice:55,
};
const root=createRoot(document.getElementById("root")!);
const saved:Array<[string,number|null,number|null]>=[];
let closed=0;
const render=async(action:ChartLineAction|null,handler=true)=>{
  await act(async()=>root.render(React.createElement(ChartPositionHud,{
    position,positionSymbol:"HYPE",orders:[],
    onReviewClose:()=>{closed++},
    onSavePositionTpSl:handler
      ?async(p,tp,sl)=>{saved.push([p.id,tp,sl])}
      :undefined,
    requestedLineAction:action,
  })));
};
const tap=async(text:string)=>{
  const button=[...document.querySelectorAll("button")]
    .find(b=>b.textContent?.trim()===text);
  assert.ok(button,"Missing clickable button: "+text);
  await act(async()=>{
    button!.dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,cancelable:true}));
  });
};
const action=(kind:ChartLineAction["kind"],nonce:number):ChartLineAction=>({
  kind,lineId:"entry",price:78.629,nonce,
});
await render(null);
assert.equal(document.querySelector('[data-testid="chart-position-action-menu"]'),null);
await render(action("entry",1));
assert.equal(document.querySelector('[data-testid="chart-position-menu-backdrop"]'),null,"No full-screen action backdrop.");
const menu=document.querySelector('[data-testid="chart-position-action-menu"]')!;
assert.ok(menu.textContent?.includes("↑ 0.13 HYPE")&&!menu.textContent?.includes("LONG 0.13"),"Popup direction arrow replaces LONG label.");
const options=[...menu.querySelectorAll("button")].map(x=>x.textContent?.trim())
  .filter(x=>x==="Set TP"||x==="Set SL"||x?.startsWith("Close this position"));
assert.deepEqual(options,["Set TP","Set SL","Close this position…"],
  "Popup must retain only the original three position actions.");
assert.ok([...menu.querySelectorAll("button")]
 .filter(x=>x.textContent?.trim()==="Set TP"||x.textContent?.trim()==="Set SL"||x.textContent?.startsWith("Close this position"))
 .every(x=>(x as HTMLElement).className.includes("text-white")),"All three buttons must have white text.");
await tap("Set TP");
assert.ok(document.querySelector('[aria-label="Set TP/SL trigger"]'),"Set TP must open a real form.");
assert.equal((document.querySelector('input[type="number"]') as HTMLInputElement).value,"82");
await tap("Confirm trigger");
assert.deepEqual(saved,[["demo-hype",82,null]],"TP must reach the existing verified callback.");
await render(action("entry",2));
await tap("Set SL");
assert.ok(document.querySelector('[aria-label="Set TP/SL trigger"]'),"Set SL must open a real form.");
await tap("Confirm trigger");
assert.deepEqual(saved[1],["demo-hype",null,55]);
await render(action("entry",3));
const closeBtn=[...document.querySelectorAll("button")].find(b=>b.textContent?.includes("Close this position"));
assert.ok(closeBtn?.className.includes("text-white"),"Close must have readable white text.");
await act(async()=>closeBtn!.dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true})));
assert.equal(closed,1,"Close must only invoke the selected position confirmation callback.");
await render({...action("bracket",4),tp:90,sl:51});
assert.ok(document.querySelector('[aria-label="Set Take Profit and Stop Loss"]'));
assert.equal(document.querySelectorAll('input[type="number"]').length,2);
await tap("Confirm TP + SL");
assert.deepEqual(saved[2],["demo-hype",90,51],"Risk/reward drag prices must reach the confirmed TP/SL handler together.");
await render(action("entry",5),false);
await tap("Set TP");
assert.ok(document.querySelector('[aria-label="Set TP/SL trigger"]'),"Missing trading handler must NOT cause silent no-op.");
assert.ok(document.querySelector('[role="alert"]')?.textContent?.includes("not connected"));
assert.equal(saved.length,3,"Unavailable handler cannot submit an order.");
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
assert.equal(saved.length,3,"Risk zone drag must never submit exchange orders.");
await tap("✓");
await tap("×");
assert.equal(reviewed,1);
assert.equal(discarded,1);
await act(async()=>riskRoot.unmount());
holder.remove();
await act(async()=>root.unmount());
dom.window.close();
console.log("DOM click regression PASS: Set TP, Set SL, dual TP+SL, white Close, and unavailable-handler feedback.");
