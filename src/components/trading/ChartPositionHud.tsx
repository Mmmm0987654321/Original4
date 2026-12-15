import React,{useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {Check,ShieldAlert,X,ChevronDown} from "lucide-react";
import type {Position,OpenOrder} from "../../types";
import {validateChartTrigger,validPendingPrice,type TriggerKind} from "../../lib/chartTradingSafety";

function formatPrice(value:number|null|undefined,decimals=6):string{
  return typeof value==="number"&&Number.isFinite(value)
    ?value.toLocaleString("en-US",{maximumFractionDigits:decimals})
    :"—";
}
type ChartAction=
  |{type:"trigger";kind:TriggerKind;positionId:string}
  |{type:"order";op:"cancel"|"edit";orderId:string};
export type ChartLineAction={kind:"entry"|"liq"|"tp"|"sl"|"buy"|"sell";lineId:string;price:number;nonce:number;isDrag?:boolean};

export default function ChartPositionHud({
  position,positionSymbol,orders=[],onReviewClose,onSavePositionTpSl,onCancelOrder,onModifyOrder,
  requestedLineAction,
}:{
  position:Position|null;
  positionSymbol:string;
  orders?:OpenOrder[];
  onReviewClose:(position:Position)=>void;
  onSavePositionTpSl?:(position:Position,tp:number|null,sl:number|null)=>Promise<void>|void;
  onCancelOrder?:(id:string)=>Promise<void>|void;
  onModifyOrder?:(id:string,price:number,size:number)=>Promise<void>|void;
  requestedLineAction?:ChartLineAction|null;
}){
  const [action,setAction]=useState<ChartAction|null>(null);
  const [priceInput,setPriceInput]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [ordersOpen,setOrdersOpen]=useState(false);
  const current=position&&position.status!=="CLOSED"&&Number(position.size)>0?position:null;
  const pending=orders.filter(o=>o.status==="OPEN"||o.status==="PARTIAL");
  const selectedOrder=action?.type==="order"?pending.find(o=>o.id===action.orderId):undefined;
  const selectedPosition=action?.type==="trigger"&&current?.id===action.positionId?current:null;

  const showTrigger=(kind:TriggerKind,proposedPrice?:number)=>{
    if(!current||!onSavePositionTpSl)return;
    const existing=pending.find(o=>o.tpsl===kind);
    const p=kind==="tp"?(existing?.triggerPrice??existing?.price??current.tpPrice)
      :(existing?.triggerPrice??existing?.price??current.slPrice);
    setPriceInput(typeof proposedPrice==="number"&&Number.isFinite(proposedPrice)&&proposedPrice>0?String(proposedPrice):typeof p==="number"&&Number.isFinite(p)&&p>0?String(p):"");
    setError("");
    setAction({type:"trigger",kind,positionId:current.id});
  };
  const showOrder=(order:OpenOrder,op:"cancel"|"edit")=>{
    if(!order.sourceCoin||typeof order.oid!=="number")return;
    if(op==="edit"&&(order.type!=="LIMIT"||order.isTrigger||order.tpsl||!onModifyOrder))return;
    if(op==="cancel"&&!onCancelOrder)return;
    setPriceInput(String(order.price));
    setError("");
    setAction({type:"order",op,orderId:order.id});
  };
  // The native chart line labels can request the exact same protected
  // confirmation dialog; no order is submitted on tap or drag.
  useEffect(()=>{
    if(!requestedLineAction)return;
    if(requestedLineAction.kind==="entry"&&current){onReviewClose(current);return}
    if((requestedLineAction.kind==="tp"||requestedLineAction.kind==="sl")&&current){
      showTrigger(requestedLineAction.kind,requestedLineAction.isDrag?requestedLineAction.price:undefined);return;
    }
    if(requestedLineAction.kind==="buy"||requestedLineAction.kind==="sell"){
      const order=pending.find(o=>("o"+String(o.oid??o.id))===requestedLineAction.lineId);
      if(order)showOrder(order,"edit");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[requestedLineAction?.nonce]);
  useEffect(()=>{
    if(action?.type==="trigger"&&current?.id!==action.positionId)setAction(null);
    if(action?.type==="order"&&!pending.some(o=>o.id===action.orderId))setAction(null);
  },[action,current?.id,pending]);
  const save=async()=>{
    if(!action||busy)return;
    setError("");
    if(action.type==="trigger"){
      if(!selectedPosition||!onSavePositionTpSl){setError("Position is no longer available.");return}
      const price=Number(priceInput);
      const issue=validateChartTrigger(selectedPosition,action.kind,price);
      if(issue){setError(issue);return}
      setBusy(true);
      try{
        await onSavePositionTpSl(selectedPosition,action.kind==="tp"?price:null,action.kind==="sl"?price:null);
        setAction(null);
      }catch(err){setError(err instanceof Error?err.message:"TP/SL request failed. Verify live orders before retrying.")}
      finally{setBusy(false)}
    }else{
      if(!selectedOrder||!selectedOrder.sourceCoin||typeof selectedOrder.oid!=="number"){
        setError("Order is no longer available.");return;
      }
      if(!onCancelOrder&&action.op==="cancel"||!onModifyOrder&&action.op==="edit"){
        setError("Order action unavailable.");return;
      }
      const price=Number(priceInput);
      if(action.op==="edit"&&(!validPendingPrice(price)||selectedOrder.type!=="LIMIT"||selectedOrder.isTrigger||selectedOrder.tpsl)){
        setError("Only valid standard limit orders can be edited here.");return;
      }
      setBusy(true);
      try{
        if(action.op==="cancel")await onCancelOrder!(selectedOrder.id);
        else await onModifyOrder!(selectedOrder.id,price,selectedOrder.size);
        setAction(null);
      }catch(err){setError(err instanceof Error?err.message:"Exchange request failed. Check orders before retrying.")}
      finally{setBusy(false)}
    }
  };

  if(!current&&!pending.length)return null;
  const pnl=current?.metricAvailability?.pnl===false?null:current?.unrealizedPnl;
  return <>
    <div data-testid="chart-position-onchart" role="group" aria-label={"Chart trading controls for "+positionSymbol}
      className="flex min-h-9 min-w-0 items-center gap-1 overflow-hidden border-b border-brand-border bg-brand-surface px-1.5 text-[10px] text-brand-text">
      {current&&<>
        <span className={`shrink-0 rounded border border-current/40 px-1 py-0.5 font-bold ${current.type==="LONG"?"text-brand-profit":"text-brand-loss"}`}>
          {current.type}
        </span>
        <span className="shrink-0 font-semibold whitespace-nowrap">{formatPrice(current.size)} {positionSymbol}</span>
        <span className="min-w-0 truncate whitespace-nowrap text-brand-sub">
          Entry <b className="text-brand-text">{current.metricAvailability?.entry===false?"—":formatPrice(current.entryPrice)}</b>
        </span>
        {typeof pnl==="number"&&Number.isFinite(pnl)&&
          <span className={`ml-auto shrink-0 font-semibold tabular-nums ${pnl>=0?"text-brand-profit":"text-brand-loss"}`}>
            {pnl>=0?"+":""}{formatPrice(pnl,2)}
          </span>}
        <button type="button" disabled={!onSavePositionTpSl} onClick={()=>showTrigger("tp")}
          className="shrink-0 rounded border border-brand-profit/40 px-1 py-1 font-semibold text-brand-profit disabled:opacity-40" title="Add or edit Take Profit">TP</button>
        <button type="button" disabled={!onSavePositionTpSl} onClick={()=>showTrigger("sl")}
          className="shrink-0 rounded border border-brand-loss/40 px-1 py-1 font-semibold text-brand-loss disabled:opacity-40" title="Add or edit Stop Loss">SL</button>
        <button type="button" onClick={()=>onReviewClose(current)}
          aria-label="Close position (confirmation required)" title="Close or partially close — opens confirmation"
          className="shrink-0 rounded border border-brand-border p-1.5 text-brand-sub hover:text-brand-loss"><X size={13}/></button>
      </>}
      {!!pending.length&&<div className={`relative shrink-0 ${current?"":"ml-auto"}`}>
        <button type="button" onClick={()=>setOrdersOpen(v=>!v)} aria-expanded={ordersOpen}
          className="flex items-center gap-1 rounded border border-brand-border px-1.5 py-1 font-semibold text-brand-text">
          Orders {pending.length}<ChevronDown size={12}/>
        </button>
      </div>}
    </div>
    {ordersOpen&&pending.length>0&&<div data-testid="chart-order-controls" className="flex flex-col gap-1 border-b border-brand-border bg-brand-surface p-2 text-[11px] text-brand-text">
      {pending.slice(0,8).map(order=><div key={order.id} className="flex min-w-0 items-center gap-1.5 rounded border border-brand-border p-1.5">
        <span className="min-w-0 flex-1 truncate">{order.tpsl?order.tpsl.toUpperCase():order.side+" "+order.type} · {formatPrice(order.triggerPrice??order.price)} · {formatPrice(order.size)}</span>
        {order.type==="LIMIT"&&!order.isTrigger&&!order.tpsl&&
          <button disabled={!onModifyOrder} type="button" onClick={()=>showOrder(order,"edit")}
            className="rounded border border-brand-border px-1.5 py-1 disabled:opacity-40">Edit</button>}
        <button type="button" disabled={!onCancelOrder||!order.sourceCoin||typeof order.oid!=="number"}
          onClick={()=>showOrder(order,"cancel")} className="rounded border border-brand-loss/40 px-1.5 py-1 text-brand-loss disabled:opacity-40">Cancel</button>
      </div>)}
      {pending.length>8&&<span className="text-brand-sub">Other orders are in the Orders tab.</span>}
    </div>}
    {action&&typeof document!=="undefined"&&createPortal(
      <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/75 p-3" role="presentation"
        onPointerDown={event=>{if(event.target===event.currentTarget&&!busy)setAction(null)}}>
        <div role="dialog" aria-modal="true" aria-label={action.type==="trigger"?"Confirm TP/SL trigger":"Confirm pending order action"}
          className="w-full max-w-sm space-y-3 rounded-xl border border-brand-border bg-brand-surface p-4 text-brand-text shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-sm">{action.type==="trigger"?(action.kind==="tp"?"Set Take Profit":"Set Stop Loss"):action.op==="cancel"?"Cancel pending order":"Modify limit order"}</strong>
            <button type="button" disabled={busy} onClick={()=>setAction(null)} aria-label="Close dialog"><X size={18}/></button>
          </div>
          <p className="text-xs text-brand-sub">
            {action.type==="trigger"
              ?`${positionSymbol} ${selectedPosition?.type??""} · Current mark ${formatPrice(selectedPosition?.markPrice)}. Only the selected trigger will be replaced.`
              :`${positionSymbol} · ${selectedOrder?.side??""} ${selectedOrder?.type??""} · Order #${selectedOrder?.oid??"—"}`}
          </p>
          {(action.type==="trigger"||action.op==="edit")&&<label className="block space-y-1">
            <span className="text-xs text-brand-sub">Exact {action.type==="trigger"?"trigger":"limit"} price (USDC)</span>
            <input type="number" min="0" step="any" inputMode="decimal" autoFocus value={priceInput}
              onChange={event=>setPriceInput(event.target.value)}
              className="w-full rounded border border-brand-border bg-brand-bg px-3 py-2 text-base font-semibold text-brand-text"/>
          </label>}
          <div className="flex items-start gap-2 rounded border border-brand-border bg-brand-bg p-2 text-xs text-brand-sub">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-brand-loss"/>
            <span>{action.type==="trigger"
              ?"Exchange trigger orders can execute when price conditions are met. Updating an existing TP/SL may briefly remove the prior protective trigger. Verify the final order after saving."
              :action.op==="cancel"?"Cancellation removes this live exchange order. Existing positions are not closed."
              :"This modifies a live limit order. It may fill immediately at the new price."}</span>
          </div>
          {error&&<p role="alert" className="text-xs font-medium text-brand-loss">{error}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={()=>setAction(null)}
              className="flex-1 rounded border border-brand-border px-3 py-2 text-sm">Back</button>
            <button type="button" disabled={busy||(!selectedPosition&&action.type==="trigger")||(!selectedOrder&&action.type==="order")}
              onClick={()=>{void save()}} className="flex-1 rounded bg-brand-primary px-3 py-2 text-sm font-semibold text-brand-bg disabled:opacity-50">
              {busy?"Submitting…":action.type==="trigger"?"Confirm TP/SL":action.op==="cancel"?"Confirm cancel":"Confirm modify"}<Check size={13} className="ml-1 inline"/>
            </button>
          </div>
        </div>
      </div>,document.body)}
  </>;
}
