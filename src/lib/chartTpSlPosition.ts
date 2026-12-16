import type {Position} from "../types";

/** Resolve the exact already-open exchange position when a chart TP/SL
 * editor requests a save. Reject ambiguous, closed or spot positions.
 * Legacy standard perps can omit sourceCoin, but a HIP-3/raw source identity
 * must never be replaced by a similarly named instrument. */
export function isValidChartTpSlPosition(position:Position):boolean{
  return position.isSpot!==true &&
    position.status!=="CLOSED" &&
    !!position.id && !!position.symbol &&
    (position.type==="LONG"||position.type==="SHORT") &&
    Number.isFinite(Number(position.size)) && Number(position.size)>0;
}
export function resolveActiveChartTpSlPosition(
  positions:readonly Position[],requested:Position
):Position|null{
  if(!isValidChartTpSlPosition(requested))return null;
  const matches=positions.filter(p=>
    isValidChartTpSlPosition(p) &&
    p.id===requested.id &&
    p.type===requested.type &&
    p.symbol===requested.symbol &&
    (requested.sourceCoin
      ?p.sourceCoin===requested.sourceCoin
      :!p.sourceCoin)
  );
  // Multiple matches are ambiguous, even with the same displayed ticker.
  return matches.length===1?matches[0]:null;
}
