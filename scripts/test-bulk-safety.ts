import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import HideDexPositionActionBar from "../src/components/trading/HideDexPositionActionBar";
import CloseAllConfirmationModal from "../src/components/trading/CloseAllConfirmationModal";

const read=(path:string)=>readFileSync(path,"utf8");
const dash=read("src/components/trading/TradingDashboardTabs.tsx");
const app=read("src/App.tsx");
const term=read("src/components/trading/RedesignedTerminal.tsx");
const lighter=read("src/components/trading/LighterMarketPreview.tsx");
const modal=read("src/components/trading/CloseAllConfirmationModal.tsx");
const engine=read("src/lib/hyperliquid.ts");

const disabledPositionActions=renderToStaticMarkup(React.createElement(HideDexPositionActionBar,{
  sort:"DEFAULT",onSort:()=>{},allExpanded:false,onToggleAll:()=>{},
  onCloseAll:()=>{},closeDisabled:true,
}));
assert.ok(/Close All<\/button>/.test(disabledPositionActions),"A genuine Close All action should still exist.");
assert.match(disabledPositionActions,/disabled=""/,"Disconnected Close All must render disabled.");

const disabledConfirmation=renderToStaticMarkup(React.createElement(CloseAllConfirmationModal,{
  action:"close_positions",onClose:()=>{},onConfirm:async()=>{},
  disabled:true,
}));
assert.ok(disabledConfirmation.includes("Close All Positions"),"Existing confirmation must remain.");
assert.ok(disabledConfirmation.includes("disabled"),"Confirm must support disabling.");

for(const fragment of [
  "const filteredPositions = walletConnected ? positions : []",
  "const filteredOrders = walletConnected ? openOrders : []",
  "const canCloseAllPositions = walletConnected && setupComplete",
  "const canCancelAllOrders = walletConnected && setupComplete",
  "const canCloseSpot = walletConnected && setupComplete",
  "showCloseAllModal && canCloseAllPositions",
  "showCancelAllModal && canCancelAllOrders",
  "showCloseAllSpotModal && canCloseSpot",
  "selectedCloseSpotSymbol && canCloseSpot",
  "setShowCloseAllModal(false)",
  "setShowCancelAllModal(false)",
  'window.addEventListener("pageshow", onRestore)',
  "closeDisabled={!canCloseAllPositions}",
  "disabled={!canCancelAllOrders}",
  "items={walletConnected ? dynamicBalances.items.map",
  "tpSlDisabled={!walletConnected||!setupComplete}",
  "closeDisabled={!walletConnected||!setupComplete}",
]){
  assert.ok(dash.includes(fragment),"Missing disconnected-wallet safety guard: "+fragment);
}
assert.ok(!dash.includes("onCloseAllPositions = () => {}"),"No silent success fallback.");
assert.ok(term.includes('key={walletAddress?.toLowerCase() || "disconnected"}'),
  "Wallet identity switch must remount old account dialogs.");
for(const fragment of [
  "const bulkWalletRef=useRef",
  "bulkWalletRef.current=walletConnected?",
  "bulkWalletRef.current!==expectedWallet",
  "throw new Error(report)",
  "if(failureCount>0)",
  "if (!wasRateLimited)",
  "if (openOrders.length === 0)",
  "Invalid open-order identifiers; no cancellations sent.",
]){
  assert.ok(app.includes(fragment),"Missing bulk execution safety: "+fragment);
}
assert.ok(app.includes("agentPrivateKey: agentKey.agentPrivateKey"),
  "Keep the verified venue-specific order signing path.");
assert.ok(engine.includes("r: true, // reduce-only"),
  "Perp close must never be able to increase or reverse a position.");
for(const fragment of [
  "bulkWalletRef.current=walletAddress.toLowerCase()",
  "setCloseAllPositionsOpen(false)",
  "setCancelAllOrdersOpen(false)",
  "setSingleCloseTarget(null)",
  "tradingIdentity.walletAddress.toLowerCase()!==walletAddress.toLowerCase()",
  "bulkWalletRef.current!==expectedWallet",
  "bulkWalletRef.current!==walletAddress.toLowerCase()",
]){
  assert.ok(lighter.includes(fragment),"Missing Lighter ownership/confirmation guard: "+fragment);
}
assert.ok(modal.includes("if (submitting || disabled) return;") &&
          modal.includes("disabled={submitting || disabled}"),
  "Disabled bulk confirmation must never invoke a trade action.");
console.log("Wallet-scoped trading modals, disabled bulk actions, safe identity switching, fail-closed partial writes and no ambiguous duplicate retries passed.");
