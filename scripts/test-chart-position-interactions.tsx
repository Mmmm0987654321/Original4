import assert from "node:assert/strict";
import React,{act} from "react";
import {createRoot} from "react-dom/client";
import {JSDOM} from "jsdom";
import ChartPositionHud,{type ChartLineAction} from "../src/components/trading/ChartPositionHud";
import ChartRiskRewardOverlay from "../src/components/trading/ChartRiskRewardOverlay";
import type {Position} from "../src/types";

const dom=new JSDOM("<!DOCTYPE html><html><body><div id='root'></div></body></html>",{
  url:"https://hidedex.test",pretendToBeVisual:true,
});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,Node:dom.window.Node,
  Element:dom.window.Element,HTMLElement:dom.window.HTMLElement,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,"navigator",{configurable:true,value:dom.window.navigator});
Object.defineProperty(globalThis,"localStorage",{configurable:true,value:dom.window.localStorage});
Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:dom.window.sessionStorage});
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
await tap("Close this position…");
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
await act(async()=>root.unmount());
dom.window.close();
console.log("DOM click regression PASS: both chart menu buttons and long press render the real shared TP/SL modal; it verifies prices and never saves without trading authorization.");
