import React from "react";
import {motion} from "motion/react";
import HideDexFundsModalHeader from "./HideDexFundsModalHeader";

/**
 * Deposit and Withdraw: same-height bottom sheets on mobile, with content
 * scrolling inside. Existing wallet/transaction logic stays caller-owned.
 */
export default function HideDexFundsDialogShell(p:{
 deposit:boolean;onClose:()=>void;busy?:boolean;subtitle?:string;children:React.ReactNode;
}){
 const safeClose=()=>{if(!p.busy)p.onClose();};
 React.useEffect(()=>{
   const onKey=(event:KeyboardEvent)=>{
     if(event.key==="Escape"&&!p.busy)p.onClose();
   };
   window.addEventListener("keydown",onKey);
   return ()=>window.removeEventListener("keydown",onKey);
 },[p.busy,p.onClose]);
 return <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/80 pb-[calc(3rem+env(safe-area-inset-bottom,0px))] backdrop-blur-[2px] md:items-center md:px-5 md:py-5">
   <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
     className="absolute inset-0" onClick={safeClose}/>
   <motion.div role="dialog" aria-modal="true"
     aria-label={p.deposit?"Deposit Collateral":"Withdraw Assets"}
     initial={{opacity:0,y:56}} animate={{opacity:1,y:0}} exit={{opacity:0,y:56}}
     transition={{duration:0.2,ease:"easeOut"}}
     className="relative flex h-[min(70dvh,540px)] w-full min-h-0 flex-col overflow-hidden rounded-t-xl rounded-b-none border border-brand-border border-b-0 bg-brand-bg text-brand-text shadow-[0_24px_75px_rgba(0,0,0,0.8)] md:h-[min(74dvh,560px)] md:max-w-[420px] md:rounded-lg md:border-b">
     <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-brand-border md:hidden" aria-hidden="true"/>
     <HideDexFundsModalHeader deposit={p.deposit} disabled={p.busy}
       onClose={safeClose} subtitle={p.subtitle}/>
     <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pt-3 pb-3 sm:px-4 sm:pt-3.5">
       {p.children}
     </div>
   </motion.div>
 </div>;
}
