/**
 * Read-only chart risk/reward estimates. These numbers are illustrative,
 * BEFORE funding, fees and slippage. Never used as exchange trigger prices
 * or to calculate the size of an order.
 */
export type PositionRiskPreview={
  targetPercent:number;stopPercent:number;
  targetPnlUsd:number|null;stopPnlUsd:number|null;
  ratio:number;
};
export function positionRiskPreview(
  entry:number,tp:number,sl:number,side:"LONG"|"SHORT",size?:number|null,
):PositionRiskPreview|null{
  if(![entry,tp,sl].every(n=>Number.isFinite(n)&&n>0))return null;
  const direction=side==="LONG"?1:-1;
  const targetPercent=direction*(tp-entry)/entry*100;
  const stopPercent=direction*(sl-entry)/entry*100;
  const qty=typeof size==="number"&&Number.isFinite(size)&&size>0?size:null;
  return {
    targetPercent,stopPercent,
    targetPnlUsd:qty===null?null:direction*(tp-entry)*qty,
    stopPnlUsd:qty===null?null:direction*(sl-entry)*qty,
    ratio:stopPercent<0&&targetPercent>0?targetPercent/(-stopPercent):0,
  };
}
