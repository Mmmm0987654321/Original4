/**
 * The library already labels the latest candle close when it is inside the
 * visible price scale. When browsing a historical range puts it offscreen,
 * provide a compact directional tag on the SAME native right price axis.
 * This is LAST candle close, not the mark price, an order, or a position.
 */
export type LastPriceEdge="above"|"below";
export type LastPricePlacement={edge:LastPriceEdge;top:number};
export function lastPriceEdgePlacement(
  last:number,priceY:number,axisHeight:number,
):LastPricePlacement|null{
  if(!Number.isFinite(last)||last<=0||!Number.isFinite(priceY)||
    !Number.isFinite(axisHeight)||axisHeight<36)return null;
  if(priceY<0)return{edge:"above",top:15};
  if(priceY>axisHeight)return{edge:"below",top:axisHeight-15};
  // When visible, the native price-axis tag is already the current last price.
  return null;
}
