/**
 * Pure validation for user-confirmed chart TP/SL management.
 * Do not submit orders from pointermove, hover, or chart redraw.
 */
import type {Position} from "../types";

export type TriggerKind="tp"|"sl";
export function validateChartTrigger(
  position:Pick<Position,"type"|"size"|"markPrice"|"sourceCoin"|"status">,
  kind:TriggerKind,
  proposed:number,
):string|null {
  if(position.status==="CLOSED"||!(Number(position.size)>0))return "Position is no longer open.";
  if(!position.sourceCoin)return "A verified Hyperliquid market ID is required.";
  if(!Number.isFinite(proposed)||proposed<=0)return "Enter a valid positive trigger price.";
  const mark=Number(position.markPrice);
  if(!Number.isFinite(mark)||mark<=0)return "Current mark price is unavailable. Refresh market data.";
  const long=position.type==="LONG";
  if(kind==="tp"&&(long?proposed<=mark:proposed>=mark))
    return long?"Long Take Profit must be above the current mark.":"Short Take Profit must be below the current mark.";
  if(kind==="sl"&&(long?proposed>=mark:proposed<=mark))
    return long?"Long Stop Loss must be below the current mark.":"Short Stop Loss must be above the current mark.";
  return null;
}

export function validPendingPrice(value:number):boolean{
  return Number.isFinite(value)&&value>0;
}
