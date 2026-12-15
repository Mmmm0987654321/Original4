import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import ChartPositionHud from "../src/components/trading/ChartPositionHud";
import {belongsToPerpMarket,plainPerpTicker} from "../src/lib/chartPositionMatching";
import {buildChartLines} from "../src/lib/chartLines";
import type {Position,OpenOrder} from "../src/types";

assert.equal(plainPerpTicker("btc-perp"),"BTC");
assert.equal(plainPerpTicker("ETH/USDC"),"ETH");
assert.equal(belongsToPerpMarket({sourceCoin:"BTC",symbol:"BTC-PERP"},"BTC","BTC"),true);
assert.equal(belongsToPerpMarket({symbol:"BTC-PERP"},"BTC","BTC-PERP"),true);
assert.equal(belongsToPerpMarket({sourceCoin:"xyz:BTC",symbol:"BTC"},"abc:BTC","BTC"),false);
assert.equal(belongsToPerpMarket({sourceCoin:"xyz:BTC",symbol:"BTC"},"xyz:BTC","BTC"),true);
assert.equal(belongsToPerpMarket({symbol:"BTC"},"xyz:BTC","BTC"),false);
assert.equal(belongsToPerpMarket({sourceCoin:"BTC",symbol:"BTC",isSpot:true},"BTC","BTC"),false);
assert.equal(belongsToPerpMarket({sourceCoin:"ETH",symbol:"ETH"},"BTC","BTC"),false);

const position:Position={
  id:"p1",symbol:"BTC-PERP",sourceCoin:"BTC",type:"LONG",
  leverage:10,size:0.05,entryPrice:94000,markPrice:95000,liqPrice:86000,
  margin:470,unrealizedPnl:50,unrealizedPnlPercent:10,
  status:"OPEN",rawSzi:"0.05",
};
const order:OpenOrder={
  id:"o1",symbol:"BTC-PERP",sourceCoin:"BTC",type:"TAKE_PROFIT",
  side:"SELL",price:97000,triggerPrice:97000,size:0.05,
  status:"OPEN",timestamp:"",tpsl:"tp",
};
const lines=buildChartLines({coin:"BTC",positions:[position],orders:[order],mark:95000});
assert.ok(lines.some(l=>l.kind==="entry"&&l.price===94000));
assert.ok(lines.some(l=>l.kind==="liq"&&l.price===86000));
assert.ok(lines.some(l=>l.kind==="tp"&&l.price===97000));
// A different sourceCoin must NEVER be displayed on the wrong HIP-3 chart.
const matching=[position].filter(p=>belongsToPerpMarket(p,"another:BTC","BTC"));
assert.equal(matching.length,0);
// Legacy position data without sourceCoin can be safely attributed only to
// unprefixed standard PERP markets and canonicalized for strict chartLines.
const legacy={...position,sourceCoin:undefined};
assert.ok(belongsToPerpMarket(legacy,"BTC","BTC"));
const legacyLines=buildChartLines({coin:"BTC",positions:[{...legacy,sourceCoin:"BTC"}],orders:[],mark:95000});
assert.ok(legacyLines.some(l=>l.kind==="entry"));

// Position lines must stay represented even when outside the candle scale;
// their coordinates are clamped to the plot's nearest edge in VibePane.
const pane=readFileSync("src/components/trading/VibeTradeChart.tsx","utf8");
assert.ok(pane.includes('const clippedY=Math.max(12,Math.min(plot.height-12,y))'));
assert.ok(pane.includes('position&&<div className="absolute z-[26]'));
// Guard against persisted Spot/Perp mismatch on a single-chart workspace.
// The status fallback also identifies when the wallet query, rather than
// chart rendering, is responsible for a missing live position.
const workspace=readFileSync("src/components/trading/ChartMultiWorkspace.tsx","utf8");
assert.ok(workspace.includes('if(visible.length===1&&selectedSymbol)'));
assert.ok(workspace.includes('saved[first]={...saved[first],symbol:selectedSymbol,mode:initialMode}'));
assert.ok(workspace.includes('positionFeedStatus==="error"'));
assert.ok(workspace.includes('onSlotChange({symbol:choice.symbol,mode:"perp"})'));
const app=readFileSync("src/App.tsx","utf8");
assert.ok(app.includes('positionFeedStatus={!normalizedTradingAddress?'));
assert.ok(app.includes('chartMarketMode={activeTab === ActiveTab.Markets'));

// Render the real shared chart HUD as JSX, using the same position object
// as the bottom Positions tab. This must not depend on chart canvas/settings.
const actualHud=renderToStaticMarkup(React.createElement(ChartPositionHud,{
  position,positionSymbol:"BTC",choices:[],feedStatus:"ready",first:true,
  onSelect:()=>{},
}));
assert.ok(actualHud.includes('data-testid="chart-position-onchart"'));
assert.ok(actualHud.includes("LONG"));
assert.ok(actualHud.includes("94,000"));
assert.ok(actualHud.includes("86,000"));
assert.ok(actualHud.includes("PnL +50"));
const otherMarketHud=renderToStaticMarkup(React.createElement(ChartPositionHud,{
  position:null,positionSymbol:"ETH",
  choices:[{id:position.id,symbol:"BTC",label:"BTC",side:"LONG"}],
  feedStatus:"ready",first:true,onSelect:()=>{},
}));
assert.ok(otherMarketHud.includes('data-testid="chart-position-market-choices"'));
assert.ok(otherMarketHud.includes("View BTC LONG"));
const originalChart=readFileSync("src/components/trading/TVChart.tsx","utf8");
assert.ok(originalChart.includes('typeof isSpot==="boolean"'));
assert.ok(originalChart.includes('(forceShowPositionLines||showPositionLines)'));
assert.ok(workspace.includes('forceShowPositionLines={lines.length>0}'));
assert.ok(workspace.includes('<ChartPositionHud position={matched??null}'));
console.log("Perp position data, real HUD SSR, original-chart line visibility and market choice checks passed.");
