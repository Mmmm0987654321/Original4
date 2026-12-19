import type {NativePositionMetrics} from "./nativePositionMetrics";
export type DrawingPlan={
  qty:number;targetProfit:number;stopLoss:number;targetAmount:number;
  stopAmount:number;pnl:number|null;isExample:boolean;
};
/** Standalone scenario: no wallet, position, margin or order dependency. */
export function calculateDrawingPlan(
  m:NativePositionMetrics,lastClose:number|undefined,style:Record<string,unknown>,
):DrawingPlan{
  const raw=Number(style.hidedexPlanQty);
  const exampleQty=Number.isFinite(raw)&&raw>0?Math.min(raw,1e12):1;
  const qty=m.sizingConfirmed?m.qty:exampleQty;
  const sign=m.side==="LONG"?1:-1;
  const pv=typeof style.pointValue==="number"&&Number.isFinite(style.pointValue)&&style.pointValue>0?style.pointValue:1;
  const ls=typeof style.lotSize==="number"&&Number.isFinite(style.lotSize)&&style.lotSize>0?style.lotSize:1;
  const factor=pv*ls;
  return{
    qty,
    targetProfit:m.sizingConfirmed?m.reward:Math.abs(m.target-m.entry)*qty*factor,
    stopLoss:m.sizingConfirmed?m.riskAmount:Math.abs(m.entry-m.stop)*qty*factor,
    targetAmount:m.sizingConfirmed?m.accountAtTarget:m.target*qty*factor,
    stopAmount:m.sizingConfirmed?m.accountAtStop:m.stop*qty*factor,
    pnl:typeof lastClose==="number"&&Number.isFinite(lastClose)?(lastClose-m.entry)*sign*qty*factor:null,
    isExample:!m.sizingConfirmed,
  };
}
