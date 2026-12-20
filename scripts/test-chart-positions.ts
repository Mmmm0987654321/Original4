import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import ChartPositionHud from "../src/components/trading/ChartPositionHud";
import {belongsToPerpMarket,plainPerpTicker} from "../src/lib/chartPositionMatching";
import {positionRiskPreview} from "../src/lib/positionRiskPreview";
import {nativePositionMetrics} from "../src/lib/nativePositionMetrics";
import {calculateDrawingPlan} from "../src/lib/nativeDrawingPlan";
import {installNativePositionSizingTracking} from "../src/lib/nativePositionSizing";
import {installNativePositionLabels,layoutDrawingLabels} from "../src/lib/nativePositionLabels";
import {draftControlLayout,compactPositionMenu} from "../src/lib/compactChartControls";
import {isValidChartTpSlPosition,resolveActiveChartTpSlPosition} from "../src/lib/chartTpSlPosition";
import {buildChartLines} from "../src/lib/chartLines";
import {followManualPriceRange} from "../src/lib/chartManualPriceFollow";
import {ensureSingleUseDrawingMode} from "../src/lib/chartDrawingToolMode";
import {lastPriceEdgePlacement} from "../src/lib/chartLastPriceEdge";
import {installPositionDrawingInteractionGuard} from "../src/lib/chartPositionDrawingGuard";
import {installSelectedPositionTapDismiss} from "../src/lib/chartSelectedPositionTapDismiss";
import {validateChartTrigger,validPendingPrice} from "../src/lib/chartTradingSafety";
import {chartTargetModeError,priceToTargetValue,targetValueToPrice} from "../src/lib/chartTriggerTargets";
import type {Position,OpenOrder} from "../src/types";

// Preserve exact instrument identity. Never draw unrelated account
// positions on the open BTC/ETH/HYPE/SOL chart.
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
  id:"p1",symbol:"HYPE-PERP",sourceCoin:"HYPE",type:"LONG",
  leverage:5,size:0.13,entryPrice:78.629,markPrice:60.077,liqPrice:49.4358,
  margin:2.04,unrealizedPnl:-2.41,unrealizedPnlPercent:-118,
  status:"OPEN",rawSzi:"0.13",
};
const solPosition={...position,id:"p2",symbol:"SOL-PERP",sourceCoin:"SOL"};
const positions=[position,solPosition];
const btcMatches=positions.filter(p=>belongsToPerpMarket(p,"BTC","BTC"));
assert.equal(btcMatches.length,0,"BTC must not show SOL or HYPE positions.");
const hypeMatches=positions.filter(p=>belongsToPerpMarket(p,"HYPE","HYPE"));
assert.equal(hypeMatches.length,1);
assert.equal(hypeMatches[0].id,"p1");

const order:OpenOrder={
  id:"o1",symbol:"HYPE-PERP",sourceCoin:"HYPE",type:"TAKE_PROFIT",
  side:"SELL",price:87,triggerPrice:87,size:0.13,
  status:"OPEN",timestamp:"",tpsl:"tp",
};
const lines=buildChartLines({coin:"HYPE",positions:[position],orders:[order],mark:60.077});
assert.ok(lines.some(l=>l.kind==="entry"&&l.price===78.629));
assert.ok(lines.some(l=>l.kind==="liq"&&l.price===49.4358));
assert.ok(lines.some(l=>l.kind==="tp"&&l.price===87));
const btcLines=buildChartLines({coin:"BTC",positions:[position],orders:[order],mark:44000});
assert.equal(btcLines.length,0,"Unrelated positions/orders must not become BTC lines.");

// The exact Entry price line now owns the NinjaTrader-style quantity, live
// red/green PnL and ×. The in-chart toolbox has no duplicate position row.
const entry=lines.find(l=>l.kind==="entry");
assert.ok(entry);
assert.equal(entry!.price,78.629);
assert.ok(entry!.label.includes("↑ 0.13"));
assert.ok(!entry!.label.includes("LONG")&&!entry!.label.includes("SHORT"));
assert.ok(entry!.label.includes("-2.41 USD"));
assert.equal(entry!.color,"#77c7af","LONG position guide remains green despite negative P/L.");
const winning={...position,unrealizedPnl:2.41};
const winningEntry=buildChartLines({coin:"HYPE",positions:[winning],orders:[],mark:60.077})
  .find(l=>l.kind==="entry");
assert.equal(winningEntry?.color,"#77c7af","LONG remains green when profitable.");
const shortEntry=buildChartLines({coin:"HYPE",positions:[{...position,type:"SHORT",unrealizedPnl:2.41}],orders:[],mark:60.077}).find(l=>l.kind==="entry");
assert.equal(shortEntry?.color,"#ff9c9c","SHORT stays red regardless of positive P/L.");
assert.ok(shortEntry?.label.includes("↓ 0.13")&&shortEntry.label.includes("+2.41 USD"));
assert.ok(!entry!.label.includes("Avg"));
assert.ok(!entry!.label.includes("Entry 78.629"));
assert.ok(!entry!.label.includes(" ×"));
const actualHud=renderToStaticMarkup(React.createElement(ChartPositionHud,{
  position,positionSymbol:"HYPE",onReviewClose:()=>{},
}));
assert.equal(actualHud,"","The in-chart TP/SL menu must remain completely hidden until the user taps the Entry price tag.");
const unmatchedHud=renderToStaticMarkup(React.createElement(ChartPositionHud,{
  position:null,positionSymbol:"BTC",onReviewClose:()=>{},
}));
assert.equal(unmatchedHud,"","A BTC chart with no BTC position stays free of position widgets.");

// Both engines still receive actual matching market prices. Offscreen
// Advanced markers only have arrow tags, never false full-width lines
// at the clamped price, and are kept clear of toolbar/time-axis regions.
const pane=readFileSync("src/components/trading/VibeTradeChart.tsx","utf8");
assert.ok(pane.includes("let aboveSlot=0;"));
assert.ok(pane.includes("let belowSlot=0;"));
assert.ok(pane.includes('data-position-edge={mark.offscreen??"inside"}'));
assert.ok(pane.includes("borderTopWidth:mark.offscreen?0:1"));
assert.ok(!pane.includes("const clippedY=Math.max(12,Math.min(plot.height-12,y))"));

const workspace=readFileSync("src/components/trading/ChartMultiWorkspace.tsx","utf8");
assert.ok(workspace.includes("belongsToPerpMarket(p,marketCoin,displayMarketSymbol)"));
assert.ok(workspace.includes("<ChartPositionHud position={matched??null}"));
assert.ok(workspace.includes("onReviewClose={onClosePosition}"));
assert.ok(workspace.includes("forceShowPositionLines={lines.length>0}"));
assert.ok(!workspace.includes("positionChoices"));
assert.ok(!workspace.includes("availablePositionMarkets"));
assert.ok(!workspace.includes("Connect wallet to display open Perp positions."));
assert.ok(!workspace.includes("title=\"Review position close\""));
assert.equal(workspace.split("<ChartPositionHud").length-1,1,"Exactly one in-chart management toolbox per chart slot.");
assert.ok(workspace.includes('data-testid="chart-price-position-viewport"'));
assert.ok(workspace.includes('l.kind!=="liq"'),"Do not show floating Liquidation tags on the candle chart.");
assert.ok(workspace.indexOf('data-testid="chart-price-position-viewport"')<workspace.indexOf("<ChartPositionHud"));

const originalChart=readFileSync("src/components/trading/TVChart.tsx","utf8");
const originalOverlay=readFileSync("src/lib/klineLines.ts","utf8");
assert.ok(originalChart.includes('typeof isSpot==="boolean"'));
assert.ok(originalChart.includes("(forceShowPositionLines||showPositionLines)"));
assert.ok(originalOverlay.includes("const EDGE_PAD =\n  32;"));

const app=readFileSync("src/App.tsx","utf8");
assert.ok(app.includes("chartMarketMode={activeTab === ActiveTab.Markets"));

