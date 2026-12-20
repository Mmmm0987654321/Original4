import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Check,ShieldAlert,X,ChevronDown} from "lucide-react";
import TpSlModal from "./TpSlModal";
import {compactPositionMenu} from "../../lib/compactChartControls";
import type {Position,OpenOrder} from "../../types";
import {validateChartTrigger,validPendingPrice,type TriggerKind} from "../../lib/chartTradingSafety";
import {chartTargetModeError,priceToTargetValue,targetValueToPrice,type ChartTargetMode} from "../../lib/chartTriggerTargets";

function formatPrice(value:number|null|undefined,decimals=6):string{
  return typeof value==="number"&&Number.isFinite(value)
    ?value.toLocaleString("en-US",{maximumFractionDigits:decimals})
    :"—";
}
type ChartAction=
  |{type:"trigger";kind:TriggerKind;positionId:string}
  |{type:"bracket";positionId:string}
  |{type:"order";op:"cancel"|"edit";orderId:string};
export type ChartLineAction={kind:"entry"|"close"|"bracket"|"fit"|"liq"|"tp"|"sl"|"buy"|"sell"|"cancel-protection";lineId:string;price:number;nonce:number;isDrag?:boolean;tp?:number;sl?:number};

export default function ChartPositionHud({
  position,positionSymbol,viewportRef,orders=[],onReviewClose,onSavePositionTpSl,onCancelOrder,onModifyOrder,onFitPosition,tradingReady=true,onSetupRequired,onRequestPositionTpSl,
  requestedLineAction,
}:{
  position:Position|null;
  positionSymbol:string;
  viewportRef?:React.RefObject<HTMLDivElement|null>;
  orders?:OpenOrder[];
  onReviewClose:(position:Position)=>void;
  onFitPosition?:()=>void;
  tradingReady?:boolean;
  onSetupRequired?:()=>void;
  onRequestPositionTpSl?:(position:Position,prices?:{tp?:number|null;sl?:number|null})=>void;
  onSavePositionTpSl?:(position:Position,tp:number|null,sl:number|null)=>Promise<void>|void;
  onCancelOrder?:(id:string)=>Promise<void>|void;
  onModifyOrder?:(id:string,price:number,size:number)=>Promise<void>|void;
  requestedLineAction?:ChartLineAction|null;
}){
  const [action,setAction]=useState<ChartAction|null>(null);
  const [priceInput,setPriceInput]=useState("");
  const [targetMode,setTargetMode]=useState<ChartTargetMode>("price");
  const [tpInput,setTpInput]=useState("");
  const [slInput,setSlInput]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [ordersOpen,setOrdersOpen]=useState(false);
  const [positionMenuOpen,setPositionMenuOpen]=useState(false);
  const [positionMenuStyle,setPositionMenuStyle]=useState({left:44,top:46,width:164});
  // Own the editor next to the click target. The previous parent-level
  // request could be lost across workspace/terminal render boundaries.
  const [positionEditor,setPositionEditor]=useState<{
    position:Position;positionId:string;symbol:string;side:"LONG"|"SHORT";sourceCoin?:string;
    initialPrices?:{tp?:number|null;sl?:number|null};nonce:number;
  }|null>(null);
  const positionEditorCounter=useRef(0);
  const menuRef=useRef<HTMLDivElement>(null);
  const ordersRef=useRef<HTMLDivElement>(null);
  const current=position&&position.status!=="CLOSED"&&Number(position.size)>0?position:null;
  const pending=orders.filter(o=>o.status==="OPEN"||o.status==="PARTIAL");
  const selectedOrder=action?.type==="order"?pending.find(o=>o.id===action.orderId):undefined;
  const selectedPosition=action&&(action.type==="trigger"||action.type==="bracket")&&current?.id===action.positionId?current:null;
  const editorPosition=positionEditor&&current&&
    current.id===positionEditor.positionId &&
    current.symbol===positionEditor.symbol &&
    current.type===positionEditor.side &&
    current.sourceCoin===positionEditor.sourceCoin ? current : null;
  const openPositionEditor=(prices?:{tp?:number|null;sl?:number|null})=>{
    if(!current)return;
    setPositionMenuOpen(false);
    setOrdersOpen(false);
    setPositionEditor({
      position:current,positionId:current.id,symbol:current.symbol,side:current.type,
      sourceCoin:current.sourceCoin,initialPrices:prices,
      nonce:++positionEditorCounter.current,
    });
  };

  const changeTargetMode=(next:ChartTargetMode)=>{
    if(next===targetMode)return;
    const convert=(raw:string)=>{
      if(!raw.trim()||!current)return "";
      const px=targetValueToPrice(current,targetMode,Number(raw));
      const value=px===null?null:priceToTargetValue(current,next,px);
      return value===null?"":String(Number(value.toPrecision(10)));
    };
    setPriceInput(old=>convert(old));setTpInput(old=>convert(old));setSlInput(old=>convert(old));
    setTargetMode(next);setError("");
  };
  const showTrigger=(kind:TriggerKind,proposedPrice?:number)=>{
    if(!current)return;
    const prior=pending.find(o=>o.tpsl===kind);
    const stored=prior?.triggerPrice??prior?.price??(kind==="tp"?current.tpPrice:current.slPrice);
    const proposed=typeof proposedPrice==="number"&&Number.isFinite(proposedPrice)&&proposedPrice>0
      ?proposedPrice:typeof stored==="number"&&Number.isFinite(stored)&&stored>0?stored:undefined;
    openPositionEditor(kind==="tp"?{tp:proposed}:{sl:proposed});
  };
  const showBracket=(levels?:{tp?:number;sl?:number})=>{
    if(!current)return;
    const tp=pending.find(o=>o.tpsl==="tp");
    const sl=pending.find(o=>o.tpsl==="sl");
    openPositionEditor({
      tp:levels?.tp??tp?.triggerPrice??current.tpPrice,
      sl:levels?.sl??sl?.triggerPrice??current.slPrice,
    });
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
      const viewport=viewportRef?.current;
      if(viewport){
        const bounds=viewport.getBoundingClientRect();
        const tag=viewport.querySelector<HTMLElement>('[data-testid="chart-entry-price-control"]');
        const relative=(r:DOMRect)=>({left:r.left-bounds.left,top:r.top-bounds.top,width:r.width,height:r.height});
        const pane=viewport.querySelector<HTMLElement>(".vc-pane");
        const plot=pane?relative(pane.getBoundingClientRect()):{left:4,top:32,width:Math.max(90,bounds.width-60),height:Math.max(70,bounds.height-64)};
        setPositionMenuStyle(compactPositionMenu(plot,tag?relative(tag.getBoundingClientRect()):null));
      }
      setPositionMenuOpen(true);
      return;
    }
    if(requestedLineAction.kind==="fit"&&current){
      onFitPosition?.();
      return;
    }
    if(requestedLineAction.kind==="bracket"&&current){
      showBracket({tp:requestedLineAction.tp,sl:requestedLineAction.sl});
      return;
    }
    if(requestedLineAction.kind==="close"&&current){
      setPositionMenuOpen(false);
      onReviewClose(current);
      return;
    }
    if(requestedLineAction.kind==="cancel-protection"&&current){
      setPositionMenuOpen(false);
      const order=pending.find(o=>
        (o.tpsl==="tp"||o.tpsl==="sl")&&
        "o"+String(o.oid??o.id)===requestedLineAction.lineId);
      if(order&&onCancelOrder&&order.sourceCoin&&typeof order.oid==="number"){
        showOrder(order,"cancel"); // Existing confirmation, no immediate cancellation.
      }else if(requestedLineAction.lineId==="position-tp"||requestedLineAction.lineId==="position-sl"){
        // Position-level protection may have no separate order ID; only its
        // original editor can safely change it. Never fake a cancel success.
        openPositionEditor();
      }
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
      if(!tradingReady){setError("Enable Trading before submitting TP/SL orders.");onSetupRequired?.();return;}
      if(!onSavePositionTpSl){setError("TP/SL action is not wired to a verified trading handler.");return}
      const issueMode=chartTargetModeError(selectedPosition,targetMode);
      if(issueMode){setError(issueMode);return;}
      let tp:number|null=null;
      let sl:number|null=null;
      if(action.type==="trigger"){
        if(!priceInput.trim()){setError("Enter a trigger price.");return}
        const px=targetValueToPrice(selectedPosition,targetMode,Number(priceInput));
        if(px===null){setError("Target does not produce a valid positive price.");return}
        const issue=validateChartTrigger(selectedPosition,action.kind,px);
        if(issue){setError(issue);return}
        if(action.kind==="tp")tp=px;
        else sl=px;
      }else{
        if(tpInput.trim()){
          tp=targetValueToPrice(selectedPosition,targetMode,Number(tpInput));
          if(tp===null){setError("Take Profit target does not produce a valid price.");return}
          const issue=validateChartTrigger(selectedPosition,"tp",tp);
          if(issue){setError("Take Profit: "+issue);return}
        }
        if(slInput.trim()){
          sl=targetValueToPrice(selectedPosition,targetMode,Number(slInput));
          if(sl===null){setError("Stop Loss target does not produce a valid price.");return}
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

  const modeLabel:Record<ChartTargetMode,string>={price:"Price",pnl:"P/L (USDC)",roi:"ROI (%)"};
  const preview=(raw:string)=>{
    if(!selectedPosition||!raw.trim())return null;
    const px=targetValueToPrice(selectedPosition,targetMode,Number(raw));
    if(px===null)return <span className="text-rose-300">Invalid target.</span>;
    const pnl=priceToTargetValue(selectedPosition,"pnl",px);
    const roi=priceToTargetValue(selectedPosition,"roi",px);
    return <span>Price {formatPrice(px,8)} USDC
      {pnl!==null?" · est. P/L "+formatPrice(pnl,2)+" USDC":""}
      {roi!==null?" · est. ROI "+formatPrice(roi,2)+"%":""}
    </span>;
  };
  if(!current&&!pending.length&&!positionEditor)return null;
  // Position identity, size, PnL and Close × now live on the actual Entry
  // price line inside both chart engines. This is only a tiny in-chart
  // toolbox for adding protection and managing matching pending orders.
  // No full-width row is allowed above the chart.
  return <>
    {positionEditor&&typeof document!=="undefined"&&createPortal(
      <TpSlModal
        key={positionEditor.nonce}
        position={editorPosition??positionEditor.position}
        openOrders={pending}
        compact
        initialPrices={positionEditor.initialPrices}
        blockingMessage={!editorPosition
          ?"The selected open position changed. Close this editor and select the active position again."
          :null}
        tradingEnabled={tradingReady&&!!onSavePositionTpSl&&!!editorPosition}
        onSetupRequired={onSetupRequired}
        onCancelOrder={onCancelOrder}
        onClose={()=>setPositionEditor(null)}
        onSave={async(tp,sl)=>{
          if(!editorPosition||!onSavePositionTpSl||!tradingReady)
            throw new Error("Position or trading authorization is unavailable. Nothing was submitted.");
          await onSavePositionTpSl(editorPosition,tp,sl);
          setPositionEditor(null);
        }}
      />,document.body)}
    {positionMenuOpen&&current&&
      <div ref={menuRef} data-testid="chart-position-action-menu" role="dialog"
        aria-label={"Manage "+positionSymbol+" open position"}
        style={positionMenuStyle}
        onPointerDown={event=>event.stopPropagation()}
        onClick={event=>event.stopPropagation()}
        className="pointer-events-auto absolute z-[120] rounded-md border border-white/25 bg-[#171c24] p-1 text-[10px] text-white shadow-lg">
        <div className="mb-1 flex h-4 items-center justify-between gap-1">
          <span className="min-w-0 truncate font-bold text-white">
            {current.type==="SHORT"?"↓":"↑"} {formatPrice(current.size)} {positionSymbol}
          </span>
          <button type="button" onClick={()=>setPositionMenuOpen(false)}
            aria-label="Close position actions menu"
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-white">
            <X size={11}/>
          </button>
        </div>
        <div className="grid grid-cols-3 gap-0.5">
          <button type="button" onClick={()=>{setPositionMenuOpen(false);showTrigger("tp")}}
            className="h-7 min-w-0 rounded border border-white/25 bg-[#303744] px-0.5 font-medium text-white hover:bg-[#404957]">
            Set TP
          </button>
          <button type="button" onClick={()=>{setPositionMenuOpen(false);showTrigger("sl")}}
            className="h-7 min-w-0 rounded border border-white/25 bg-[#303744] px-0.5 font-medium text-white hover:bg-[#404957]">
            Set SL
          </button>
          <button type="button" onClick={()=>{setPositionMenuOpen(false);onReviewClose(current)}}
            className="h-7 min-w-0 rounded border border-white/25 bg-[#303744] px-0.5 font-medium text-white hover:bg-[#404957]">
            Close
          </button>
        </div>
      </div>}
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
      <div className="fixed inset-0 z-[750] flex items-center justify-center overflow-y-auto bg-black/70 p-2.5 sm:p-4"
        role="presentation" data-testid="chart-action-modal-backdrop"
        onPointerDown={event=>{if(event.target===event.currentTarget&&!busy)setAction(null)}}>
        <div role="dialog" aria-modal="true"
          aria-label={action.type==="bracket"?"Set Take Profit and Stop Loss":action.type==="trigger"?"Set TP/SL trigger":"Confirm pending order action"}
          onPointerDown={event=>event.stopPropagation()}
          className="w-full max-w-[380px] max-h-[calc(100dvh-20px)] space-y-2.5 overflow-y-auto overscroll-contain rounded-xl border border-white/25 bg-[#171c25] p-3 text-white shadow-2xl sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-[13px] font-bold text-white">
              {action.type==="bracket"?"Set Take Profit + Stop Loss":
               action.type==="trigger"?(action.kind==="tp"?"Set Take Profit":"Set Stop Loss"):
               action.op==="cancel"?"Cancel pending order":"Modify limit order"}
            </strong>
            <button type="button" disabled={busy} onClick={()=>setAction(null)}
              className="flex h-8 w-8 items-center justify-center rounded border border-white/40 text-white disabled:opacity-50"
              aria-label="Close dialog"><X size={17}/></button>
          </div>
          {!(action.type==="order"&&action.op==="cancel")&&
            <p className="text-[11px] text-white/75">
              {action.type!=="order"
                ?`${positionSymbol} ${selectedPosition?.type??""} · Mark ${formatPrice(selectedPosition?.markPrice)} · Size ${formatPrice(selectedPosition?.size)}`
                :`${positionSymbol} · ${selectedOrder?.side??""} ${selectedOrder?.type??""} · Order #${selectedOrder?.oid??"—"}`}
            </p>}
          {(action.type==="trigger"||action.type==="bracket")&&selectedPosition&&
            <div className="flex gap-1" role="group" aria-label="Target entry mode">
              {(["price","pnl","roi"] as const).map(mode=><button key={mode} type="button"
                onClick={()=>changeTargetMode(mode)} aria-pressed={targetMode===mode}
                className={`min-h-9 flex-1 rounded border px-1.5 py-1 text-[11px] font-semibold ${targetMode===mode?"border-emerald-400 bg-emerald-700 text-white":"border-white/30 bg-white/5 text-white/80"}`}>
                {modeLabel[mode]}
              </button>)}
            </div>}
          {(action.type==="trigger"||(action.type==="order"&&action.op==="edit"))&&
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-white">
                {action.type==="trigger"?modeLabel[targetMode]+" target":"Exact limit price (USDC)"}
              </span>
              <input type="number" min={action.type==="trigger"&&targetMode!=="price"?undefined:0} step="any" inputMode="decimal"
                autoFocus value={priceInput} onChange={event=>setPriceInput(event.target.value)}
                className="w-full rounded-md border border-white/40 bg-[#0d1119] px-3 py-2.5 text-base font-semibold text-white outline-offset-2 focus:border-emerald-400"/>
            </label>}
          {action.type==="trigger"&&<p className="text-[11px] text-white/75">{preview(priceInput)}</p>}
          {action.type==="bracket"&&<>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-emerald-300">Take Profit {modeLabel[targetMode]}</span>
              <input type="number" min={targetMode==="price"?0:undefined} step="any" inputMode="decimal"
                value={tpInput} onChange={event=>setTpInput(event.target.value)}
                placeholder="Enter TP price"
                className="min-h-11 w-full rounded-md border border-emerald-400/65 bg-[#0d1119] px-3 py-2 text-base font-semibold tabular-nums text-white focus:border-emerald-300 focus:outline-none"/>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-rose-300">Stop Loss {modeLabel[targetMode]}</span>
              <input type="number" min={targetMode==="price"?0:undefined} step="any" inputMode="decimal"
                value={slInput} onChange={event=>setSlInput(event.target.value)}
                placeholder="Enter SL price"
                className="min-h-11 w-full rounded-md border border-rose-400/65 bg-[#0d1119] px-3 py-2 text-base font-semibold tabular-nums text-white focus:border-rose-300 focus:outline-none"/>
            </label>
            <p className="text-[11px] text-white/75">TP: {preview(tpInput)||"—"}</p>
            <p className="text-[11px] text-white/75">SL: {preview(slInput)||"—"}</p>
            <p className="text-[10px] text-white/60">
              Blank leaves unchanged. P/L and ROI estimates exclude fees and funding.
              Exchange triggers use validated prices.
            </p>
          </>}
          {!(action.type==="order"&&action.op==="cancel")&&
            <div className="flex items-start gap-2 rounded-md border border-white/20 bg-white/5 p-2 text-[11px] leading-relaxed text-white/80">
              <ShieldAlert size={16} className="mt-0.5 shrink-0 text-rose-300"/>
              <span>{action.type!=="order"
                ?"These are real exchange trigger orders. Replacing existing TP/SL may briefly remove protection. Check active orders after confirming."
                :"This modifies a live limit order. It may fill immediately at the new price."}</span>
            </div>}
          {!tradingReady&&action.type!=="order"&&<button type="button" onClick={()=>onSetupRequired?.()}
            className="min-h-9 w-full rounded border border-amber-300/50 bg-amber-950/40 px-2 text-xs font-semibold text-white">
            Enable Trading to place TP/SL
          </button>}
          {error&&<p role="alert" className="rounded border border-rose-400/50 bg-rose-500/10 px-2 py-1.5 text-xs font-semibold text-white">{error}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={()=>setAction(null)}
              className="min-h-11 flex-1 rounded border border-white/40 bg-white/5 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-50">
              Back
            </button>
            <button type="button"
              disabled={busy||(!selectedPosition&&action.type!=="order")||(!selectedOrder&&action.type==="order")||(!tradingReady&&action.type!=="order")||(!onSavePositionTpSl&&action.type!=="order")}
              onClick={()=>{void save()}}
              className="min-h-11 flex-1 rounded border border-emerald-300/50 bg-[#047857] px-3 py-2 text-[12px] font-bold text-white disabled:opacity-50 hover:bg-[#059669]">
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
