import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
const dom=new JSDOM("<!doctype html><html><body><div id='test-root'></div></body></html>",{
  url:"http://localhost",pretendToBeVisual:true
});
Object.assign(globalThis,{
  window:dom.window,document:dom.window.document,
  HTMLElement:dom.window.HTMLElement,Element:dom.window.Element,
  Event:dom.window.Event,MouseEvent:dom.window.MouseEvent,
  localStorage:dom.window.localStorage,sessionStorage:dom.window.sessionStorage,
  IS_REACT_ACT_ENVIRONMENT:true
});
// Node 24 may expose navigator as a read-only accessor.
Object.defineProperty(globalThis,"navigator",{value:dom.window.navigator,configurable:true});
let copied="";
Object.defineProperty(dom.window.navigator,"clipboard",{
  value:{writeText:async(s:string)=>{copied=s;}},configurable:true
});
const React=(await import("react")).default;
const {act}=await import("react");
const {createRoot}=await import("react-dom/client");
const {TransactionDetail}=await import("../src/components/dashboard/HideDexHyperliquidActivity");
const {normalizeHyperliquidActivity}=await import("../src/lib/hyperliquidActivity");
const wallet="0x"+"1".repeat(40),recipient="0x"+"2".repeat(40),hash="0x"+"a".repeat(64);
const fixture=normalizeHyperliquidActivity([{
  time:Date.UTC(2026,11,17,3,30),hash,
  delta:{type:"internalTransfer",user:wallet,destination:recipient,usdc:"42.5",fee:"0"}
}],[],wallet)[0];
const host=document.getElementById("test-root")!;
const root=createRoot(host);
let closes=0;
await act(async()=>root.render(React.createElement(TransactionDetail,{row:fixture,onClose:()=>{closes++;}})));
const modal=document.querySelector('[role="dialog"][aria-modal="true"]') as HTMLElement|null;
assert.ok(modal,"Transaction details must open as an accessible modal");
assert.ok(modal.textContent?.includes("Internal transfer"));
assert.ok(modal.textContent?.includes(wallet),"Full sender must appear, not only truncated ID");
assert.ok(modal.textContent?.includes(recipient),"Full destination must appear");
assert.ok(modal.textContent?.includes("42.5 USDC"),"Correct real amount displayed");
assert.ok(modal.className.includes("bg-brand-bg"),"Theme tokens must be used for popup");
assert.equal(document.querySelectorAll('a[href*="hyperliquid.xyz"]').length,0,
  "Transaction details must not navigate users to a competing trading app.");
assert.ok(modal.textContent?.includes("From")&&modal.textContent?.includes("To"),
  "A compact From/To card must replace repeated missing field rows.");
assert.ok(!modal.textContent?.includes("Not provided by Hyperliquid"),
  "Do not repeat unavailable metadata through many empty rows.");
const copy=document.querySelector('button[aria-label="Copy Source wallet"]') as HTMLButtonElement|null;
assert.ok(copy,"Source address copy control exists");
await act(async()=>{copy!.click();await Promise.resolve();});
assert.equal(copied,wallet,"Copied address must be exact");
const deposit=normalizeHyperliquidActivity([{
  time:Date.UTC(2026,8,26,12,37,29),hash,
  delta:{type:"deposit",usdc:"6.86"}
}],[],wallet)[0];
await act(async()=>root.render(React.createElement(TransactionDetail,{row:deposit,onClose:()=>{closes++;}})));
const depositText=document.querySelector('[role="dialog"]')?.textContent||"";
assert.ok(depositText.includes(wallet),
  "Deposit receipt must show the verified Hyperliquid credited account wallet.");
assert.ok(depositText.includes("Source wallet is not included"),
  "Never fake an Arbitrum sender from a HyperCore ledger record.");
assert.equal(document.querySelectorAll('a[href*="hyperliquid.xyz"]').length,0);
const withdrawal=normalizeHyperliquidActivity([{
  time:Date.UTC(2026,7,10,12,29,30),hash,
  delta:{type:"withdraw",usdc:"5.3",fee:"1"}
}],[],wallet)[0];
await act(async()=>root.render(React.createElement(TransactionDetail,{row:withdrawal,onClose:()=>{closes++;}})));
const withdrawalText=document.querySelector('[role="dialog"]')?.textContent||"";
assert.ok(withdrawalText.includes(wallet),"Withdrawal receipt must display debited Hyperliquid account.");
assert.ok(withdrawalText.includes("Destination address is not included"),
  "Unverified external withdrawal destination must not be guessed.");
assert.ok(withdrawalText.includes("Fee: 1 USDC"),"Preserve exchange-reported fee.");
await act(async()=>document.dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:"Escape",bubbles:true})));
assert.equal(closes,1,"Escape closes transaction details");
await act(async()=>root.unmount());
assert.equal(document.querySelector('[role="dialog"]'),null,"Modal unmount cleans portal");
assert.equal(document.body.style.overflow,"","Scroll lock must be restored");
dom.window.close();
console.log("Hyperliquid compact receipt DOM PASS: transfer wallet copy, deposited-to and withdrawn-from account, no competitor link, keyboard close, theme.");
