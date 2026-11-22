import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { deriveHyperliquidPositionMetrics as derive } from "../src/lib/positionMetricIntegrity";
import HideDexPositionHeader from "../src/components/trading/HideDexPositionHeader";
const numberClose=(a:number,b:number,epsilon=0.000001)=>
  assert.ok(Math.abs(a-b)<=epsilon,"Expected "+a+" ≈ "+b);
const base={
  signedSize:0.13,
  entryPx:78.629,
  liveMarkPx:62.349,
  snapshotPositionValue:8.10537,
  snapshotPnl:-2.1164,
  snapshotRoe:-2.6114,
  marginUsed:0.8104381,
  liquidationPx:37.161,
};
const hype=derive(base);
numberClose(hype.unrealizedPnl,-2.1164);
numberClose(hype.posValueUsd,8.10537);
numberClose(hype.entryPrice*0.13,10.22177);
numberClose(hype.unrealizedPnlPercent,100*(-2.1164)/0.8104381,0.01);
assert.equal(hype.availability.margin,true);
assert.equal(hype.availability.liquidation,true);
assert.equal(hype.liqPrice,37.161);
// For SHORT, a lower mark is profit, not a loss.
const short=derive({...base,signedSize:-0.13,entryPx:78.629,liveMarkPx:62.349});
numberClose(short.unrealizedPnl,2.1164);
// No current stream? Use the *exchange-reported* snapshot notional/size.
const snap=derive({...base,liveMarkPx:NaN});
numberClose(snap.markPrice,62.349);
assert.equal(snap.availability.mark,true);
// Never backsolve fictitious 0% risk or ROI when margin/price fields are absent.
const missing=derive({
 signedSize:0.13,entryPx:NaN,liveMarkPx:NaN,
 snapshotPositionValue:NaN,snapshotPnl:NaN,snapshotRoe:NaN,
 marginUsed:NaN,liquidationPx:NaN,
});
assert.equal(missing.availability.entry,false);
assert.equal(missing.availability.mark,false);
assert.equal(missing.availability.margin,false);
assert.equal(missing.availability.pnl,false);
assert.equal(missing.availability.roi,false);
assert.equal(missing.availability.liquidation,false);
const header=renderToStaticMarkup(React.createElement(HideDexPositionHeader,{
 symbol:"HYPE",side:"LONG",isExpanded:false,onToggle:()=>{},
 pnl:missing.availability.pnl?missing.unrealizedPnl:null,
 roi:missing.availability.roi?missing.unrealizedPnlPercent:null,
}));
assert.ok(header.includes("—"),"Unknown PnL is shown as unavailable.");
assert.ok(!header.includes("ROI: 0.00%"),"Unknown ROI must never look like real zero.");
// Verified zero PnL and zero ROE must remain displayable as true zeros.
const flat=derive({...base,liveMarkPx:base.entryPx,snapshotPnl:0,snapshotRoe:0});
assert.equal(flat.unrealizedPnl,0);
assert.equal(flat.unrealizedPnlPercent,0);
assert.equal(flat.availability.pnl,true);
assert.equal(flat.availability.roi,true);
// Unknown collateral: preserve venue-provided snapshot ROE, not "0%".
const fallback=derive({...base,marginUsed:NaN,snapshotRoe:-1.25});
assert.equal(fallback.availability.margin,false);
assert.equal(fallback.availability.roi,true);
numberClose(fallback.unrealizedPnlPercent,-125);
// A null/NaN liquidation price is *not* proof of no liquidation risk.
const missingLiq=derive({...base,liquidationPx:NaN});
assert.equal(missingLiq.availability.liquidation,false);
// Invalid entry price should never synthesize a giant artificial profit.
const badEntry=derive({...base,entryPx:NaN,snapshotPnl:NaN});
assert.equal(badEntry.availability.pnl,false);
const app=readFileSync("src/App.tsx","utf8");
const dash=readFileSync("src/components/trading/TradingDashboardTabs.tsx","utf8");
const types=readFileSync("src/types.ts","utf8");
assert.ok(app.includes("deriveHyperliquidPositionMetrics({"));
assert.ok(app.includes("metricAvailability: metrics.availability"));
assert.ok(types.includes("metricAvailability?:"));
assert.ok(dash.includes('marginRatio!==null?marginRatio.toFixed(2)+"%":"—"'));
assert.ok(!dash.includes("pos.marginRatio !== undefined ? pos.marginRatio : 0"));
assert.ok(dash.includes("Not provided by exchange"));
assert.ok(dash.includes("Not available from exchange"));
assert.ok(dash.includes("Now $")&&dash.includes(" · Entry $"),"Current/entry notional labels must be distinct.");
assert.ok(dash.includes("pos.metricAvailability?.roi === false ? null"));
assert.ok(dash.includes("pos.metricAvailability?.margin===false"));
console.log("Position integrity: HYPE example, long/short PnL, current vs entry value, missing/zero ROI, liquidation and margin status, source-preserving UI PASS.");
