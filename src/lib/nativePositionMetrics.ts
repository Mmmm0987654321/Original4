/** Pure read-only estimates for a user-created Long/Short drawing.
 * These are NOT live exchange positions, balances or submitted TP/SL orders.
 * Mirrors VibeChart's position-tool calculation without accessing wallet state.
 */
export type NativePositionDrawingData={
  type:string;
  points:ReadonlyArray<{time:number;price:number}>;
  style:Record<string,unknown>;
};
export type NativePositionMetrics={
  side:"LONG"|"SHORT"; entry:number;target:number;stop:number;
  targetPct:number;stopPct:number;targetTicks:number;stopTicks:number;
  reward:number;riskAmount:number;ratio:number;
  qty:number;account:number;accountAtTarget:number;accountAtStop:number;
  currency:string;
  /** False until the user explicitly enters BOTH account size and risk. */
  sizingConfirmed:boolean;
};
const positive=(value:unknown,fallback:number):number=>
  typeof value==="number"&&Number.isFinite(value)&&value>0?value:fallback;
const nonNegative=(value:unknown,fallback:number):number=>
  typeof value==="number"&&Number.isFinite(value)&&value>=0?value:fallback;
export function nativePositionMetrics(d:NativePositionDrawingData,tick:number):NativePositionMetrics|null{
  if(d.type!=="long_position"&&d.type!=="short_position")return null;
  if(d.points.length<3)return null;
  const [e,t,s]=d.points;
  const entry=e.price,target=t.price,stop=s.price;
  if(![entry,target,stop].every(n=>Number.isFinite(n)&&n>0))return null;
  const dir=d.type==="long_position"?1:-1;
  if(dir*(target-entry)<=0||dir*(entry-stop)<=0)return null;
  const step=positive(tick,0);
  // VibeChart ships accountSize=1000 and risk=25 as tool defaults.
  // Never treat either preset as money that the user actually committed.
  // Both input values must be explicitly entered in the chart's Inputs tab.
  const account=nonNegative(d.style.accountSize,0);
  const riskInput=nonNegative(d.style.risk,0);
  const sizingConfirmed=d.style.hidedexAccountEntered===true&&
    d.style.hidedexRiskEntered===true&&account>0&&riskInput>0;
  const riskSize=!sizingConfirmed?0:d.style.riskDisplayMode==="money"?riskInput:account*riskInput/100;
  const pointValue=positive(d.style.pointValue,1);
  const lotSize=positive(d.style.lotSize,1);
  const leverage=nonNegative(d.style.leverage,0);
  const prec=Math.max(0,Math.min(8,Math.floor(nonNegative(d.style.qtyPrecision,2))));
  const targetDistance=Math.abs(target-entry),stopDistance=Math.abs(stop-entry);
  let qty=riskSize/(stopDistance*pointValue*lotSize);
  if(leverage>0)qty=Math.min(qty,account*leverage/entry*pointValue/lotSize);
  qty=Number(qty.toFixed(prec));
  if(!Number.isFinite(qty)||qty<0)return null;
  const reward=targetDistance*qty*pointValue*lotSize;
  const loss=stopDistance*qty*pointValue*lotSize;
  const currency=typeof d.style.currency==="string"&&d.style.currency!=="NONE"&&d.style.currency.trim()
    ?d.style.currency.trim().slice(0,12):"USD";
  return {
    side:dir===1?"LONG":"SHORT",entry,target,stop,
    targetPct:dir*(target-entry)/entry*100,
    stopPct:dir*(stop-entry)/entry*100,
    targetTicks:step>0?targetDistance/step:0,
    stopTicks:step>0?stopDistance/step:0,
    reward,riskAmount:loss,ratio:stopDistance>0?targetDistance/stopDistance:0,
    qty,account:sizingConfirmed?account:0,
    accountAtTarget:sizingConfirmed?account+reward:0,
    accountAtStop:sizingConfirmed?account-loss:0,currency,sizingConfirmed,
  };
}
