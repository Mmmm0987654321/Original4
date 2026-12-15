import React from "react";
import type {Position} from "../../types";

export type ChartPositionChoice={
  id:string;
  symbol:string|null;
  label:string;
  side:"LONG"|"SHORT";
};

function displayNumber(n:number|null|undefined,decimals=6):string{
  return typeof n==="number"&&Number.isFinite(n)
    ?n.toLocaleString("en-US",{maximumFractionDigits:decimals}):"—";
}

/**
 * Read-only position identification inside the actual chart viewport.
 * This is rendered by the shared chart workspace, not by either candle
 * engine; a saved indicator preference cannot accidentally hide it.
 *
 * Position prices are real connected-account metrics. We never position
 * a horizontal line at a guessed price coordinate; the two chart engines
 * continue to own their price-to-pixel projections.
 */
export default function ChartPositionHud({
  position,positionSymbol,choices,onSelect,feedStatus,first,
}:{
  position:Position|null;
  positionSymbol:string;
  choices:ChartPositionChoice[];
  onSelect:(symbol:string)=>void;
  feedStatus:"disconnected"|"loading"|"error"|"ready";
  first:boolean;
}){
  if(position){
    const entry=position.metricAvailability?.entry===false
      ?null:position.entryPrice;
    const liq=position.metricAvailability?.liquidation===false
      ?null:position.liqPrice;
    const pnl=position.metricAvailability?.pnl===false?null:position.unrealizedPnl;
    const color=position.type==="LONG"?"text-brand-profit":"text-brand-loss";
    return <div data-testid="chart-position-onchart" role="status"
      className="pointer-events-none absolute bottom-10 left-[46px] right-[57px] z-[110] flex min-w-0 flex-wrap items-center gap-1 text-[10px]">
      <span className={`shrink-0 rounded border border-brand-border bg-brand-surface px-1.5 py-1 font-bold shadow-md ${color}`}>
        {position.type}
      </span>
      <span className="min-w-0 max-w-full truncate rounded border border-brand-border bg-brand-surface px-1.5 py-1 font-semibold text-brand-text shadow-md">
        {displayNumber(position.size)} {positionSymbol} · Entry {displayNumber(entry)}
      </span>
      {typeof liq==="number"&&Number.isFinite(liq)&&liq>0&&
        <span className="rounded border border-brand-border bg-brand-surface px-1.5 py-1 font-medium text-brand-loss shadow-md">
          Liq {displayNumber(liq)}
        </span>}
      {typeof pnl==="number"&&Number.isFinite(pnl)&&
        <span className={`rounded border border-brand-border bg-brand-surface px-1.5 py-1 font-semibold shadow-md ${pnl>=0?"text-brand-profit":"text-brand-loss"}`}>
          PnL {pnl>=0?"+":""}{displayNumber(pnl,2)} USDC
        </span>}
    </div>;
  }
  if(!first)return null;
  if(choices.length){
    return <div data-testid="chart-position-market-choices"
      className="pointer-events-none absolute bottom-10 left-[46px] right-[57px] z-[110] flex min-w-0 flex-wrap items-center gap-1 rounded bg-brand-surface/95 p-1 text-[10px] text-brand-text shadow-md">
      <span className="font-medium text-brand-sub">Open on another market:</span>
      {choices.slice(0,3).map(choice=>choice.symbol
        ?<button type="button" key={choice.id}
          className="pointer-events-auto rounded border border-brand-primary/60 bg-brand-card px-1.5 py-1 font-semibold text-brand-text"
          onClick={()=>onSelect(choice.symbol!)}>
          View {choice.label} {choice.side}
        </button>
        :<span key={choice.id} className="rounded border border-brand-border px-1 py-1 text-brand-muted">
          {choice.label} {choice.side} · feed unavailable
        </span>)}
    </div>;
  }
  const message=feedStatus==="disconnected"?"Connect wallet for live positions"
    :feedStatus==="loading"?"Loading open positions…"
    :feedStatus==="error"?"Position feed unavailable"
    :"No open Perp position for this account";
  return <div data-testid="chart-position-feed-status" role="status"
    className="pointer-events-none absolute bottom-10 left-[46px] right-[57px] z-[110] flex items-center gap-1 text-[10px]">
      <span className="rounded border border-brand-border bg-brand-surface px-1.5 py-1 font-medium text-brand-sub shadow-sm">{message}</span>
    </div>;
}