// Validation prevents immediate-trigger TP/SL orders and wrong-market changes.
assert.equal(validateChartTrigger(position,"tp",80),null);
assert.equal(validateChartTrigger(position,"sl",59),null);
assert.ok(validateChartTrigger(position,"tp",50));
assert.ok(validateChartTrigger(position,"sl",61));
assert.ok(validateChartTrigger({...position,sourceCoin:undefined},"tp",80));
assert.ok(validateChartTrigger({...position,status:"CLOSED"},"tp",80));
// Confirmed and newly created TP/SL share identical direction checks.
// SL may cross ENTRY to lock profit, but cannot cross the current MARK.
// TP remains on the profitable side of both ENTRY and MARK.
const longBelowMark:Position={...position,type:"LONG",entryPrice:1560,markPrice:1540,size:0.0126};
assert.equal(validateChartTrigger(longBelowMark,"tp",1580),null);
assert.equal(validateChartTrigger(longBelowMark,"sl",1520),null);
assert.ok(validateChartTrigger(longBelowMark,"sl",1594.37),"LONG SL cannot be dragged above entry.");
assert.ok(validateChartTrigger(longBelowMark,"tp",1550),"LONG TP cannot be dragged below entry.");
assert.ok(validateChartTrigger(longBelowMark,"tp",1560),"LONG TP must strictly exceed entry.");
assert.ok(validateChartTrigger(longBelowMark,"sl",1540),"LONG SL must be below current mark.");
const shortAboveMark:Position={...position,type:"SHORT",entryPrice:1560,markPrice:1580,size:0.0126};
assert.equal(validateChartTrigger(shortAboveMark,"tp",1540),null);
assert.equal(validateChartTrigger(shortAboveMark,"sl",1590),null);
assert.ok(validateChartTrigger(shortAboveMark,"sl",1550),"SHORT SL cannot be below entry.");
assert.ok(validateChartTrigger(shortAboveMark,"tp",1594),"SHORT TP cannot be above entry.");
assert.ok(validateChartTrigger(shortAboveMark,"tp",1570),"SHORT TP must be below current mark.");
// Winning LONG: manual SL above entry, but strictly below mark.
const winningLong:Position={...position,type:"LONG",entryPrice:1000,markPrice:1100,size:1};
assert.equal(validateChartTrigger(winningLong,"sl",1080),null,"LONG can lock profit above entry.");
assert.equal(validateChartTrigger(winningLong,"sl",1000),null,"LONG can move SL to break even.");
assert.equal(validateChartTrigger(winningLong,"sl",950),null,"LONG can use conventional loss-side stop.");
assert.ok(validateChartTrigger(winningLong,"sl",1100),"LONG SL cannot equal current mark.");
assert.ok(validateChartTrigger(winningLong,"sl",1120),"LONG SL cannot exceed current mark.");
assert.equal(validateChartTrigger(winningLong,"tp",1150),null);
assert.ok(validateChartTrigger(winningLong,"tp",1050),"LONG TP must be above current mark.");
// Winning SHORT: manual SL below entry, but strictly above mark.
const winningShort:Position={...position,type:"SHORT",entryPrice:1000,markPrice:900,size:1};
assert.equal(validateChartTrigger(winningShort,"sl",920),null,"SHORT can lock profit below entry.");
assert.equal(validateChartTrigger(winningShort,"sl",1000),null,"SHORT can move SL to break even.");
assert.equal(validateChartTrigger(winningShort,"sl",1050),null,"SHORT can use conventional loss-side stop.");
assert.ok(validateChartTrigger(winningShort,"sl",900),"SHORT SL cannot equal current mark.");
assert.ok(validateChartTrigger(winningShort,"sl",880),"SHORT SL cannot fall below current mark.");
assert.equal(validateChartTrigger(winningShort,"tp",850),null);
assert.ok(validateChartTrigger(winningShort,"tp",950),"SHORT TP must be below current mark.");
// Recheck the mark at confirmation time to reject stale drag prices.
assert.ok(validateChartTrigger({...winningLong,markPrice:1070},"sl",1080));
assert.ok(validateChartTrigger({...winningShort,markPrice:930},"sl",920));
assert.ok(validateChartTrigger({...longBelowMark,metricAvailability:{entry:false,mark:true,margin:true,pnl:true,roi:true,liquidation:true}},"tp",1580),
 "Unavailable entry data must fail closed.");
assert.ok(validateChartTrigger({...longBelowMark,markPrice:NaN},"tp",1580),
 "Unavailable current mark must fail closed.");
assert.ok(!validPendingPrice(0));
assert.ok(!validPendingPrice(Infinity));
assert.ok(validPendingPrice(62.25));
const managementHud=renderToStaticMarkup(React.createElement(ChartPositionHud,{
  position,positionSymbol:"HYPE",orders:[{...order,oid:101}],
  onReviewClose:()=>{},onSavePositionTpSl:()=>{},onCancelOrder:()=>{},onModifyOrder:()=>{},
}));
assert.equal(managementHud,"","Even with orders, TP/SL and Orders actions must not float over the chart before a tap.");
const managementWorkspace=readFileSync("src/components/trading/ChartMultiWorkspace.tsx","utf8");
assert.ok(!managementWorkspace.includes('aria-label="Trade from this chart"'),"No redundant chart trade plus button.");
assert.ok(managementWorkspace.includes('onSavePositionTpSl={onSavePositionTpSl}'));
assert.ok(managementWorkspace.includes('onModifyOrder={onModifyOrder}'));
assert.ok(managementWorkspace.includes('onCancelOrder={onCancelOrder}'));
const terminal=readFileSync("src/components/trading/RedesignedTerminal.tsx","utf8");
assert.ok(terminal.includes('onRequestPositionTpSl={requestChartTpSl}'),"Chart routes TP/SL to parent modal.");
assert.ok(terminal.includes('<TpSlModal key={request.nonce}'),"Chart uses same TP/SL editor as Positions.");
assert.ok(terminal.includes('await onSavePositionTpSl(latest,tp,sl)'),"Shared editor saves via existing wallet-scoped trading handler.");
assert.ok(terminal.includes('currentWalletRef.current!==request.wallet'),"Disallow stale-wallet TP/SL saves.");
assert.ok(terminal.includes('onSavePositionTpSl={onSavePositionTpSl} tradingReady={setupComplete} onSetupRequired={onSetupRequired} onCancelOrder={onCancelOrder}'));
assert.ok(terminal.includes('onModifyOrder={onModifyOrder}'));
const chart=readFileSync("src/components/trading/VibeTradeChart.tsx","utf8");
assert.ok(chart.includes('onLineAction(mark.kind,mark.key,mark.price)'));
assert.ok(chart.includes('mark.kind==="entry"?"chart-entry-price-line"'));
assert.ok(chart.includes('data-testid="chart-entry-price-control"'));
assert.ok(chart.includes('onLineAction("entry",mark.key,mark.price)'));
assert.ok(chart.includes('onLineAction("close",mark.key,mark.price)'));
assert.ok(chart.includes('borderTopWidth:mark.offscreen?0:1'));
assert.ok(chart.includes('borderTopStyle:mark.dashed?"dashed":"solid"'));
assert.ok(!chart.includes('data-testid="chart-offscreen-level-guide"'));
assert.ok(!chart.includes('w-[57px]'),"Do not duplicate native price-axis tags inside the position badge.");
assert.ok(!chart.includes('max-w-[240px] items-center gap-1 rounded border bg-brand-surface/95'));
const klinePane=readFileSync("src/components/trading/KLineChartPane.tsx","utf8");
const klineOverlays=readFileSync("src/lib/klineLines.ts","utf8");
assert.ok(klinePane.includes("onLineAction,"));
assert.ok(klinePane.includes("syncKlinePriceLines("));
assert.ok(klineOverlays.includes("'chart-rect:' + line.id"));
assert.ok(klineOverlays.includes("'chart-text:' + line.id"));
assert.ok(klineOverlays.includes('if(chosen&&chosen.kind!=="liq")'));
assert.ok(klineOverlays.includes('key:"chart-close-rect:"+line.id'));
assert.ok(klineOverlays.includes('onLineAction("close",pos.id,pos.price)'));
assert.ok(klineOverlays.includes('if(line.kind==="entry")return label;'));
assert.ok(klineOverlays.includes('const label=line.label;'));
assert.ok(klineOverlays.includes("onClick:onTagClick"));
const advanced=readFileSync("src/components/trading/VibeTradeChart.tsx","utf8");
assert.ok(advanced.includes("raw.yToPrice(y)"));
assert.ok(advanced.includes('data-testid="chart-tpsl-drag-preview"'));
assert.ok(advanced.includes("onLineAction(draft.kind,draft.id,draft.price,true)"));
assert.ok(advanced.includes("onPointerCancel={cancelLineDrag}"));
const hudSource=readFileSync("src/components/trading/ChartPositionHud.tsx","utf8");
assert.ok(hudSource.includes("requestedLineAction.isDrag?requestedLineAction.price:undefined"));
assert.ok(hudSource.includes('requestedLineAction.kind==="cancel-protection"')&&
  hudSource.includes('showOrder(order,"cancel")'),"Cancel X must open verified order confirmation.");
const quickPreviewSection=advanced.split('const moveQuickProtection=')[1]?.split('const endQuickProtection=')[0]??"";
const confirmedPreviewSection=advanced.split('const moveLineDrag=')[1]?.split('const endLineDrag=')[0]??"";
const confirmedReleaseSection=advanced.split('const endLineDrag=')[1]?.split('const cancelLineDrag=')[0]??"";
assert.ok(quickPreviewSection.includes('validateChartTrigger(p,start.kind,price)')&&
  confirmedPreviewSection.includes('validateChartTrigger(positionRef.current,start.kind,price)')&&
  confirmedPreviewSection.includes('dragCurrentRef.current=null;')&&
  confirmedReleaseSection.includes('if(start.moved)')&&
  confirmedReleaseSection.includes('validateChartTrigger(positionRef.current,draft.kind,draft.price)'),
  "Quick and confirmed TP/SL drags both reject wrong-side prices; invalid drags never open the editor.");
