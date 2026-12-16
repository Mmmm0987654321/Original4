import {ActiveTab} from "../types";

/** Wallet authorization is available wherever the REAL Hyperliquid order-entry
 * terminal is rendered. A narrow Markets screen is only a read-only preview.
 * This is navigation gating, never trading authorization. */
export function hasHyperliquidTradingTerminal(tab:ActiveTab,wideMarketsViewport:boolean):boolean{
  return tab===ActiveTab.Spot ||
    tab===ActiveTab.Perp ||
    (tab===ActiveTab.Markets&&wideMarketsViewport);
}
