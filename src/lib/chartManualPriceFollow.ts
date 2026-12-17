/** Keep a manually chosen candle height while following a different time range. */
export type ManualPriceRange={min:number;max:number};

/**
 * Translate (do not resize) the current price range when newly visible candles
 * reach its edges. Return null when no shift is needed. Values may be in the
 * chart's internal price coordinates for logarithmic/indexed modes.
 */
export function followManualPriceRange(
  current:ManualPriceRange,
  candles:ManualPriceRange,
  paddingFraction=0.12,
):ManualPriceRange|null{
  if(![current.min,current.max,candles.min,candles.max].every(Number.isFinite)||
    current.max<=current.min||candles.max<candles.min)return null;
  const span=current.max-current.min;
  const fraction=Math.min(0.3,Math.max(0,Number.isFinite(paddingFraction)?paddingFraction:0.12));
  const inset=span*fraction;
  const safeLow=current.min+inset;
  const safeHigh=current.max-inset;
  if(candles.min>=safeLow&&candles.max<=safeHigh)return null;
  let delta:number;
  if(candles.max-candles.min>safeHigh-safeLow){
    // Cannot fit all extremes without changing candle size: preserve zoom
    // and center their visible range instead of forcing an auto-scale reset.
    delta=(candles.min+candles.max-current.min-current.max)/2;
  }else if(candles.max>safeHigh){
    delta=candles.max-safeHigh;
  }else{
    delta=candles.min-safeLow;
  }
  if(!Number.isFinite(delta)||Math.abs(delta)<=Math.max(1e-12,span*1e-9))return null;
  return{min:current.min+delta,max:current.max+delta};
}