assert.ok(advanced.includes('onLineAction?.(value.kind,value.id,value.price,true)')&&
  hudSource.includes('showTrigger(requestedLineAction.kind,requestedLineAction.isDrag?requestedLineAction.price:undefined)'),
  "Existing protected order confirmation still handles dragged price.");
assert.ok(advanced.includes('data-testid="chart-tpsl-drag-preview"')&&
  !advanced.includes('preview {fmt(dragPreview.price)} · Confirm to save')&&
  advanced.includes('Math.min(mark.y,dragPreview.y)')&&
  advanced.includes('width:"min(188px,calc(100% - 5px))"')&&
  !advanced.includes('timeSpacing*5'),
  "Temporary TP/SL drag zone matches the compact Entry/TP/SL badge width.");
assert.ok(advanced.includes('mark.kind==="tp"?"TP":mark.kind==="sl"?"SL"')&&
  !advanced.includes('mark.kind==="tp"?"Take Profit":mark.kind==="sl"?"Stop Loss"'),
  "Confirmed protection badges must say TP/SL only, not full words.");
assert.ok(advanced.includes('lines.some(item=>item.kind===kind)')&&
  advanced.includes('Number(kind==="tp"?position.tpPrice:position.slPrice)>0'),
  "Quick-create TP/SL buttons disappear when real confirmed protection exists.");
assert.ok(advanced.includes('aria-label={"Review cancel "+(mark.kind==="tp"?"TP":"SL")')&&
  advanced.includes('onLineAction("close",mark.key,mark.price)'),
  "All three badges preserve their distinct cancel/close controls.");
assert.ok(advanced.includes('priceToTargetValue(position,"pnl",dragPreview.price)')&&
  advanced.includes('previewPnlText')&&
  advanced.includes('P/L —'),
  "Display gross P/L only with verified entry/size; otherwise label unavailable.");
assert.ok(advanced.includes('priceLine:{visible:true,width:1,style:1,color:theme.mode==="light"')&&
  advanced.includes('hidedex-position-entry-badge grid h-6 min-w-0 grid-cols-[28px_52px_minmax(0,1fr)]'),
  "Current-market guide stays neutral, and Entry/TP/SL use identical 3-cell content grids.");
assert.ok(advanced.includes('w-[188px] max-w-[calc(100vw-115px)]')&&
  advanced.includes('onLineAction("cancel-protection",mark.key,mark.price)'),
  "TP and SL confirmed badges match Entry width, height and protected cancel.");
assert.ok(advanced.includes('grid h-6 w-[188px] max-w-[calc(100vw-115px)] min-w-0 shrink-0')&&
  advanced.includes('absolute right-0 -top-[12px] flex h-6 max-w-none')&&
  !advanced.includes('grid h-6 w-[min(188px,calc(100%-5px))]'),
  "Entry parent must not compress its 188px badge via percentage-based min() width.");
assert.ok(advanced.includes('grid-cols-[28px_52px_minmax(0,1fr)]'),
  "Quantity and P/L have consistent fixed-column allocation on Entry and protection badges.");
assert.ok(hudSource.includes('setPositionEditor({'),"Chart click opens the shared editor in its own component.");
assert.ok(hudSource.includes('<TpSlModal'),"Both position menu actions mount the real Positions TP/SL editor.");
assert.ok(hudSource.includes('createPortal(')&&hudSource.includes('document.body'),"Editor overlays chart outside clipped chart layers.");
assert.ok(hudSource.includes('action.type==="bracket"'));
assert.ok(hudSource.includes('validateChartTrigger(selectedPosition,"tp",tp)'));
assert.ok(hudSource.includes('validateChartTrigger(selectedPosition,"sl",sl)'));
assert.ok(hudSource.includes("await onModifyOrder!(selectedOrder.id,price,selectedOrder.size)"));
assert.ok(hudSource.includes("await onCancelOrder!(selectedOrder.id)"));
assert.ok(hudSource.includes('data-testid="chart-position-action-menu"'));
assert.ok(hudSource.includes('setPositionMenuOpen(true)'));
assert.ok(hudSource.includes('requestedLineAction.kind==="close"&&current'));
assert.ok(hudSource.includes('showTrigger("tp")'));
assert.ok(hudSource.includes('showTrigger("sl")'));
assert.ok(!hudSource.includes('data-testid="chart-position-tools"'));
assert.ok(!hudSource.includes('className="flex min-h-9 min-w-0 items-center'));
const terminalClose=readFileSync("src/components/trading/RedesignedTerminal.tsx","utf8");
assert.ok(terminalClose.includes("position.sourceCoin!==chartCloseCandidate.sourceCoin"));
assert.ok(terminalClose.includes("return onClosePosition(position,percent);"));
assert.ok(!terminalClose.includes("return onCloseAllPositions(position,percent);"));
// Entry, Take Profit and Stop Loss share the same compact right-side width
// and 24px height. The long press still opens only a visual planning draft.
assert.ok(advanced.includes('w-[188px] max-w-[calc(100vw-115px)]'),
  "Entry, TP and SL boxes share a deterministic 188px outer width.");
assert.ok(advanced.includes('hidedex-position-entry-badge grid h-6 min-w-0 grid-cols-[28px_52px_minmax(0,1fr)]')&&
  advanced.includes('grid-cols-[minmax(0,1fr)_20px]')&&
  advanced.includes('className="grid h-full min-w-0 flex-1 grid-cols-[28px_52px_minmax(0,1fr)]'),
  "Entry, TP and SL share equal label, quantity, P/L and close-control column widths.");
assert.ok(!advanced.includes("autoFittedEntry"),"Do not flatten candles to fit distant Entry.");
assert.ok(advanced.includes('setTimeout(()=>'));
assert.ok(advanced.includes('},700)'),"Mobile long-press activates quickly.");
assert.ok(advanced.includes('openRiskReward()'),"Long hold must open the green/red visual risk tool, not a form.");
assert.ok(advanced.includes('onPointerCancel={entryPointerEnd}'));
assert.ok(!advanced.includes('data-testid="chart-offscreen-level-guide"'));
assert.ok(advanced.includes('left:mark.left'));
assert.ok(advanced.includes('Math.max(0,plot.left-root.left)'));
assert.ok(advanced.includes('scale.setPriceRange({min:low-span*0.08,max:high+span*0.08},true)'));
assert.ok(!hudSource.includes('data-testid="chart-position-menu-backdrop"'),"Only in-chart popup, no screen backdrop.");
assert.ok(hudSource.includes('data-testid="chart-action-modal-backdrop"'));
assert.ok(!hudSource.includes('Set TP + SL together'),"Remove unnecessary extra popup buttons.");
assert.ok(!hudSource.includes('Show full Entry line'),"Move price-scale fit to risk planning tool activation.");
assert.ok(hudSource.includes('bg-[#303744]')&&hudSource.includes('text-white'),"White text on neutral controls.");
assert.ok(hudSource.includes('Set Take Profit + Stop Loss'));
assert.ok(hudSource.includes('text-white'));
assert.ok(hudSource.includes('showBracket({tp:requestedLineAction.tp,sl:requestedLineAction.sl})'));
assert.ok(hudSource.includes('Confirm TP + SL'));
assert.ok(hudSource.includes('openPositionEditor(kind==="tp"'),"Set TP and Set SL both open local shared modal.");
assert.ok(hudSource.includes('openPositionEditor({'),"Long-press review opens the same local editor.");
assert.ok(hudSource.includes('await onSavePositionTpSl(editorPosition,tp,sl)'),"Existing verified callback remains the only order-save path.");
assert.ok(managementWorkspace.includes('onFitPosition={engine==="vibe"&&matched?'));
assert.ok(klineOverlays.includes('onRightClick:onTagContext'));
assert.ok(klineOverlays.includes('onDoubleClick:onTagContext'));
const riskTool=readFileSync("src/components/trading/ChartRiskRewardOverlay.tsx","utf8");
const appTrading=readFileSync("src/App.tsx","utf8");
assert.ok(appTrading.includes("hidedex_last_selected_symbol_v1"),"Preserve active market on reload.");
assert.ok(appTrading.includes("mappedTokens.some(t=>t.symbol===current)"),"Validate market before restore.");
assert.ok(workspace.includes("onSelectMarket?.(symbol,nextMode)"),"Single-chart selector updates active market.");
assert.ok(advanced.includes('chart.drawings.setTemplate("long_position"'),"Native drawing mode restored.");
assert.ok(advanced.includes("alwaysShowStats:false"),"Native stats hide when deselected.");
assert.ok(advanced.includes("setPointerCapture(event.pointerId)"),"Keep gesture after long press.");
assert.ok(advanced.includes("moveRiskHandle(kind,event.clientY)"),"Dragging Entry previews TP/SL.");
assert.ok(hudSource.includes("style={positionMenuStyle}")&&hudSource.includes("compactPositionMenu(plot"),"Small popup stays anchored to actual position inside the chart.");
const vibeCss=readFileSync("src/components/trading/vibe-theme.css","utf8");
assert.ok(advanced.includes("clearNativeDetailsOnOutside"),"Click outside chart hides drawing details.");
assert.ok(advanced.includes("installSelectedPositionTapDismiss(el,chart)"),"Only the originally selected drawing may be dismissed by a body tap; new tools and drags must be preserved.");
assert.ok(advanced.includes("compact:true,alwaysShowStats:false"),
  "Native canvas labels are replaced by bounded in-place drawing labels.");
