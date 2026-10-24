import React from "react";
import {motion} from "motion/react";
import HideDexFundsModalHeader from "./HideDexFundsModalHeader";

/** Compact shared Deposit / Withdraw dialog. Execution remains caller-owned. */
export default function HideDexFundsDialogShell(p:{
 deposit:boolean;onClose:()=>void;busy?:boolean;subtitle?:string;children:React.ReactNode;
}){
 const safeClose=()=>{if(!p.busy)p.onClose();};
 return <div className="fixed inset-x-0 top-0 bottom-[calc(3rem+env(safe-area-inset-bottom,0px))] z-[120] flex items-end justify-center px-0 pt-3 pb-0 bg-black/80 backdrop-blur-[2px] md:inset-0 md:items-center md:p-5">
   <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
     className="absolute inset-0" onClick={safeClose}/>
   <motion.div role="dialog" aria-modal="true"
     aria-label={p.deposit?"Deposit Collateral":"Withdraw Assets"}
     initial={{opacity:0,y:64,scale:0.985}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:64,scale:0.985}}
     transition={{duration:0.18}}
     className="relative flex w-full max-w-none max-h-[calc(100dvh_-_4rem_-_env(safe-area-inset-bottom,0px))] flex-col overflow-hidden rounded-none border-t border-brand-border bg-brand-bg text-brand-text shadow-[0_24px_75px_rgba(0,0,0,0.8)] md:max-w-[420px] md:rounded-md md:border md:max-h-[min(86dvh,620px)]">
     <HideDexFundsModalHeader deposit={p.deposit} disabled={p.busy}
       onClose={safeClose} subtitle={p.subtitle}/>
     <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-4 sm:pt-3.5">
       {p.children}
     </div>
   </motion.div>
 </div>;
}
