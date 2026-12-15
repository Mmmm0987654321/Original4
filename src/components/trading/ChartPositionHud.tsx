import React,{useEffect,useRef,useState} from "react";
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
  |{type:"bracket";positionId:string}
  |{type:"order";op:"cancel"|"edit";orderId:string};
export type ChartLineAction={kind:"entry"|"close"|"bracket"|"liq"|"tp"|"sl"|"buy"|"sell";lineId:string;price:number;nonce:number;isDrag?:boolean};

export default function ChartPositionHud({
  position,positionSymbol,orders=[],onReviewClose,onSavePositionTpSl,onCancelOrder,onModifyOrder,onFitPosition,
  requestedLineAction,
}:{
  position:Position|null;
  positionSymbol:string;
  orders?:OpenOrder[];
  onReviewClose:(position:Position)=>void;
  onFitPosition?:()=>void;
  onSavePositionTpSl?:(position:Position,tp:number|null,sl:number|null)=>Promise<void>|void;
  onCancelOrder?:(id:string)=>Promise<void>|void;
  onModifyOrder?:(id:string,price:number,size:number)=>Promise<void>|void;
  requestedLineAction?:ChartLineAction|null;
}){
  const [action,setAction]=useState<ChartAction|null>(null);
  const [priceInput,setPriceInput]=useState("");
  const [tpInput,setTpInput]=useState("");
  const [slInput,setSlInput]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [ordersOpen,setOrdersOpen]=useState(false);
  const [positionMenuOpen,setPositionMenuOpen]=useState(false);
  const menuRef=useRef<HTMLDivElement>(null);
  const ordersRef=useRef<HTMLDivElement>(null);
  const current=position&&position.status!=="CLOSED"&&Number(position.size)>0?position:null;
  const pending=orders.filter(o=>o.status==="OPEN"||o.status==="PARTIAL");
  const selectedOrder=action?.type==="order"?pending.find(o=>o.id===action.orderId):undefined;
  const selectedPosition=action&&(action.type==="trigger"||action.type==="bracket")&&current?.id===action.positionId?current:null;

  const showTrigger=(kind:TriggerKind,proposedPrice?:number)=>{
    if(!current)return;
    const existing=pending.find(o=>o.tpsl===kind);
    const p=kind==="tp"?(existing?.triggerPrice??existing?.price??current.tpPrice)
      :(existing?.triggerPrice??existing?.price??current.slPrice);
    setPriceInput(typeof proposedPrice==="number"&&Number.isFinite(proposedPrice)&&proposedPrice>0?String(proposedPrice):typeof p==="number"&&Number.isFinite(p)&&p>0?String(p):"");
    setError(onSavePositionTpSl?"":"TP/SL trading handler is unavailable. Check your connected trading wallet.");
    setAction({type:"trigger",kind,positionId:current.id});
  };
  const showBracket=()=>{
    if(!current)return;
    const tp=pending.find(o=>o.tpsl==="tp");
    const sl=pending.find(o=>o.tpsl==="sl");
    const priorTp=tp?.triggerPrice??tp?.price??current.tpPrice;
    const priorSl=sl?.triggerPrice??sl?.price??current.slPrice;
    setTpInput(typeof priorTp==="number"&&Number.isFinite(priorTp)&&priorTp>0?String(priorTp):"");
    setSlInput(typeof priorSl==="number"&&Number.isFinite(priorSl)&&priorSl>0?String(priorSl):"");
    setError(onSavePositionTpSl?"":"TP/SL trading handler is unavailable. Check your connected trading wallet.");
    setPositionMenuOpen(false);
    setAction({type:"bracket",positionId:current.id});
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
    if(requestedLineAction.kind==="entry"&&current){
      // Position label tap opens a small action popup. No TP/SL toolbar
      // floats over the candles until the user asks to manage this position.
      setOrdersOpen(false);
      setPositionMenuOpen(true);
      return;
    }
    if(requestedLineAction.kind==="bracket"&&current){
      showBracket();
      return;
    }
    if(requestedLineAction.kind==="close"&&current){
      setPositionMenuOpen(false);
      onReviewClose(current);
      return;
    }
    if((requestedLineAction.kind==="tp"||requestedLineAction.kind==="sl")&&current){
      setPositionMenuOpen(false);
      showTrigger(requestedLineAction.kind,requestedLineAction.isDrag?requestedLineAction.price:undefined);return;
    }
    if(requestedLineAction.kind==="buy"||requestedLineAction.kind==="sell"){
      const order=pending.find(o=>("o"+String(o.oid??o.id))===requestedLineAction.lineId);
      if(order){
        setPositionMenuOpen(false);
        setOrdersOpen(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[requestedLineAction?.nonce]);
  useEffect(()=>{
    if((action?.type==="trigger"||action?.type==="bracket")&&current?.id!==action.positionId)setAction(null);
    if(action?.type==="order"&&!pending.some(o=>o.id===action.orderId))setAction(null);
  },[action,current?.id,pending]);
  useEffect(()=>{
    setPositionMenuOpen(false);
    setOrdersOpen(false);
    setAction(null);
  },[current?.id,positionSymbol]);
  useEffect(()=>{
    if(!positionMenuOpen&&!ordersOpen)return;
    const outside=(event:PointerEvent)=>{
      const target=event.target;
      if(!(target instanceof Node))return;
      if(menuRef.current?.contains(target)||ordersRef.current?.contains(target))return;
      setPositionMenuOpen(false);
      setOrdersOpen(false);
    };
    const onEsc=(event:KeyboardEvent)=>{
      if(event.key==="Escape"){
        setPositionMenuOpen(false);
        setOrdersOpen(false);
      }
    };
    document.addEventListener("pointerdown",outside,true);
    document.addEventListener("keydown",onEsc,true);
    return()=>{
      document.removeEventListener("pointerdown",outside,true);
      document.removeEventListener("keydown",onEsc,true);
    };
  },[positionMenuOpen,ordersOpen]);
  const save=async()=>{
    if(!action||busy)return;
    setError("");
    if(action.type==="trigger"||action.type==="bracket"){
      if(!selectedPosition){setError("Position is no longer available.");return}
      if(!onSavePositionTpSl){setError("Trading setup unavailable. Reconnect trading wallet before placing TP/SL.");return}
      let tp:number|null=null;
      let sl:number|null=null;
      if(action.type==="trigger"){
        if(!priceInput.trim()){setError("Enter a trigger price.");return}
        const px=Number(priceInput);
        const issue=validateChartTrigger(selectedPosition,action.kind,px);
        if(issue){setError(issue);return}
        if(action.kind==="tp")tp=px;
        else sl=px;
      }else{
        if(tpInput.trim()){
          tp=Number(tpInput);
          const issue=validateChartTrigger(selectedPosition,"tp",tp);
          if(issue){setError("Take Profit: "+issue);return}
        }
        if(slInput.trim()){
          sl=Number(slInput);
          const issue=validateChartTrigger(selectedPosition,"sl",sl);
          if(issue){setError("Stop Loss: "+issue);return}
        }
        if(tp===null&&sl===null){setError("Enter at least one TP or SL price.");return}
      }
      setBusy(true);
      try{
        await onSavePositionTpSl(selectedPosition,tp,sl);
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
  // Position identity, size, PnL and Close × now live on the actual Entry
  // price line inside both chart engines. This is only a tiny in-chart
  // toolbox for adding protection and managing matching pending orders.
  // No full-width row is allowed above the chart.
  return <>
    {positionMenuOpen&&current&&typeof document!=="undefined"&&createPortal(
      <div className="fixed inset-0 z-[650] flex items-end justify-center bg-black/55 p-3 sm:items-center"
        data-testid="chart-position-menu-backdrop"
        onPointerDown={event=>{
          if(event.target===event.currentTarget)setPositionMenuOpen(false);
        }}>
        <div ref={menuRef} data-testid="chart-position-action-menu"
          role="dialog" aria-modal="true"
          aria-label={"Manage "+positionSymbol+" open position"}
          onPointerDown={event=>event.stopPropagation()}
          onClick={event=>event.stopPropagation()}
          className="pointer-events-auto w-full max-w-[330px] rounded-xl border border-white/25 bg-[#181b22] p-3 text-[13px] text-white shadow-2xl">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="min-w-0 truncate font-bold text-white">
              {current.type} {formatPrice(current.size)} {positionSymbol}
            </span>
            <button type="button" onClick={()=>setPositionMenuOpen(false)}
              aria-label="Close position actions menu"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-white/30 text-white">
              <X size={17}/>
            </button>
          </div>
          <p className="mb-3 text-[11px] text-white/75">
            Select a position action. Nothing trades until you confirm.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={()=>{setPositionMenuOpen(false);showTrigger("tp")}}
              className="min-h-10 rounded-md border border-emerald-400/70 bg-emerald-500/15 px-2 py-2 font-bold text-white active:bg-emerald-500/30">
              Set TP
            </button>
            <button type="button" onClick={()=>{setPositionMenuOpen(false);showTrigger("sl")}}
              className="min-h-10 rounded-md border border-rose-400/70 bg-rose-500/15 px-2 py-2 font-bold text-white active:bg-rose-500/30">
              Set SL
            </button>
            <button type="button" onClick={showBracket}
              className="col-span-2 min-h-10 rounded-md border border-white/45 bg-white/10 px-2 py-2 font-semibold text-white">
              Set TP + SL together
            </button>
            {onFitPosition&&<button type="button" onClick={()=>{
              setPositionMenuOpen(false);
              onFitPosition();
            }} title="Expand the chart price scale to include the real Entry price"
              className="col-span-2 min-h-10 rounded-md border border-white/35 bg-white/5 px-2 py-2 font-semibold text-white">
              Show full Entry line
              <span className="ml-1 text-[10px] font-normal text-white/70">(rescale chart)</span>
            </button>}
            <button type="button" onClick={()=>{
              setPositionMenuOpen(false);
              onReviewClose(current);
            }} className="col-span-2 min-h-10 rounded-md border border-rose-400/75 bg-rose-500/15 px-2 py-2 font-bold text-white">
              Close this position…
            </button>
            {pending.length>0&&<button type="button" onClick={()=>{
              setPositionMenuOpen(false);
              setOrdersOpen(true);
            }} className="col-span-2 min-h-10 rounded border border-white/30 px-2 py-2 font-medium text-white">
              Manage {pending.length} order{pending.length!==1?"s":""}
            </button>}
          </div>
        </div>
      </div>,document.body)}
    {ordersOpen&&pending.length>0&&<div ref={ordersRef} data-testid="chart-order-controls"
      className="pointer-events-auto absolute right-[66px] top-[74px] z-[56] flex max-h-[210px] w-[min(290px,calc(100%-110px))] flex-col gap-1 overflow-y-auto rounded-md border border-brand-border bg-brand-surface p-2 text-[11px] text-brand-text shadow-xl">
      {pending.slice(0,8).map(order=><div key={order.id} className="flex min-w-0 items-center gap-1.5 rounded border border-brand-border p-1.5">
        <span className="min-w-0 flex-1 truncate">{order.tpsl?order.tpsl.toUpperCase():order.side+" "+order.type} · {formatPrice(order.triggerPrice??order.price)}</span>
        {order.type==="LIMIT"&&!order.isTrigger&&!order.tpsl&&
          <button disabled={!onModifyOrder} type="button" onClick={()=>showOrder(order,"edit")}
            className="rounded border border-brand-border px-1.5 py-1 disabled:opacity-40">Edit</button>}
        <button type="button" disabled={!onCancelOrder||!order.sourceCoin||typeof order.oid!=="number"}
          onClick={()=>showOrder(order,"cancel")}
          className="rounded border border-brand-loss/40 px-1.5 py-1 text-brand-loss disabled:opacity-40">Cancel</button>
      </div>)}
      {pending.length>8&&<span className="text-brand-sub">Additional orders are in the Orders tab.</span>}
    </div>}
    {action&&typeof document!=="undefined"&&createPortal(
      <div className="fixed inset-0 z-[750] flex items-end justify-center bg-black/80 p-3 sm:items-center"
        role="presentation" data-testid="chart-action-modal-backdrop"
        onPointerDown={event=>{if(event.target===event.currentTarget&&!busy)setAction(null)}}>
        <div role="dialog" aria-modal="true"
          aria-label={action.type==="bracket"?"Set Take Profit and Stop Loss":action.type==="trigger"?"Set TP/SL trigger":"Confirm pending order action"}
          onPointerDown={event=>event.stopPropagation()}
          className="w-full max-w-sm space-y-3 rounded-xl border border-white/25 bg-[#181b22] p-4 text-white shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-sm font-bold text-white">
              {action.type==="bracket"?"Set Take Profit + Stop Loss":
               action.type==="trigger"?(action.kind==="tp"?"Set Take Profit":"Set Stop Loss"):
               action.op==="cancel"?"Cancel pending order":"Modify limit order"}
            </strong>
            <button type="button" disabled={busy} onClick={()=>setAction(null)}
              className="flex h-8 w-8 items-center justify-center rounded border border-white/40 text-white disabled:opacity-50"
              aria-label="Close dialog"><X size={17}/></button>
          </div>
          <p className="text-xs text-white/80">
            {action.type!=="order"
              ?`${positionSymbol} ${selectedPosition?.type??""} · Mark ${formatPrice(selectedPosition?.markPrice)} · Size ${formatPrice(selectedPosition?.size)}`
              :`${positionSymbol} · ${selectedOrder?.side??""} ${selectedOrder?.type??""} · Order #${selectedOrder?.oid??"—"}`}
          </p>
          {(action.type==="trigger"||(action.type==="order"&&action.op==="edit"))&&
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-white">
                Exact {action.type==="trigger"?"trigger":"limit"} price (USDC)
              </span>
              <input type="number" min="0" step="any" inputMode="decimal"
                autoFocus value={priceInput} onChange={event=>setPriceInput(event.target.value)}
                className="w-full rounded-md border border-white/40 bg-[#0d1119] px-3 py-2.5 text-base font-semibold text-white outline-offset-2 focus:border-emerald-400"/>
            </label>}
          {action.type==="bracket"&&<>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-emerald-300">Take Profit trigger price (USDC)</span>
              <input type="number" min="0" step="any" inputMode="decimal"
                autoFocus value={tpInput} onChange={event=>setTpInput(event.target.value)}
                placeholder="Enter TP price"
                className="w-full rounded-md border border-emerald-400/65 bg-[#0d1119] px-3 py-2.5 text-base font-semibold text-white"/>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-rose-300">Stop Loss trigger price (USDC)</span>
              <input type="number" min="0" step="any" inputMode="decimal"
                value={slInput} onChange={event=>setSlInput(event.target.value)}
                placeholder="Enter SL price"
                className="w-full rounded-md border border-rose-400/65 bg-[#0d1119] px-3 py-2.5 text-base font-semibold text-white"/>
            </label>
            <p className="text-[11px] text-white/70">
              Enter one or both levels. A blank field leaves that level unchanged.
              Both prices will be validated against the current mark.
            </p>
          </>}
          <div className="flex items-start gap-2 rounded border border-white/20 bg-white/5 p-2 text-xs text-white/85">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-rose-300"/>
            <span>{action.type!=="order"
              ?"These are real exchange trigger orders. Updating an existing protective order may briefly cancel the previous level; review the final active orders after confirmation."
              :action.op==="cancel"?"This cancels a live exchange order but will not close a position."
              :"This modifies a live limit order. It may fill immediately at the new price."}</span>
          </div>
          {error&&<p role="alert" className="rounded border border-rose-400/50 bg-rose-500/10 px-2 py-1.5 text-xs font-semibold text-white">{error}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={()=>setAction(null)}
              className="min-h-11 flex-1 rounded border border-white/40 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
              Back
            </button>
            <button type="button"
              disabled={busy||(!selectedPosition&&action.type!=="order")||(!selectedOrder&&action.type==="order")}
              onClick={()=>{void save()}}
              className="min-h-11 flex-1 rounded bg-emerald-500 px-3 py-2 text-sm font-bold text-[#07130f] disabled:opacity-50">
              {busy?"Submitting…":action.type==="bracket"?"Confirm TP + SL":
               action.type==="trigger"?"Confirm trigger":
               action.op==="cancel"?"Confirm cancel":"Confirm modify"}
              <Check size={13} className="ml-1 inline"/>
            </button>
          </div>
        </div>
      </div>,document.body)}
  </>;
}