assert.ok(advanced.includes('typeof d.style.labelTextColor==="string"?d.style.labelTextColor:"#ffffff"'),
  "User-edited native drawing text color must survive chart reload.");
assert.ok(advanced.includes("showPriceLabels:false"),"Native long/short drawing price tags must not duplicate the axis.");
assert.ok(!advanced.includes("NativePositionDrawingPanel"),"Restore original native editing toolbar; no duplicate controls.");
assert.ok(vibeCss.includes(".vc-floating-toolbar:not([hidden])")&&vibeCss.includes("flex-wrap:nowrap!important"),"Native toolbar stays in one row.");
assert.ok(!vibeCss.includes('[data-native-position-selected="true"] .vc-floating-toolbar'),"Do not suppress native toolbar.");
assert.ok(advanced.includes("chart.drawings.changed.subscribe("),
  "Drag, style edit, and lock changes must sync displayed numbers.");
assert.ok(advanced.includes("chart.drawings.setTemplate(\"long_position\"")&&
          advanced.includes("chart.drawings.setTemplate(\"short_position\""),
  "Both drawing sides retain editable VibeChart tool templates.");
const drawnLong={
  type:"long_position",points:[{time:0,price:100},{time:1,price:110},{time:1,price:95}],
  style:{accountSize:1000,risk:25,riskDisplayMode:"percents",pointValue:1,lotSize:1,qtyPrecision:2,currency:"USD",
    hidedexAccountEntered:true,hidedexRiskEntered:true},
};
const nativeLong=nativePositionMetrics(drawnLong,0.5);
assert.ok(nativeLong);
assert.equal(nativeLong!.sizingConfirmed,true);
assert.equal(nativeLong!.qty,50);
assert.equal(nativeLong!.reward,500);
assert.equal(nativeLong!.riskAmount,250);
assert.equal(nativeLong!.ratio,2);
assert.equal(nativeLong!.targetPct,10);
assert.equal(nativeLong!.stopPct,-5);
assert.equal(nativeLong!.targetTicks,20);
assert.equal(nativeLong!.stopTicks,10);
assert.equal(nativeLong!.accountAtTarget,1500);
assert.equal(nativeLong!.accountAtStop,750);
const nativeShort=nativePositionMetrics({
  ...drawnLong,type:"short_position",
  points:[{time:0,price:100},{time:1,price:90},{time:1,price:105}],
},0.5);
assert.ok(nativeShort);
assert.equal(nativeShort!.side,"SHORT");
assert.equal(nativeShort!.reward,500);
assert.equal(nativeShort!.riskAmount,250);
assert.equal(nativeShort!.targetPct,10);
assert.equal(nativeShort!.stopPct,-5);
const leveraged=nativePositionMetrics({...drawnLong,style:{...drawnLong.style,leverage:2}},0.5);
assert.equal(leveraged?.qty,20);
assert.equal(leveraged?.reward,200);
assert.equal(nativePositionMetrics({...drawnLong,points:[{time:0,price:0},...drawnLong.points.slice(1)]},0.5),null);
assert.equal(nativePositionMetrics({...drawnLong,type:"hline"},0.5),null);
assert.ok(advanced.includes("installNativePositionLabels(drawing)"),"New drawings always compute their own risk/reward plan.");
const emitted:string[]=[];
const rects:{x:number;y:number;w:number;h:number}[]=[];
const labelFonts:string[]=[];
const fakeCanvas={
  set font(value:string){labelFonts.push(value)},get font(){return ""},
  save:()=>{},restore:()=>{},setLineDash:()=>{},measureText:(t:string)=>({width:t.length*6}),
  beginPath:()=>{},moveTo:(_x:number,_y:number)=>{},lineTo:(_x:number,_y:number)=>{},stroke:()=>{},
  fillRect:(x:number,y:number,w:number,h:number)=>rects.push({x,y,w,h}),
  strokeRect:()=>{},fillText:(t:string)=>emitted.push(t),
};
let originalCalls=0;
const nativeMock={...drawnLong,style:{...drawnLong.style,alwaysShowStats:false,showPriceLabels:false},
  render:(rc:{selected:boolean})=>{originalCalls++;assert.equal(rc.selected,false)}};
installNativePositionLabels(nativeMock as any);
const nativeCtx={ctx:fakeCanvas,selected:true,creating:false,hovered:false,width:220,height:300,
  priceFormat:{precision:2},mainSeries:{minMove:.5,bars:[{close:101}]},fontFamily:"sans-serif",
  toPixel:(p:{time:number;price:number})=>({x:60+p.time*50,y:150-(p.price-100)*4})};
nativeMock.render(nativeCtx);
assert.equal(originalCalls,1);
assert.ok(emitted.some(t=>t==="TARGET · +10%")&&
  emitted.some(t=>t==="STOP LOSS · −5%")&&
  emitted.some(t=>t==="Price: 110")&&
  emitted.some(t=>t==="Price: 95")&&
  emitted.some(t=>t==="Profit: +500 USDC")&&
  emitted.some(t=>t==="Amount: 1,500 USDC")&&
  emitted.some(t=>t==="Loss: −250 USDC")&&
  emitted.some(t=>t==="Amount: 750 USDC")&&
  emitted.some(t=>t==="Risk/Reward: 2")&&
  emitted.some(t=>t==="P&L: +50 USDC")&&
  emitted.some(t=>t==="Qty: 50")&&
  emitted.some(t=>t==="ENTRY · 100"),
  "LONG clean three panels show one price, percentage, profit/loss, amount, entry, P&L, Qty and R:R.");
assert.ok(labelFonts.some(f=>f.startsWith("500 11px")),
  "Compact drawing labels retain an 11px medium-weight font.");
assert.ok(!emitted.some(t=>t.includes("ticks")||t.includes("Est. P/L")),
  "Reference displays the numeric tick count and P&L without clutter.");
assert.equal(rects.length,3);
for(const r of rects)assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=220&&r.y+r.h<=300);
for(let i=1;i<rects.length;i++)assert.ok(rects[i].y>=rects[i-1].y+rects[i-1].h);
emitted.length=0;nativeMock.render({...nativeCtx,selected:false});
assert.equal(emitted.length,0,"Deselected drawing hides stats.");
// Exactly the same visual formatting must work when the drawing is SHORT.
const shortMock={
  ...drawnLong,type:"short_position",
  points:[{time:0,price:100},{time:1,price:90},{time:1,price:105}],
  style:{...drawnLong.style,alwaysShowStats:false,showPriceLabels:false},
  render:(rc:{selected:boolean})=>{assert.equal(rc.selected,false)},
};
installNativePositionLabels(shortMock as any);
emitted.length=0;
shortMock.render(nativeCtx as any);
assert.ok(emitted.some(t=>t==="TARGET · +10%")&&
  emitted.some(t=>t==="STOP LOSS · −5%")&&
  emitted.some(t=>t==="Price: 90")&&
  emitted.some(t=>t==="Price: 105")&&
  emitted.some(t=>t==="Profit: +500 USDC")&&
  emitted.some(t=>t==="Loss: −250 USDC")&&
  emitted.some(t=>t==="Amount: 1,500 USDC")&&
  emitted.some(t=>t==="Amount: 750 USDC")&&
  emitted.some(t=>t==="Risk/Reward: 2")&&
  emitted.some(t=>t==="P&L: −50 USDC")&&
  emitted.some(t=>t==="Qty: 50"),
  "SHORT clean labels and values preserve the correct inverse P&L.");
rects.length=0;emitted.length=0;
shortMock.render({...nativeCtx,width:180} as any);
assert.equal(rects.length,3,"Narrow mobile Short tool still renders three non-overlapping labels.");
assert.ok(emitted.some(t=>t==="Risk/Reward: 2")&&emitted.some(t=>t.startsWith("TARGET"))&&
  emitted.some(t=>t.startsWith("STOP LOSS")),
  "Narrow mobile uses compact R:R instead of hiding Target, Stop, or ratio.");
for(const box of rects){
  assert.ok(box.x>=0&&box.y>=0&&box.x+box.w<=180&&box.y+box.h<=300,
    "Narrow mobile label backgrounds must remain inside the chart.");
}
const collision=layoutDrawingLabels([
  {kind:"target",lines:["Target","profit"],y:40,outside:-1,color:"green"},
  {kind:"entry",lines:["Entry","Qty"],y:41,outside:0,color:"grey"},
  {kind:"stop",lines:["Stop","loss"],y:42,outside:1,color:"red"},
],160,140,12);
assert.equal(collision.length,3);
assert.ok(collision.every((r,i)=>r.top>=4&&r.top+r.h<=136&&(!i||r.top>=collision[i-1].top+collision[i-1].h)));

