import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
  hasVerifiedSpotIdentity,syncGlobalMarketSlots,selectSingleChartMarket,resolveMarketPreviewMode,
} from "../src/lib/chartMarketSelection";

// A Spot token has to come from the official catalog, not a Perp fallback.
assert.equal(hasVerifiedSpotIdentity({hasSpot:true,spotSymbol:"@11"}),true);
assert.equal(hasVerifiedSpotIdentity({isSpotOnly:true,spotSymbol:"PURR/USDC"}),true);
assert.equal(hasVerifiedSpotIdentity({hasSpot:true,spotSymbol:null},"@11"),true);
assert.equal(hasVerifiedSpotIdentity({hasSpot:true,spotSymbol:null}),false);
assert.equal(hasVerifiedSpotIdentity({hasSpot:false,spotSymbol:"@11"}),false);
assert.equal(hasVerifiedSpotIdentity(null),false);

// Global header is explicit: 1, 2, 3 and 4 open charts ALL switch to the
// selected coin and selected Spot/Perp mode without losing engine or slot ID.
const four=[
  {symbol:"BTC",mode:"perp" as const,engine:"vibe",slotId:0},
  {symbol:"HYPE",mode:"perp" as const,engine:"original",slotId:1},
  {symbol:"SOL",mode:"spot" as const,engine:"vibe",slotId:2},
  {symbol:"ETH",mode:"perp" as const,engine:"original",slotId:3},
];
for(const count of [1,2,3,4]){
  const slots=four.slice(0,count);
  const before=JSON.stringify(slots);
  const allSpot=syncGlobalMarketSlots(slots,"SOL","spot");
  assert.equal(allSpot.length,count);
  assert.ok(allSpot.every(s=>s.symbol==="SOL"&&s.mode==="spot"),
    count+" chart(s) must all follow top selector on Spot.");
  assert.deepEqual(allSpot.map(s=>s.engine),slots.map(s=>s.engine));
  assert.deepEqual(allSpot.map(s=>s.slotId),slots.map(s=>s.slotId));
  const allPerp=syncGlobalMarketSlots(allSpot,"BTC","perp");
  assert.ok(allPerp.every(s=>s.symbol==="BTC"&&s.mode==="perp"),
    count+" chart(s) must all follow top selector on Perpetual.");
  assert.equal(JSON.stringify(slots),before,"No saved chart preferences are mutated.");
}
const own=selectSingleChartMarket(four,2,"ETH","spot");
assert.equal(own[2].symbol,"ETH");
assert.equal(own[2].mode,"spot");
for(const id of [0,1,3])assert.equal(own[id],four[id],
  "A local chart picker cannot change another pane.");
assert.deepEqual(selectSingleChartMarket(four,-1,"BTC","spot"),four);
assert.deepEqual(selectSingleChartMarket(four,4,"BTC","spot"),four);
// A repeated top selection must sync charts even when App already had BTC Perp.
const diverged=selectSingleChartMarket(four,1,"SOL","spot");
assert.ok(syncGlobalMarketSlots(diverged,"BTC","perp").every(s=>
  s.symbol==="BTC"&&s.mode==="perp"));

// Regression assertions on actual wired sources, not just helper behavior.
const app=readFileSync("src/App.tsx","utf8");
const terminal=readFileSync("src/components/trading/RedesignedTerminal.tsx","utf8");
const workspace=readFileSync("src/components/trading/ChartMultiWorkspace.tsx","utf8");
const selector=readFileSync("src/components/trading/MarketSelector.tsx","utf8");
assert.ok(app.includes("isPerp={activeTab === ActiveTab.Perp ||"),
  "Markets desktop header mode must agree with its chart mode.");
assert.ok(terminal.includes("setGlobalMarketSelectionRevision(revision=>revision+1)"),
  "Selecting the SAME global market again must still update all charts.");
assert.ok(terminal.includes("globalSelectionRevision={globalMarketSelectionRevision}"),
  "Chart workspace must receive global selection intent.");
assert.ok(!terminal.includes("!canToggleSpot &&"),
  "Spot must never silently revert to Perpetual when metadata is delayed.");
assert.ok(terminal.includes("Spot market data unavailable"),
  "Spot-without-feed must display an explicit message, not place a Perp order.");
assert.ok(workspace.includes("syncGlobalMarketSlots(current,selectedSymbol,initialMode)"));
assert.ok(workspace.includes("selectSingleChartMarket(current,picker,symbol,nextMode)"));
assert.ok(workspace.includes("globalSelectionRevision"));
assert.ok(selector.includes("hasVerifiedSpotIdentity(tok)"),
  "Global and per-chart Spot selectors use the same verified catalog rule.");
console.log("Spot/Perp global selection + 1–4 chart synchronization regressions PASS.");

/* The narrow Markets screen, unlike the trade terminal, has a separate
 * header and separate callback. Reproduce a dual-market HYPE selection. */
const dual={hasSpot:true,isSpotOnly:false,spotSymbol:"@123"};
const spotOnly={hasSpot:true,isSpotOnly:true,spotSymbol:"PURR/USDC"};
assert.equal(resolveMarketPreviewMode("HYPE",dual,{symbol:"HYPE",mode:"spot"}),"spot");
assert.equal(resolveMarketPreviewMode("HYPE",dual,{symbol:"HYPE",mode:"perp"}),"perp");
assert.equal(resolveMarketPreviewMode("HYPE",dual,null),"perp");
assert.equal(resolveMarketPreviewMode("BTC",dual,{symbol:"HYPE",mode:"spot"}),"perp");
assert.equal(resolveMarketPreviewMode("PURR",spotOnly,{symbol:"PURR",mode:"perp"}),"spot");
const mobile=readFileSync("src/components/dashboard/MarketsPanel.tsx","utf8");
const mobileApp=app.slice(app.indexOf("{/* MARKETS TABLE SCREEN */}"),app.indexOf("{/* SPOT & PERPETUAL TRADING VIEW TERMINAL */}"));
assert.ok(mobileApp.includes("onSelectToken={handleMobileMarketSelection}"));
assert.ok(mobileApp.includes("selectedMarket={marketViewSelection}"));
assert.ok(app.includes("setMarketViewSelection({symbol,mode})"));
assert.ok(mobile.includes('resolveMarketPreviewMode(selectedSymbol,currentToken,selectedMarket)==="spot"'));
assert.ok(mobile.includes("globalSelectionRevision={globalMarketSelectionRevision}"));
assert.ok(mobile.includes("onSelectMarket={(symbol,mode)=>onSelectToken(symbol,mode)}"));
assert.ok(mobile.includes("setGlobalMarketSelectionRevision(revision=>revision+1)"));
assert.ok(mobile.includes("marketCoin={chartIsSpot?chartCandleCoin:chartMarketCoin}"));
assert.ok(mobile.includes("initialCategory={chartIsSpot?\"spot\":\"perps\"}"));
console.log("Mobile Markets header dual-market selection and exact order-book route regressions PASS.");
