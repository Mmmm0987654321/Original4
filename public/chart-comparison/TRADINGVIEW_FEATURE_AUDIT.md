# HideDex Chart Lab — TradingView Supercharts vs VibeChart feature audit

**Date:** 2026-12-14
**Scope:** VibeChart npm v0.1.1 in the `chart-comparison` branch only, read-only Hyperliquid feed; **NOT a statement of TradingView compatibility**.
**Labels:** ✅ tested in isolated Chromium browser; ◇ observed in VibeChart source/UI but not end-to-end tested; 🛠 added in this lab; — unavailable/not implemented in this comparison page; ? not verified.
**Important:** A source-code count is not a 100% pass rate. Drawing quality, indicators' mathematical accuracy, every exchange's coverage and mobile device-specific behavior have not all been independently tested.

## Sources used

1. TradingView — [Getting started with Supercharts](https://www.tradingview.com/support/solutions/43000746464-getting-started-with-supercharts/): left tool category menus, right overlay panels, price/time axes, layouts.
2. TradingView — [How to configure your Supercharts](https://www.tradingview.com/support/solutions/43000748166-how-to-configure-your-supercharts/): navigation, pane buttons up/down/maximize, chart settings and scales.
3. TradingView — [Drawing tools](https://www.tradingview.com/support/solutions/43000703396-drawing-tools-available-on-tradingview/): magnet, lock, drawings, zoom, persistence, annotation groups.
4. TradingView — [Autoscale](https://www.tradingview.com/support/solutions/43000762826-how-to-enable-autoscale/), [Mobile chart interactions](https://www.tradingview.com/charting-library-docs/latest/mobile_specifics/) and [Chart types](https://www.tradingview.com/support/solutions/43000703407-chart-types-available-on-tradingview/).
5. VibeChart GitHub source: [Chart.ts](https://github.com/calvinkei/vibechart/blob/main/src/core/Chart.ts), [PriceScale.ts](https://github.com/calvinkei/vibechart/blob/main/src/core/PriceScale.ts), [leftToolbar.ts](https://github.com/calvinkei/vibechart/blob/main/src/ui/leftToolbar.ts), [topToolbar.ts](https://github.com/calvinkei/vibechart/blob/main/src/ui/topToolbar.ts), [navButtons.ts](https://github.com/calvinkei/vibechart/blob/main/src/ui/navButtons.ts). Source links depend on upstream retaining the same paths. Lab uses published npm v0.1.1, **not** GitHub's unreleased `package.json` version 0.2.0.

## 1. Main chart and time-price navigation

| TradingView capability | Lab result | Detail / implemented change |
|---|---|---|
| Live candles, OHLC and volume | ✅ | VibeChart is connected to Hyperliquid `info/candleSnapshot` plus public live candle WebSocket, no sample data. |
| Timeframes and switching | ✅ | Test switched 1h to 15m; API sent matching interval and returned real BTC candles. ETH switch also tested. |
| Horizontal bar-width zoom | ✅ 🛠 | Library pinch/wheel exists; right-edge W+ / W− controls; native Vibe zoom toolbar retained. |
| Vertical scale candle height | 🛠 | Right-edge H+ / H− use price scale's `scaleAround()` on the primary pane. |
| Move chart up/down within price range | 🛠 | Right-edge arrows use `scrollByPixels()`; disables autoscale for manual vertical positioning. |
| Move chart left/right in time | 🛠 | Right-edge ← / → use `timeScale.scrollBy()`. |
| Auto price fit | ✅ 🛠 | Auto sets `priceScale.setAutoScale(true)`; native auto price scale also exists. |
| Recenter on latest candle | 🛠 | Center scrolls time scale to realtime and restores price autoscale. |
| Reset all scales | ✅ 🛠 | Reset delegates to `chart.resetView()`. |
| Resize chart layout / maximize chart area | 🛠 | Lab hides its own sidebar by default and reduces comparison header; native chart gets remaining width/height. Full chart mode still available. |
| Mouse drag and wheel scroll | ✅ | Independently tested in browser. |
| Mobile chart pinch | ✅ | Simulated Chromium mobile multi-touch tests changed candles. Does not prove all physical Android devices. |
| Touch gesture on right price axis | 🛠 | Added touch-axis drag, mapping drag to price-scale `scaleAround`; needs physical-phone verification. |
| Touch gesture on bottom time axis | 🛠 | Added touch-axis drag mapping to bar spacing; needs physical-phone verification. |
| Long-tap mobile crosshair | ◇ | VibeChart's chart input/crosshair exists, actual physical phone gesture behavior not verified. |
| Invert/log/percent price scale | ◇ | VibeChart source keyboard commands and priceScale API support scale modes. |
| Multiple visible price axes at once | ? | Upstream supports left/right price scale APIs; equivalence with TradingView multi-scale layout not established. |
| Multiple chart panes | ✅ | RSI creates secondary pane. |
| Move pane up/down, collapse, maximize | ◇ | VibeChart Chart.ts has pane actions. Individual pane controls not tested on mobile. |
| Drag indicator pane separator | ◇ | Source implements a separator and mouse drag, touch support differs. |
| Chart types | ◇ | VibeChart documents 18; tested chart-type menu contained 18 choices. TradingView currently advertises 20+; advanced specialized TV chart types not presumed included. |
| Auto-save drawings and chart settings | ✅ 🛠 | Local browser storage save/load; RSI and horizontal drawing restored after chart switching. Not cross-device cloud sync. |

## 2. Left drawing toolbar, annotation and tools

| TradingView capability | VibeChart status | Notes |
|---|---|---|
| Cursor and crosshair | ◇ | Native left toolbar available. |
| Trend lines and horizontal/vertical lines | ✅ / ◇ | Horizontal Line placement/persistence tested; more tools registered but untested. |
| Channels, Fib, Gann, pitchfork | ◇ | Source groups them in leftToolbar; does not prove every variant identical to TradingView. |
| Shapes, text and arrows | ◇ | Native tool groups visible in source. |
| Patterns and Elliott wave tools | ◇ | Native groups are registered, per-tool behavior not validated. |
| Price forecast and measurement tools | ◇ | Native groups and measure control. |
| Zoom via left drawing toolbar | ◇ | Native zoom in/out icons available; separate lab controls no longer duplicate them. |
| Magnet (weak / strong) | ◇ | Source offers magnet modes. |
| Stay in drawing mode | ◇ | Source has toggle. |
| Lock/hide/remove drawings | ◇ | Source buttons support them. |
| Object tree | ◇ | Source has a dialog entry. |
| Undo and redo | ◇ | Chart API provides functions. |
| Indicator count | ✅ registry | Published VibeChart v0.1.1 runtime registry returned 173 entries. **Not 173 mathematically tested indicators.** |
| Drawing tool count | ✅ registry | Runtime registry returned 91 entries. **Not 91 independently tested tools.** |
| Individually editable drawing properties | ◇ | Drawing settings UI exists; exact options vary by tool. |
| Sync drawings across multiple TradingView layouts | — | Not implemented in this lab. |
| Community drawing sharing / social tools | — | Not included. |

## 3. TradingView top/right sidebar and wider platform

| TradingView feature | Status in isolated test lab | What remains |
|---|---|---|
| Symbol picker and search | ✅ | Real Hyperliquid BTC, ETH and other limited supported symbols; not arbitrary TradingView instruments. |
| Chart style selector and intervals | ✅ / ◇ | Actual menu opens, 15m switch tested. |
| Technical indicators dialog | ✅ | RSI added; browser state persisted across chart switches. |
| Right watchlist and watchlist import | — | Dedicated persisted watchlist not built. Symbol search is a separate capability. |
| Alerts with server delivery | — | No persisted alert backend, notifications or webhook system. |
| Data window / object tree | ◇ | Source dialogs available; complete TradingView parity unverified. |
| Pine Script editor, Pine runtime, published community scripts | — | Proprietary TradingView ecosystem, **not included** and cannot claim parity. |
| Screeners, news, economic calendar | — | These need separate data products and services. |
| Broker routing / order placement / wallet panel | — | Deliberately absent: this is a read-only lab, not production trading. |
| Portfolio & financial reports | — | Outside chart rendering and live candle scope. |
| Multi-chart layout grids with symbol/time sync | — | Four independent engine comparison tabs are **not** a multi-chart synced TradingView layout. |
| Bar replay | ◇ | VibeChart source provides ReplayController. History and behavior not end-to-end verified. |
| Saved named templates | ◇ | Template dialogs in source; this lab only guarantees local chart state restore. |
| Cross-device account cloud layouts | — | LocalStorage cannot sync between users/devices. |
| Export screenshot | ◇ | Chart API exposes `takeScreenshot()`; no independent screenshot quality audit. |
| Hotkeys | ◇ | Chart.ts contains keyboard commands (left/right/+/-/Home etc.). |
| Phone screen/browser physical reliability | ? | Chromium mobile emulation tests passed the specified cases; real Android Chrome verification still needed. |
| Unlimited assets and external exchanges | — | Lab feed is constrained to supported Hyperliquid perpetual symbols and candle intervals. |
| Production performance and safety | ? | No production rollout, broad load testing or TradingView equivalence guarantee. |

## 4. UI corrections in this branch

- Remove the duplicate floating `+ / − / Fit / Reset` bar, which partly covered chart candles; native VibeChart zoom controls remain.
- Make four engine tabs a slim 44-pixel header. Remove the extra HideDex title, subtitle, separate status row height and permanent desktop catalog sidebar from the chart viewport.
- Keep numbered tool counts and original source intact, accessible behind the `Tools` drawer on both desktop and mobile.
- Put expandable, initially **collapsed** controls beside the right price axis for vertical movement, height sizing, horizontal width sizing, horizontal navigation, Auto, Center and Reset.
- Support touch gestures on axes without replacing the original chart or proprietary TradingView implementation.
- Preserve sample-free live Hyperliquid feed, chart switching, per-browser chart state, indicators and drawings.

## 5. Remaining limitations

This work **does not** clone every TradingView platform service or proprietary behavior. It addresses the verified **chart navigation, scales and mobile screen-space** problem in an isolated test branch and keeps other vendors' original chart engines intact for comparison. Run device-specific phone tests before merging anything into `main`. Any behavior not explicitly marked ✅ or 🛠 remains not independently verified.
