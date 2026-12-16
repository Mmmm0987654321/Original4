import assert from "node:assert/strict";
import React,{act} from "react";
import {createRoot} from "react-dom/client";
import {JSDOM} from "jsdom";
import ChartPositionHud,{type ChartLineAction} from "../src/components/trading/ChartPositionHud";
import ChartRiskRewardOverlay from "../src/components/trading/ChartRiskRewardOverlay";
import TpSlModal from "../src/components/trading/TpSlModal";
import type {Position} from "../src/types";

// Only local mocked callbacks; tests NEVER sign or submit exchange orders.
const dom=new JSDOM("<!DOCTYPE html><html><body><div id='root'></div></body></html>",{
  url:"https://hidedex.test",pretendToBeVisual:true,
});
Object.assign(globalThis,{
  window:dom.window,document:dom.window.document,Node:dom.window.Node,
  Element:dom.window.Element,HTMLElement:dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT:true,
});
Object.defineProperty(globalThis,"navigator",{configurable:true,value:dom.window.navigator});
const position:Position={
  id:"demo-hype",symbol:"HYPE-PERP",sourceCoin:"HYPE",type:"LONG",
  leverage:5,size:0.13,entryPrice:78.629,markPrice:60.077,liqPrice:49.4358,
  margin:2.04,unrealizedPnl:-2.41,unrealizedPnlPercent:-118,
  status:"OPEN",rawSzi:"0.13",tpPrice:82,slPrice:55,
};
const root=createRoot(document.getElementById("root")!);
const requests:Array<{id:string;tp?:number|null;sl?:number|null}>=[];
const saved:Array<[string,number|null,number|null]>=[];
let closed=0,setupCalls=0;
const render=async(action:ChartLineAction|null)=>{
  await act(async()=>root.render(React.createElement(ChartPositionHud,{
    position,positionSymbol:"HYPE",orders:[],
    onReviewClose:()=>{closed++},
    onRequestPositionTpSl:(p,prices)=>requests.push({id:p.id,...prices}),
    requestedLineAction:action,
  })));
};
const tap=async(value:string)=>{
  const button=[...document.querySelectorAll("button")].find(b=>b.textContent?.trim()===value);
  assert.ok(button,"Missing clickable button: "+value);
  await act(async()=>{button!.dispatchEvent(new dom.window.MouseEvent("click",{bubbles:true,cancelable:true}));});
};
const action=(kind:ChartLineAction["kind"],nonce:number):ChartLineAction=>({
  kind,lineId:"entry",price:78.629,nonce,
});
await render(null);
assert.equal(document.querySelector('[data-testid="chart-position-action-menu"]'),null);
await render(action("entry",1));
const menu=document.querySelector('[data-testid="chart-position-action-menu"]')!;
assert.ok(menu.textContent?.includes("↑ 0.13 HYPE"));
const opts=[...menu.querySelectorAll("button")].map(b=>b.textContent?.trim())
  .filter(v=>v==="Set TP"||v==="Set SL"||v?.startsWith("Close this position"));
assert.deepEqual(opts,["Set TP","Set SL","Close this position…"]);
await tap("Set TP");
assert.deepEqual(requests[0],{id:"demo-hype",tp:82});
assert.equal(document.querySelector('[aria-label="Set TP/SL trigger"]'),null,
  "Charts must not open their deprecated separate TP/SL dialog.");
await render(action("entry",2));
await tap("Set SL");
assert.deepEqual(requests[1],{id:"demo-hype",sl:55});
await render(action("entry",3));
await tap("Close this position…");
assert.equal(closed,1,"Only single-position close confirmation should be requested.");
await render({...action("bracket",4),tp:90,sl:51});
assert.deepEqual(requests[2],{id:"demo-hype",tp:90,sl:51},
  "Long-press Review passes exact draft prices to the shared position editor.");
assert.equal(saved.length,0,"Chart request cannot directly trade.");

const modalHost=document.createElement("div");document.body.appendChild(modalHost);
const tpRoot=createRoot(modalHost);
await act(async()=>tpRoot.render(React.createElement(TpSlModal,{
  key:"shared-confirm",
  position,openOrders:[],compact:true,initialPrices:{tp:90,sl:51},
  tradingEnabled:true,onClose:()=>{},
  onSave:async(tp,sl)=>{saved.push([position.id,tp,sl])},
})));
const form=modalHost.querySelector('[role="dialog"]');
assert.ok(form?.textContent?.includes("TP / SL Order Settings"));
assert.equal(modalHost.querySelectorAll('input[type="number"]').length,2);
assert.deepEqual([...modalHost.querySelectorAll('input[type="number"]')].map(n=>(n as HTMLInputElement).value),["90","51"]);
await tap("Confirm TP / SL");
assert.deepEqual(saved,[["demo-hype",90,51]],
  "Shared modal passes validated absolute prices to verified save callback.");
await act(async()=>tpRoot.render(React.createElement(TpSlModal,{
  key:"no-authorization",position,openOrders:[],compact:true,
  tradingEnabled:false,onSetupRequired:()=>{setupCalls++},
  onClose:()=>{},onSave:()=>{throw Error("Unauthorised submit!")},
})));
await tap("Enable Trading");
assert.equal(setupCalls,1,"Unavailable wallet setup requests authorization instead of submitting.");
assert.equal(saved.length,1);
await act(async()=>tpRoot.unmount());modalHost.remove();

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
await tap("✓");
await tap("×");
assert.equal(reviewed,1);
assert.equal(discarded,1);
await act(async()=>riskRoot.unmount());
holder.remove();
await act(async()=>root.unmount());
dom.window.close();
console.log("DOM click regression PASS: all chart actions request one shared TP/SL modal; shared editor verifies prices and never saves without trading authorization.");
