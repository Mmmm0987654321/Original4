import type {Position} from "../types";
import {belongsToPerpMarket} from "./chartPositionMatching";
import type {NativePositionDrawingData} from "./nativePositionMetrics";
export type NativePositionMatchContext={position:Position|null;marketCoin:string;displaySymbol:string};
export type NativePositionMatch={
  quantity:number;targetProfit:number;stopLoss:number;
  targetAmount:number;stopAmount:number;pnl:number|null;
};
/** Exact-market, same-side, near-entry read-only drawing sizing. */
export function matchNativePosition(
  drawing:NativePositionDrawingData,context:NativePositionMatchContext|null|undefined,tick:number,
):NativePositionMatch|null{
  const p=context?.position;
  if(!p||p.status==="CLOSED"||p.isSpot||
    (drawing.type!=="long_position"&&drawing.type!=="short_position")||
    p.type!==(drawing.type==="long_position"?"LONG":"SHORT")||
    !belongsToPerpMarket(p,context.marketCoin,context.displaySymbol)||
    p.metricAvailability?.entry===false||drawing.points.length<3)return null;
  const entry=Number(p.entryPrice),qty=Number(p.size),drawn=Number(drawing.points[0].price);
  const target=Number(drawing.points[1].price),stop=Number(drawing.points[2].price);
  if(![entry,qty,drawn,target,stop].every(Number.isFinite)||
    entry<=0||qty<=0||drawn<=0||target<=0||stop<=0)return null;
  const sign=p.type==="LONG"?1:-1;
  if(sign*(target-drawn)<=0||sign*(drawn-stop)<=0)return null;
  const tolerance=Math.min(entry*.002,Math.max(entry*.0015,Number.isFinite(tick)&&tick>0?2*tick:0));
  if(Math.abs(drawn-entry)>tolerance)return null;
  const targetProfit=sign*(target-entry)*qty;
  const stopLoss=-sign*(stop-entry)*qty;
  if(targetProfit<=0||stopLoss<=0)return null;
  return{
    quantity:qty,targetProfit,stopLoss,
    // Projected position notional, never wallet balance or margin.
    targetAmount:qty*target,stopAmount:qty*stop,
    pnl:p.metricAvailability?.pnl===false||!Number.isFinite(p.unrealizedPnl)?null:Number(p.unrealizedPnl)
  };
}
