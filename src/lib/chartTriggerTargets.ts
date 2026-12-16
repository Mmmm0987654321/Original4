import type {Position} from "../types";

/**
 * Chart trigger entry modes are display/entry conveniences only. Exchange
 * triggers always receive a validated absolute price in the existing code.
 * P/L is estimated gross positional P/L (fees/funding excluded).
 * ROI uses the position's reported current margin, not market max leverage.
 */
export type ChartTargetMode="price"|"pnl"|"roi";

export function priceToTargetValue(position:Position,mode:ChartTargetMode,price:number):number|null{
  if(!Number.isFinite(price)||price<=0)return null;
  if(mode==="price")return price;
  const entry=Number(position.entryPrice),size=Number(position.size);
  if(position.metricAvailability?.entry===false||!Number.isFinite(entry)||entry<=0||
     !Number.isFinite(size)||size<=0)return null;
  const side=position.type==="SHORT"?-1:1;
  const pnl=(price-entry)*size*side;
  if(mode==="pnl")return pnl;
  const margin=Number(position.margin);
  if(position.metricAvailability?.margin===false||!Number.isFinite(margin)||margin<=0)return null;
  return pnl/margin*100;
}

export function targetValueToPrice(position:Position,mode:ChartTargetMode,value:number):number|null{
  if(!Number.isFinite(value))return null;
  if(mode==="price")return value>0?value:null;
  const entry=Number(position.entryPrice),size=Number(position.size);
  if(position.metricAvailability?.entry===false||!Number.isFinite(entry)||entry<=0||
     !Number.isFinite(size)||size<=0)return null;
  let pnl=value;
  if(mode==="roi"){
    const margin=Number(position.margin);
    if(position.metricAvailability?.margin===false||!Number.isFinite(margin)||margin<=0)return null;
    pnl=value*margin/100;
  }
  const side=position.type==="SHORT"?-1:1;
  const price=entry+(pnl/(size*side));
  return Number.isFinite(price)&&price>0?price:null;
}

export function chartTargetModeError(position:Position,mode:ChartTargetMode):string|null{
  if(mode==="price")return null;
  const entry=Number(position.entryPrice),size=Number(position.size);
  if(position.metricAvailability?.entry===false||!Number.isFinite(entry)||entry<=0||
     !Number.isFinite(size)||size<=0)return "Verified entry price and size are needed for P/L or ROI targets.";
  if(mode==="roi"&&(position.metricAvailability?.margin===false||
    !Number.isFinite(Number(position.margin))||Number(position.margin)<=0))
    return "Reported position margin is unavailable; select Price or P/L instead.";
  return null;
}
