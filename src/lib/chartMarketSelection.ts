/** Market identity shared by the trading header and up to four chart panes.
 * This module changes UI selection only, never signs or dispatches orders.
 */
export type ChartMarketMode="spot"|"perp";
export type ChartMarketSelection={symbol:string;mode:ChartMarketMode};
export type SpotMarketIdentity={
  hasSpot?:boolean|null;
  isSpotOnly?:boolean|null;
  spotSymbol?:string|null;
};
/** Only a catalog-listed Spot instrument is eligible for the Spot selector.
 * A pending network request alone must never change the user's mode.
 */
export function hasVerifiedSpotIdentity(
  token:SpotMarketIdentity|null|undefined,
  resolvedSpotSymbol?:string|null,
):boolean{
  return Boolean(
    (token?.hasSpot===true||token?.isSpotOnly===true) &&
    String(token?.spotSymbol||resolvedSpotSymbol||"").trim()
  );
}
/** An explicit TOP market selection updates ALL chart slots, keeping their
 * individual engine preference and stable slot identity untouched.
 */
export function syncGlobalMarketSlots<T extends ChartMarketSelection>(
  slots:readonly T[],symbol:string,mode:ChartMarketMode,
):T[]{
  if(!symbol)return [...slots];
  return slots.map(slot=>
    slot.symbol===symbol&&slot.mode===mode?slot:{...slot,symbol,mode}
  );
}
/** A picker INSIDE a chart changes only that chart (by saved slot ID). */
export function selectSingleChartMarket<T extends ChartMarketSelection>(
  slots:readonly T[],index:number,symbol:string,mode:ChartMarketMode,
):T[]{
  if(!symbol||index<0||index>=slots.length||!Number.isInteger(index))
    return [...slots];
  return slots.map((slot,i)=>i!==index||slot.symbol===symbol&&slot.mode===mode
    ?slot:{...slot,symbol,mode});
}
