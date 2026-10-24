import React from "react";
import { ArrowDownRight, ArrowUpRight, X } from "lucide-react";

/** Compact heading shared by the HideDex Deposit / Withdraw dialogs. */
export default function HideDexFundsModalHeader(p:{
 deposit:boolean; onClose:()=>void; disabled?:boolean; subtitle?:string;
}){
 return <div className="flex shrink-0 items-center gap-2.5 border-b border-brand-border/70 px-3.5 py-3 sm:px-4">
   <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-brand-border bg-brand-surface text-brand-text">
     {p.deposit?<ArrowDownRight className="h-4 w-4"/>:<ArrowUpRight className="h-4 w-4"/>}
   </div>
   <div className="min-w-0 flex-1">
     <h3 className="truncate text-base font-bold leading-tight tracking-tight text-brand-text">
       {p.deposit?"Deposit":"Withdraw"}
     </h3>
     <p className="mt-0.5 truncate text-[11px] leading-tight text-brand-muted">
       {p.subtitle??(p.deposit?"Add USDC to your trading account.":"Send USDC to your connected wallet.")}
     </p>
   </div>
   <button type="button" onClick={p.onClose} disabled={p.disabled}
     className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-brand-border bg-brand-surface text-brand-sub transition-colors hover:text-brand-text disabled:cursor-not-allowed disabled:opacity-40"
     id="modal-close-btn" aria-label="Close">
     <X className="h-4 w-4"/>
   </button>
 </div>;
}