// Actual long-press position drafts anchor controls alongside the right-side
// green/red box, without overlapping either level or leaving the chart.
for(const width of [160,240,360,720]){
  const plot={plotLeft:45,plotTop:70,plotWidth:width,plotHeight:300};
  const draftWidth=Math.max(100,Math.min(148,width*.33));
  const left=plot.plotLeft+Math.max(6,width-draftWidth-12);
  const box=draftControlLayout({...plot,left,width:draftWidth,entryY:200},110,320);
  assert.equal(box.tp.left,left);
  assert.equal(box.sl.left,left);
  assert.equal(box.tp.width,draftWidth);
  assert.equal(box.sl.width,draftWidth);
  assert.ok(box.toolbar.left+box.toolbar.width<=box.tp.left-4,
    "Cancel/review buttons stay immediately beside the compact shaded draft.");
  assert.ok(box.toolbar.left>=plot.plotLeft&&box.toolbar.top>=plot.plotTop);
}
// Cancel dialogs show only title, close, Back and Confirm cancel; do not
// affect the order ID used internally to cancel the exact selected order.
assert.ok(hudSource.includes('!(action.type==="order"&&action.op==="cancel")&&'),
  "Cancel modal hides order ID paragraph and warning, keeping selected-order binding.");
assert.ok(hudSource.includes('Cancel pending order')&&hudSource.includes('Confirm cancel')&&
  hudSource.includes("await onCancelOrder!(selectedOrder.id)"),
  "Cancellation still targets the exact pending order after confirmation.");
assert.ok(advanced.includes('Math.min(148,plotWidth*.33)'),
  "Real position long-press risk/reward draft is narrower than before.");
// Exercise actual layout geometry for narrow phone, ordinary mobile,
 // desktop, and near-coincident or offscreen target/stop handles.
const overlaps=(a:{left:number;top:number;width:number;height:number},b:{left:number;top:number;width:number;height:number})=>
  a.left<b.left+b.width&&a.left+a.width>b.left&&a.top<b.top+b.height&&a.top+a.height>b.top;
for(const width of [160,220,260,320,720]){
 for(const height of [140,220,420]){
  const plot={plotLeft:45,plotTop:70,plotWidth:width,plotHeight:height};
  for(const [tp,sl] of [[-300,900],[900,-300],[100,101],[100,100],[500,510],[80,90]]){
   {
    const boxes=draftControlLayout(plot,tp,sl);
    assert.equal(boxes.toolbar.width,44);
    assert.equal(boxes.toolbar.height,22);
    const {toolbar,tp:targetBox,sl:stopBox}=boxes;
    for(const b of Object.values(boxes)){
      assert.ok(b.left>=plot.plotLeft&&b.left+b.width<=plot.plotLeft+width);
      assert.ok(b.top>=plot.plotTop&&b.top+b.height<=plot.plotTop+height);
    }
    assert.ok(!overlaps(toolbar,targetBox)&&!overlaps(toolbar,stopBox)&&!overlaps(targetBox,stopBox),"Draft controls never cover either draggable target/stop handle.");
   }
  }
 }
}
for(const width of [160,230,320,780]){
 const plot={left:40,top:60,width,height:240};
 for(const y of [65,165,265]){
  const anchor={left:plot.left+width-115,top:y,width:110,height:24};
  const box=compactPositionMenu(plot,anchor);
  assert.ok(box.width<=164&&box.left>=plot.left&&box.left+box.width<=plot.left+width);
  assert.ok(box.top>=plot.top&&box.top+60<=plot.top+plot.height);
  assert.ok(!overlaps({...box,height:60},anchor));
 }
}
assert.ok(riskTool.includes("if(active.current.moved)onDrag"),"Tapping a draft label without dragging must not change its trigger price.");
assert.ok(!riskTool.includes("flex-1 truncate px-0.5"),"No oversized stats in the draft toolbar.");
assert.ok(hudSource.includes("grid grid-cols-3 gap-0.5"),"Three compact actions in one row.");
assert.ok(advanced.includes("right:mark.right"),"Chart position line must end before the real price axis.");
assert.ok(!advanced.includes('aria-label={"Fit real "+symbol+" entry price on chart"}'),"Remove unwanted offscreen ↕ button.");
assert.ok(advanced.includes('borderTopWidth:mark.offscreen?0:1'),"Real entry horizontal guide only at visible real price.");
assert.ok(advanced.includes("riskPanTimer.current=setInterval"),"Hold near an edge must scroll the chart scale.");
assert.ok(advanced.includes("stopRiskPan()"),"Pan timer always stops on release/cancel.");
assert.ok(riskTool.includes("plotBottom")&&riskTool.includes("plotY"),"Risk zones stay inside the actual plot.");
assert.ok(advanced.includes("plotTop:plot.top-root.top"),"Risk layout uses live chart geometry.");
assert.ok(!riskTool.includes("onClick={onFit}"),"Remove the visible fit action; retain existing edge dragging.");
const vibeStyles=readFileSync("src/components/trading/vibe-theme.css","utf8");
assert.ok(vibeStyles.includes(".vc-pane-buttons")&&vibeStyles.includes("display: none !important"),"Remove redundant pane chrome.");
assert.ok(appTrading.includes("onSavePositionTpSl={"));
assert.ok(appTrading.includes("handleSavePositionTpSl"));
const tradingTerminal=readFileSync("src/components/trading/RedesignedTerminal.tsx","utf8");
assert.ok(tradingTerminal.includes("createPortal(")&&tradingTerminal.includes("document.body"),"TP/SL editor renders above chart overlays.");
assert.ok(tradingTerminal.includes("requestChartTpSl=useCallback"),"Both action paths reach one callback.");
assert.ok(!tradingTerminal.includes("!position.sourceCoin)return"),"Optional legacy sourceCoin must not silently block the editor.");
assert.ok(tradingTerminal.includes("resolveActiveChartTpSlPosition(positions,request.position)"),"Current position verified.");
assert.ok(tradingTerminal.includes("tradingReady={setupComplete}"),"Chart receives actual trading authorization state.");
assert.ok(workspace.includes("onSetupRequired={onSetupRequired}"),"Trading setup action reaches chart.");
const mobileMarkets=readFileSync("src/components/dashboard/MarketsPanel.tsx","utf8");
// Critical regression: Markets on narrow screens mounts a DIFFERENT chart
// workspace than the wide Spot/Perp terminal. Previously this route omitted
// BOTH onSavePositionTpSl and onSetupRequired, producing a fake "not enabled"
// state and an unavailable Verify button on an already-authorized wallet.
assert.ok(appTrading.includes("onSavePositionTpSl={handleSavePositionTpSl}"),
  "App must pass the existing TP/SL exchange handler to mobile Markets.");
assert.ok(mobileMarkets.includes("onSavePositionTpSl={onSavePositionTpSl} tradingReady={walletConnected&&setupComplete}"),
  "Mobile Markets chart must use the real wallet trading state and handler.");
assert.ok(mobileMarkets.includes("onSetupRequired={onSetupRequired} onCancelOrder={onCancelOrder}"),
  "Mobile chart must pass the existing verification callback, never a fake fallback.");
assert.ok(!mobileMarkets.includes("onSetupRequired = () => {}"),
  "Never hide a missing wallet setup callback behind a no-op.");
assert.equal((mobileMarkets.match(/<TradingDashboardTabs/g)||[]).length,2,
  "Both Markets Chart and Order Book tabs must share one position-order callback.");
assert.equal((mobileMarkets.match(/onSavePositionTpSl={onSavePositionTpSl}/g)||[]).length,3,
  "Mobile chart + two Positions sections must all receive the same TP/SL handler.");
assert.equal((mobileMarkets.match(/setupComplete={setupComplete}/g)||[]).length,2,
  "Positions sections must not use the old misleading true setupComplete default.");

const sharedModal=readFileSync("src/components/trading/TpSlModal.tsx","utf8");
assert.ok(sharedModal.includes('initialPrices?:{tp?:number|null;sl?:number|null}'),"Drag drafts prefill the same position editor.");
assert.ok(sharedModal.includes('compact=false'),"Chart compact mode does not replace Positions workflow.");
assert.ok(sharedModal.includes('const alreadyApproved=await onSetupRequired()'),
  "Chart's Verify Trading must first check existing approvals.");
assert.ok(sharedModal.includes('if(alreadyApproved!==true)'),
  "Keep the TP/SL editor open when existing trading approval is verified.");
assert.ok(sharedModal.includes('verifyingSetup?"Checking Approvals…"'),
  "Users need a visible read-only verification state.");
assert.ok(sharedModal.includes('existing approvals first'),
  "Do not falsely claim permissions are absent before checking.");
