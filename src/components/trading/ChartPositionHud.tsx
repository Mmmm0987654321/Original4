import React from "react";
import type {Position} from "../../types";

function formatPositionValue(value:number|null|undefined,decimals=6):string {
  return typeof value==="number"&&Number.isFinite(value)
    ?value.toLocaleString("en-US",{maximumFractionDigits:decimals})
    :"—";
}

/**
 * Exactly one inline, read-only position strip for the chart's own Perp
 * market. This stays in document flow above the chart engine, never over
 * candles, price scales, drawing tools or timeframe controls.
 *
 * Other markets' positions belong in the Positions tab, not on this chart.
 * Clicking Close only opens HideDex's existing confirmation workflow.
 */
export default function ChartPositionHud({
  position,positionSymbol,onReviewClose,
}:{
  position:Position|null;
  positionSymbol:string;
  onReviewClose:(position:Position)=>void;
}){
  if(!position||position.status==="CLOSED"||!(Number(position.size)>0))return null;
  const entry=position.metricAvailability?.entry===false?null:position.entryPrice;
  const pnl=position.metricAvailability?.pnl===false?null:position.unrealizedPnl;
  return <div data-testid="chart-position-onchart" role="status"
    aria-label={`${position.type} ${positionSymbol} position, size ${position.size}, entry ${formatPositionValue(entry)}`}
    className="flex h-8 min-w-0 items-center gap-1.5 overflow-hidden border-b border-brand-border bg-brand-surface px-2 text-[10px] text-brand-text">
    <span className={`shrink-0 rounded border border-current/40 px-1 py-0.5 font-bold ${position.type==="LONG"?"text-brand-profit":"text-brand-loss"}`}>
      {position.type}
    </span>
    <span className="shrink-0 whitespace-nowrap font-semibold">{formatPositionValue(position.size)} {positionSymbol}</span>
    <span className="min-w-0 truncate whitespace-nowrap text-brand-sub">
      Entry <span className="font-semibold text-brand-text">{formatPositionValue(entry)}</span>
    </span>
    {pnl!==null&&Number.isFinite(pnl)&&
      <span className={`ml-auto shrink-0 whitespace-nowrap font-semibold ${pnl>=0?"text-brand-profit":"text-brand-loss"}`}>
        {pnl>=0?"+":""}{formatPositionValue(pnl,2)}
      </span>}
    <button type="button" onClick={()=>onReviewClose(position)}
      title="Review close position (confirmation required)"
      className="ml-auto shrink-0 rounded border border-brand-border px-1.5 py-1 font-medium text-brand-sub hover:border-brand-loss/50 hover:text-brand-loss focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary">
      Close…
    </button>
  </div>;
}
