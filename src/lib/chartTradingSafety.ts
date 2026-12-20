/**
 * Pure validation for user-confirmed chart TP/SL management.
 * Do not submit orders from pointermove, hover, or chart redraw.
 */
import type {Position} from "../types";

export type TriggerKind="tp"|"sl";
/** Shared, fail-closed validation for all TP/SL previews and confirmations.
 * A profitable TP must stay on the profit side of BOTH entry and live mark;
 * an SL stays on the loss side of BOTH. These constraints are checked again
 * by the existing confirmation modal before any live exchange request.
 */
export function validateChartTrigger(
  position:Pick<Position,"type"|"size"|"entryPrice"|"markPrice"|"sourceCoin"|"status"|"metricAvailability">,
  kind:TriggerKind,
  proposed:number,
):string|null {
  if(position.status==="CLOSED"||!(Number(position.size)>0))return "Position is no longer open.";
  if(!position.sourceCoin)return "A verified market ID is required.";
  if(!Number.isFinite(proposed)||proposed<=0)return "Enter a valid positive trigger price.";
  const entry=Number(position.entryPrice),mark=Number(position.markPrice);
  if(position.metricAvailability?.entry===false||!Number.isFinite(entry)||entry<=0)
    return "Verified entry price is unavailable. Refresh position data.";
  if(position.metricAvailability?.mark===false||!Number.isFinite(mark)||mark<=0)
    return "Current mark price is unavailable. Refresh market data.";
  const long=position.type==="LONG";
  if(kind==="tp"){
    if(long?(proposed<=entry||proposed<=mark):(proposed>=entry||proposed>=mark))
      return long?"Long Take Profit must be above entry and current mark.":"Short Take Profit must be below entry and current mark.";
  }else{
    if(long?(proposed>=entry||proposed>=mark):(proposed<=entry||proposed<=mark))
      return long?"Long Stop Loss must be below entry and current mark.":"Short Stop Loss must be above entry and current mark.";
  }
  return null;
}

export function validPendingPrice(value:number):boolean{
  return Number.isFinite(value)&&value>0;
}