assert.ok(sharedModal.includes('blockingMessage?:string|null'),"Stale position shows a visible reason.");
assert.ok(sharedModal.includes('disabled={!!blockingMessage||'),"Stale trade cannot submit.");
assert.ok(sharedModal.includes('px-3 py-2 text-xs text-brand-text">'),"Trading setup warning must be valid JSX.");
assert.ok(sharedModal.includes('validateChartTrigger(position,"tp",tpPrice)')&&sharedModal.includes('validateChartTrigger(position,"sl",slPrice)'),"Shared TP/SL validation protects both entry points.");
assert.ok(sharedModal.includes('Profit USD')&&sharedModal.includes('Loss USD')&&sharedModal.includes('Profit Price'),"Existing position mode selectors remain in shared modal.");
assert.ok(riskTool.includes('"chart-profit-zone"'));
assert.ok(riskTool.includes('"chart-loss-zone"'));
assert.ok(riskTool.includes('data-testid={"risk-handle-"+kind}'));
assert.ok(riskTool.includes("Review TP/SL"));
assert.ok(riskTool.includes("positionRiskPreview("),"Target/Stop labels calculate position-based read-only metrics.");
assert.ok(riskTool.includes("positionSize?"),"Risk toolbar receives actual open position quantity.");
assert.ok(riskTool.includes("Target")&&riskTool.includes("Stop")&&riskTool.includes("est."),"Labels include readable target/stop and estimated P/L.");
assert.ok(!riskTool.includes('aria-label="Fit TP/SL levels on chart"'),"Only cancel and review buttons are visible.");
assert.ok(advanced.includes('positionSize={position?.size}'),"Risk preview uses the actual position quantity.");
assert.ok(!advanced.includes("Restore automatic price scaling to visible candles"),"No floating Auto button.");
assert.ok(!advanced.includes("restoreCandleAutoScale")&&!advanced.includes("queueCandleFit"),"Horizontal browsing must not force automatic price scaling.");
assert.ok(!advanced.includes("movePlotPan"),"No touch handler that forces manual price range while browsing.");
assert.ok(vibeCss.includes('[title^="Toggle auto scale"]'),"Hide native bottom auto toggle too.");
assert.ok(!advanced.includes('event==="intervalChanged"||event==="visibleRangeChanged"')&&advanced.includes('action==="auto"'),"Preserve manually selected price scale; keep explicit reset controls.");
const longPreview=positionRiskPreview(100,110,95,"LONG",2);
assert.ok(longPreview);
assert.equal(longPreview!.targetPercent,10);
assert.equal(longPreview!.stopPercent,-5);
assert.equal(longPreview!.targetPnlUsd,20);
assert.equal(longPreview!.stopPnlUsd,-10);
assert.equal(longPreview!.ratio,2);
const shortPreview=positionRiskPreview(100,90,105,"SHORT",3);
assert.ok(shortPreview);
assert.equal(shortPreview!.targetPnlUsd,30);
assert.equal(shortPreview!.stopPnlUsd,-15);
assert.equal(shortPreview!.ratio,2);
assert.equal(positionRiskPreview(100,110,95,"LONG",null)?.targetPnlUsd,null,"Unknown quantity must never invent profit.");
assert.equal(positionRiskPreview(0,110,95,"LONG",2),null,"No fake target figures for invalid entry price.");

assert.ok(riskTool.includes("TP/SL draft")&&riskTool.includes("risk-draft-actions"),"Two compact planner controls.");
assert.ok(riskTool.includes('aria-label="Cancel TP/SL draft"')&&riskTool.includes('aria-label="Review TP/SL before confirming"'),"Only clear cancel/review controls.");
assert.ok(advanced.includes('openRiskReward()'));
assert.ok(advanced.includes('riskRef.current=next'));
assert.ok(advanced.includes('riskDraft&&riskLayout'));
assert.ok(advanced.includes('raw.setPriceRange({min:Math.max(.00000001,low-pad),max:high+pad},true)'));
assert.ok(advanced.includes('onLineAction?.("bracket","entry",draft.entry,false,{tp:draft.tp,sl:draft.sl})'));
const target:Position={...position,type:"LONG",size:2,entryPrice:100,markPrice:99,margin:20,sourceCoin:"HYPE",metricAvailability:undefined};
assert.equal(targetValueToPrice(target,"price",110),110);
assert.equal(targetValueToPrice(target,"pnl",20),110);
assert.equal(targetValueToPrice(target,"pnl",-20),90);
assert.equal(targetValueToPrice(target,"roi",50),105);
assert.equal(priceToTargetValue(target,"pnl",110),20);
assert.equal(priceToTargetValue(target,"roi",110),100);
assert.equal(targetValueToPrice({...target,type:"SHORT"},"pnl",20),90);
assert.equal(targetValueToPrice({...target,type:"SHORT"},"roi",-50),105);
assert.equal(targetValueToPrice(target,"price",-1),null);
assert.equal(targetValueToPrice({...target,margin:0},"roi",10),null);
assert.ok(chartTargetModeError({...target,margin:0},"roi"));
assert.equal(validateChartTrigger({...target,markPrice:101},"tp",targetValueToPrice(target,"pnl",20)!),null);
assert.ok(validateChartTrigger({...target,markPrice:120},"tp",targetValueToPrice(target,"pnl",20)!));
console.log("Chart controls, P/L and ROI to price conversions, setup wiring and safe TP/SL confirmation expectations PASS.");

// Regression: valid standard-perp positions sometimes omit optional sourceCoin.
const legacy:Position={...position,sourceCoin:undefined};
assert.equal(isValidChartTpSlPosition(legacy),true);
assert.equal(resolveActiveChartTpSlPosition([legacy],legacy),legacy);
assert.equal(resolveActiveChartTpSlPosition([{...legacy,unrealizedPnl:1}],legacy)?.id,legacy.id);
assert.equal(resolveActiveChartTpSlPosition([{...legacy,isSpot:true}],legacy),null);
assert.equal(resolveActiveChartTpSlPosition([{...legacy,status:"CLOSED"}],legacy),null);
assert.equal(resolveActiveChartTpSlPosition([legacy,legacy],legacy),null,"Ambiguous position matches must be rejected.");
assert.equal(resolveActiveChartTpSlPosition([{...legacy,symbol:"HYPE:PERP"}],legacy),null);
const hip3={...position,id:"dex-position",sourceCoin:"xyz:HYPE",symbol:"HYPE-PERP"};
assert.equal(resolveActiveChartTpSlPosition([{...hip3,sourceCoin:"abc:HYPE"}],hip3),null,"Never match a different HIP-3 market.");
assert.equal(resolveActiveChartTpSlPosition([hip3],hip3),hip3);

// User-reported regression: manual price-axis shrink must keep EXACT candle
// height as time is scrolled, and Y can be panned independently on mobile.
const initialManualRange={min:44000,max:46000};
assert.equal(followManualPriceRange(initialManualRange,{min:44800,max:45200}),null);
const higherCandles=followManualPriceRange(initialManualRange,{min:46000,max:46300});
assert.ok(higherCandles&&higherCandles.max>=46300);
assert.equal(higherCandles!.max-higherCandles!.min,2000,"Never resize user-selected manual candle height.");
const lowerCandles=followManualPriceRange(initialManualRange,{min:43000,max:43300});
assert.ok(lowerCandles&&lowerCandles.min<=43000);
assert.equal(lowerCandles!.max-lowerCandles!.min,2000);
const widerCandles=followManualPriceRange(initialManualRange,{min:42000,max:48000});
assert.ok(widerCandles===null||widerCandles.max-widerCandles.min===2000,"Too-wide candles may be centered but never rescaled.");
assert.equal(followManualPriceRange({min:0,max:0},{min:2,max:4}),null);
assert.ok(!advanced.includes("followVisibleManualCandles"),
  "Horizontal candle browsing must never recenter a manually positioned Y viewport.");
assert.ok(advanced.includes("if(previous.auto)raw.setAutoScale(true)"),
  "Closing a TP/SL draft must preserve a previously manual price scale.");
assert.ok(advanced.includes('scale.scrollByPixels(dy)')&&advanced.includes('gesture.direction==="pending"')&&
  advanced.includes('if(hit?.drawing===chart.drawings.selected)return;'),
  "Mobile vertical pan must not interfere with horizontal navigation.");
assert.ok(advanced.includes('document.addEventListener("pointerdown",dismissToolbarOnOutside,true)'));
assert.ok(vibeCss.includes('data-cursor-interacted="true"'),"Default cursor highlight must be neutral.");
console.log("Advanced chart cursor deselection and manual Y-range follow regressions PASS.");

