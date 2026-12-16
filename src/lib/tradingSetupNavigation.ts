import {ActiveTab} from "../types";

/** The Markets screen contains an interactive Hyperliquid chart and Positions
 * panel on BOTH narrow and wide viewports. Wallet setup must therefore be
 * reachable from either, but only on explicit user action and only after the
 * App-level connected-wallet / exchange checks. This function does NOT grant
 * trading authorization: approval validation remains in Hyperliquid setup. */
export function hasHyperliquidTradingTerminal(tab:ActiveTab,_wideMarketsViewport:boolean):boolean{
  return tab===ActiveTab.Spot ||
    tab===ActiveTab.Perp ||
    tab===ActiveTab.Markets;
}
