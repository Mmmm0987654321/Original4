import React from "react";
import {motion} from "motion/react";
import HideDexFundsModalHeader from "./HideDexFundsModalHeader";

/** Compact shared Deposit / Withdraw dialog. Execution remains caller-owned. */
export default function HideDexFundsDialogShell(p:{
 deposit:boolean;onClose:()=>void;busy?:boolean;subtitle?:string;children:React.ReactNode;
}){
 const safeClose=()=>{if(!p.busy)p.onClose();};
 return <div className="fixed inset-0 z-[120] flex items-end md:items-center justify-center px-3 pt-3 pb-[calc(3rem+env(safe-area-inset-bottom,0px))] md:p-5 bg-black/80 backdrop-blur-[2px]">
   <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
     className="absolute inset-0" onClick={safeClose}/>
   <motion.div role="dialog" aria-modal="true"
     aria-label={p.deposit?"Deposit Collateral":"Withdraw Assets"}
     initial={{opacity:0,y:64,scale:0.985}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:64,scale:0.985}}
     transition={{duration:0.18}}
     className="relative flex w-full max-w-[420px] max-h-[min(86dvh,620px)] flex-col overflow-hidden rounded-lg border border-brand-border bg-brand-bg text-brand-text shadow-[0_24px_75px_rgba(0,0,0,0.8)]">
     <HideDexFundsModalHeader deposit={p.deposit} disabled={p.busy}
       onClose={safeClose} subtitle={p.subtitle}/>
     <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-4 sm:pt-3.5">
       {p.children}
     </div>
   </motion.div>
 </div>;
}