// Regression: a One-click Long/Short must not keep hijacking later scrolls.
const oneShot={stayInDrawingMode:true};
assert.equal(ensureSingleUseDrawingMode(oneShot),true,"Migrate old saved sticky state.");
assert.equal(oneShot.stayInDrawingMode,false);
assert.equal(ensureSingleUseDrawingMode(oneShot),false,"Do not re-emit redundant changes.");
oneShot.stayInDrawingMode=true;
assert.equal(ensureSingleUseDrawingMode(oneShot),true,"Every tool selection remains single-use.");
assert.equal(oneShot.stayInDrawingMode,false);
assert.ok(advanced.includes('ensureSingleUseDrawingMode(chart.drawings)'),
  "Native one-shot mode is enforced on startup and selection.");
assert.ok(advanced.includes('chart.subscribe("toolChanged",() =>') ||
          advanced.includes('chart.subscribe("toolChanged",()=>'),
  "Tool changes update group state while respecting explicit Pencil mode.");
assert.ok(advanced.includes('if(chart?.activeTool)chart.setTool(null)'),
  "Outside-click cancellation still deactivates unfinished tool selection.");
assert.ok(advanced.includes('const isFlyout=node.classList.contains("vc-tool-flyout")'),
  "Cross/Dot/Arrow/Eraser keep their native options flyout.");
console.log("Advanced chart one-shot drawing lifecycle regression PASS.");

// Regression: native legend settings / more controls must be reachable on phones
// while the live OHLC popup closes when clicking outside.
assert.ok(advanced.includes('document.addEventListener("pointerdown",ohlcCloseOutside,true)'));
assert.ok(advanced.includes('document.addEventListener("keydown",ohlcCloseEscape,true)'));
assert.ok(advanced.includes('target.closest(".hidedex-ohlc-toggle,.vc-legend-main .vc-legend-values")'));
assert.ok(advanced.includes("setOhlcExpanded(!ohlcExpanded)"));
assert.ok(advanced.includes("installReliableLegendTouchActions(el)"));
assert.ok(advanced.includes("showGroupPreview(toolButton)"));
assert.ok(advanced.includes('node.classList.add("hidedex-vibe-tool-flyout")'));
assert.ok(vibeCss.includes(".vc-tool-btn.hidedex-tool-group-open"));
assert.ok(vibeCss.includes(".vc-legend-main .vc-legend-btn"));

assert.ok(advanced.includes('document.addEventListener("pointerdown",popupOutsidePointerDown,true)'));
assert.ok(advanced.includes('document.addEventListener("click",popupClickCapture,true)'));
assert.ok(advanced.includes('chart.subscribe("indicatorAdded",closeIndicatorPickerAfterAdd)'));
assert.ok(advanced.includes('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))'));
assert.ok(advanced.includes("suppressReopen=opener")&&advanced.includes("event.stopImmediatePropagation()"),
 "Tapping the already-open menu's button closes instead of reopening it.");
assert.ok(advanced.includes('popup.querySelector(".vc-ind-dialog")')&&
 advanced.includes('nativeDialogClose(popup)')&&
 advanced.includes('requestAnimationFrame(()=>'),
 "Picker closes only when VibeChart confirms addition through indicatorAdded.");
assert.ok(advanced.includes('nativeDialogClose(node)')&&advanced.includes('".vc-dialog-close")?.click()'),
 "Dialog dismissal uses its native close button rather than orphaned DOM.");
assert.ok(advanced.includes('ensureSingleUseDrawingMode(chart.drawings)')&&
 !advanced.includes('if(chart)ensureSingleUseDrawingMode(chart.drawings)'),
 "Drawing starts one-shot; Pencil can explicitly turn on repeat mode.");
assert.ok(advanced.includes('button.setAttribute("aria-pressed",String(pressed))')&&
 advanced.includes('chart.drawings.lockAll')&&advanced.includes('chart.drawings.hideAll'),
 "Pencil, Lock and Eye reflect real current manager state.");
assert.ok(vibeCss.includes('.vc-nav-buttons > .vc-nav-btn:nth-child(1)')&&
 vibeCss.includes('.vc-nav-buttons > .vc-nav-btn:nth-child(2)')&&
 !vibeCss.includes('.vc-nav-buttons > .vc-nav-btn:nth-child(3)'),
 "Floating Zoom +/- hidden, Reset remains.");
console.log("Advanced popup, indicator selection and tool states PASS.");
console.log("Advanced chart native toolbar/legend popup regression checks PASS.");

// Interaction-only disclosure: OHLC/legend and native Zoom-/+/Reset must stay
// hidden before a chart click, not rely on sticky mobile hover or nav-show.
assert.ok(advanced.includes("installChartDisclosureControls(legendHost,el)"));
assert.ok(vibeCss.includes('data-chart-controls-visible="true"] .vc-legend-main .vc-legend-buttons'));
assert.ok(vibeCss.includes('data-chart-controls-visible="true"] .vc-nav-buttons'));
assert.ok(vibeCss.includes(".vc-nav-buttons.vc-nav-show"));
assert.ok(vibeCss.includes('.vc-nav-buttons:not([style*="display: none"])'),
  "Respect native disable-navigation setting.");
assert.ok(vibeCss.includes(".vc-nav-btn[hidden]"),
  "Keep native realtime button hidden while already at latest candle.");
console.log("Advanced chart native action disclosure CSS regression PASS.");

// A visual risk/reward PLAN is not a live position; no fictional $1,000
// account, 25% risk, quantity, dollars or live Open P&L before inputs.
const defaultPosition={...drawnLong,style:{accountSize:1000,risk:25,riskDisplayMode:"percents"}};
const defaultMetrics=nativePositionMetrics(defaultPosition,0.5);
assert.ok(defaultMetrics);
assert.equal(defaultMetrics!.sizingConfirmed,false);
assert.equal(defaultMetrics!.qty,0,"Library's default account must not fabricate position quantity.");
assert.equal(defaultMetrics!.reward,0);
assert.equal(defaultMetrics!.riskAmount,0);
assert.equal(defaultMetrics!.account,0);
assert.equal(defaultMetrics!.ratio,2,"R:R is purely geometric and needs no account size.");
const unsizedMock={...defaultPosition,style:{...defaultPosition.style,alwaysShowStats:false,showPriceLabels:false},
  render:(_rc:unknown)=>{}};
installNativePositionLabels(unsizedMock as any);
emitted.length=0;
unsizedMock.render(nativeCtx as any);
assert.ok(emitted.some(t=>t==="TARGET · +10%")&&
  emitted.some(t=>t==="STOP LOSS · −5%")&&
  emitted.some(t=>t==="Price: 110")&&
  emitted.some(t=>t==="Price: 95")&&
  emitted.some(t=>t==="Profit: +10 USDC")&&
  emitted.some(t=>t==="Loss: −5 USDC")&&
  emitted.some(t=>t==="Amount: 110 USDC")&&
  emitted.some(t=>t==="Amount: 95 USDC")&&
  emitted.some(t=>t==="P&L: +1 USDC")&&
  emitted.some(t=>t==="Qty: 1")&&
  emitted.some(t=>t==="ENTRY · 100")&&
  emitted.some(t=>t==="Risk/Reward: 2"),
  "Unsized LONG displays clean 1-unit scenario labels without a wallet.");
const unsizedShortMock={
  ...unsizedMock,type:"short_position",
  points:[{time:0,price:100},{time:1,price:90},{time:1,price:105}],
  render:(_rc:unknown)=>{},
};
installNativePositionLabels(unsizedShortMock as any);
emitted.length=0;unsizedShortMock.render(nativeCtx as any);
assert.ok(emitted.some(t=>t==="TARGET · +10%")&&
  emitted.some(t=>t==="STOP LOSS · −5%")&&
  emitted.some(t=>t==="Price: 90")&&
  emitted.some(t=>t==="Price: 105")&&
  emitted.some(t=>t==="Profit: +10 USDC")&&
  emitted.some(t=>t==="Loss: −5 USDC")&&
  emitted.some(t=>t==="Amount: 90 USDC")&&
  emitted.some(t=>t==="Amount: 105 USDC")&&
  emitted.some(t=>t==="P&L: −1 USDC")&&
  emitted.some(t=>t==="Qty: 1")&&
  emitted.some(t=>t==="Risk/Reward: 2"),
  "Unsized SHORT keeps the same clean fields with inverse P&L.");
// Standalone scenarios always use their drawing points, never a real position.
const defaultPlan=calculateDrawingPlan(defaultMetrics!,101,defaultPosition.style);
assert.equal(defaultPlan.qty,1);
assert.equal(defaultPlan.isExample,true);
assert.equal(defaultPlan.targetProfit,10);
assert.equal(defaultPlan.stopLoss,5);
assert.equal(defaultPlan.targetAmount,110);
assert.equal(defaultPlan.stopAmount,95);
assert.equal(defaultPlan.pnl,1);
assert.equal(calculateDrawingPlan(defaultMetrics!,101,{...defaultPosition.style,hidedexPlanQty:2}).qty,2);
assert.equal(calculateDrawingPlan(defaultMetrics!,101,{...defaultPosition.style,hidedexPlanQty:2}).targetAmount,220);
assert.equal(calculateDrawingPlan(nativeLong!,101,drawnLong.style).isExample,false);
assert.equal(calculateDrawingPlan(nativeLong!,101,drawnLong.style).qty,50);
assert.equal(calculateDrawingPlan(nativeLong!,101,drawnLong.style).targetAmount,1500);
assert.equal(calculateDrawingPlan({...defaultMetrics!,side:"SHORT",entry:100,target:90,stop:105},101,{}).pnl,-1);
assert.ok(!advanced.includes("getDrawingPositionContext")&&advanced.includes("installNativePositionLabels(drawing)"),
  "Advanced chart drawings never copy live position quantity.");
// Confirm account and risk separately through the REAL native edit API.
const changedObservers=new Set<()=>void>();
const mockDrawing:any={type:"long_position",style:{accountSize:0,risk:0},onChanged:()=>{}};
const mockManager:any={
  updateStyle:(d:any,patch:Record<string,unknown>)=>{Object.assign(d.style,patch);},
  changed:{fire:()=>{for(const fn of changedObservers)fn()}},
};
let redraws=0;
const restoreNativeSizing=installNativePositionSizingTracking(mockManager,()=>{redraws++});
mockManager.updateStyle(mockDrawing,{accountSize:1000});
assert.equal(mockDrawing.style.hidedexAccountEntered,true);
assert.notEqual(mockDrawing.style.hidedexRiskEntered,true);
assert.equal(nativePositionMetrics({...drawnLong,style:mockDrawing.style},0.5)?.sizingConfirmed,false);
mockManager.updateStyle(mockDrawing,{risk:25});
assert.equal(nativePositionMetrics({...drawnLong,style:mockDrawing.style},0.5)?.sizingConfirmed,true);
assert.equal(redraws,2);
mockManager.updateStyle(mockDrawing,{accountSize:0});
assert.equal(nativePositionMetrics({...drawnLong,style:mockDrawing.style},0.5)?.sizingConfirmed,false);
restoreNativeSizing();
assert.ok(advanced.includes('accountSize:0,risk:0,hidedexAccountEntered:false,hidedexRiskEntered:false'),
  "New Long/Short drawings start with no fictitious position size.");
assert.ok(advanced.includes("installNativePositionSizingTracking(chart.drawings"));
assert.ok(vibeCss.includes(".vc-floating-toolbar:not([hidden]):not(.hidedex-floating-user-drag)"),
  "Selected drawing edit menu must be anchored, not follow moving candles.");
assert.ok(advanced.includes('bar.classList.add("hidedex-floating-user-drag")'),
  "Desktop grip may explicitly move the toolbar when desired.");
console.log("Risk/reward plan sizing and fixed native editing toolbar regressions PASS.");

// Historic chart navigation may move latest candle close outside the
// visible Y axis. Never confuse that LAST quote with the crosshair's price.
assert.deepEqual(lastPriceEdgePlacement(45670,-33,400),{edge:"above",top:15});
assert.deepEqual(lastPriceEdgePlacement(42430,433,400),{edge:"below",top:385});
assert.equal(lastPriceEdgePlacement(43100,200,400),null,
  "Native axis last-price label handles in-range values; no duplicate.");
assert.equal(lastPriceEdgePlacement(NaN,-1,400),null);
assert.equal(lastPriceEdgePlacement(-1,-1,400),null);
assert.equal(lastPriceEdgePlacement(40000,NaN,400),null);
assert.equal(lastPriceEdgePlacement(40000,-20,25),null);
assert.ok(advanced.includes('chart.model.mainSeries.lastBar()?.close'),
  "Latest price must come from the newest candle, not the crosshair candle.");
assert.ok(advanced.includes('chart.model.invalidated.subscribe(scheduleLastPriceEdge)'),
  "Current-price indicator updates on pan, scale and live bar changes.");
assert.ok(vibeCss.includes('left:152px!important;')&&
  vibeCss.includes('.vc-legend-main > .vc-legend-buttons'),
  "Native legend action icons must not reflow the symbol and OHLC row.");
assert.ok(vibeCss.includes('.hidedex-last-price-edge[hidden]'),
  "Inside-range native label must never be duplicated.");
console.log("History last-price edge and stable legend layout regressions PASS.");

// Open-position-only regression: an interactive HYPE position badge sits above
// the pane, but must not intercept a one-shot Long/Short native drawing.
// Snapshot/position repaint must also pause while that gesture is active.
assert.ok(advanced.includes('installPositionDrawingInteractionGuard(chartHost,chart,()=>'));
assert.ok(advanced.includes('if(chart.activeTool||chart.drawings.creating)return;'));
assert.ok(advanced.includes('data-chart-position-mark="true"'));
assert.ok(vibeCss.includes('[data-chart-tool-active="true"] [data-chart-position-mark] *'));
assert.ok(advanced.includes('chart?.activeTool||chart?.drawings.creating)return'));
assert.ok(advanced.includes('ensureSingleUseDrawingMode(chart.drawings)'),
  "Finish or cancel must leave drawing tool inactive on real-position markets.");
console.log("Open-position badges never block native Long/Short tool regression PASS.");

// Saved HYPE Risk/Reward body hit steals chart touch-panning while SOL may
// have no drawing in its saved state. The touch-only guard is deployed.
assert.ok(advanced.includes('enableTouchPanAcrossPositionDrawings(el,chart)'));
console.log("Saved HYPE Risk/Reward chart-pan collision regression PASS.");

// The old selected-position body-tap handler used to deselect a NEW one-click
// Horizontal/Long/Short immediately after it was created over old HYPE plans.
assert.equal(typeof installSelectedPositionTapDismiss,"function");
assert.ok(advanced.includes("installSelectedPositionTapDismiss(el,chart)"));
assert.ok(!advanced.includes("pendingHideTap"),
  "Do not leave the old race-prone pointerup dismissal handler installed.");
console.log("HYPE selected planning drawing vs. new tool pointerup regression PASS.");
assert.ok(vibeCss.includes("width:28px!important;")&&
  vibeCss.includes(".vc-floating-toolbar .vc-btn")&&
  vibeCss.includes(".vc-btn:nth-last-child(5)")&&
  vibeCss.includes(".vc-btn:nth-last-child(3)"),
  "Native drawing controls keep their 28px size; duplicate shortcuts move to existing More.");
assert.ok(advanced.includes('className="hidedex-position-entry-badge')&&
  advanced.includes('className="hidedex-position-entry-pnl')&&
  advanced.includes('className="hidedex-position-entry-close')&&
  vibeCss.includes(".light .hidedex-vibe-host .hidedex-position-entry-close")&&
  vibeCss.includes('[data-pnl-state="loss"]'),
  "Real open-position P/L, side and close badge respond to light theme.");
const drawingLabelSource=readFileSync("src/lib/nativePositionLabels.ts","utf8");
assert.ok(drawingLabelSource.includes('"TARGET · "+signed(Math.abs(metrics.targetPct))+"%"')&&
  drawingLabelSource.includes('"STOP LOSS · "+signed(-Math.abs(metrics.stopPct))+"%"')&&
  drawingLabelSource.includes('"Price: "+format(metrics.target,precision)')&&
  drawingLabelSource.includes('"Price: "+format(metrics.stop,precision)')&&
  drawingLabelSource.includes('"Profit: +"+money(plan.targetProfit)')&&
  drawingLabelSource.includes('"Loss: −"+money(plan.stopLoss)')&&
  drawingLabelSource.includes('"Amount: "+money(plan.targetAmount)')&&
  drawingLabelSource.includes('"Amount: "+money(plan.stopAmount)')&&
  drawingLabelSource.includes('"P&L: "+(plan.pnl===null')&&
  drawingLabelSource.includes('"Risk/Reward: "+format(metrics.ratio)')&&
  drawingLabelSource.includes('calculateDrawingPlan(metrics,last,drawing.style)')&&
  drawingLabelSource.includes('metrics.currency==="USD"?"USDC":metrics.currency')&&
  drawingLabelSource.includes('line.split(" · ")'),
  "Clean three-panel labels preserve all essential values without redundant tick counts.");
assert.ok(!drawingLabelSource.includes("PLAN ONLY"),
  "Do not replace real R:R and quantity details with a redundant plan warning.");
assert.ok(!drawingLabelSource.includes("Plan P&L")&&
  !drawingLabelSource.includes("targetTicks,0")&&
  !drawingLabelSource.includes("stopTicks,0"),
  "Do not clutter drawing panels with Plan or standalone tick counts.");
assert.ok(!drawingLabelSource.includes("Not an open position · amount not set"),
  "Long/Short planning annotation stays compact without repetitive blocks.");
assert.ok(readFileSync("src/lib/chartRiskRewardTouchPan.ts","utf8").includes("manager.selected===hit.drawing"),
  "An explicitly selected Long/Short plan must keep its native full-body drag.");
assert.ok(readFileSync("src/lib/chartViewportPrefs.ts","utf8").includes("const prices={min:range.min,max:range.max}"),
  "Saved manual Y position must restore exactly, without automatic recentering.");
